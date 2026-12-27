import { create } from "zustand";
import type {
  Alert,
  AlertDirection,
  Side,
  Symbol,
  Trade,
  Trader,
  TraderSettings,
} from "../types/trading";
import { DEFAULT_SETTINGS } from "../types/trading";
import { isValidNickname } from "../features/auth/signupSchema";
import { SEED_TRADERS } from "../data/seedTraders";
import { persist } from "zustand/middleware";
import { SEED_TRADES } from "../data/seedTrades";
import {
  buyCost,
  feeFor,
  getPositions,
  positionAverageEntry,
  realizedPnL,
  round2,
  sellProceeds,
} from "../utils/trading";
import { useAuthStore } from "./useAuthStore";
import { AUTH_STORAGE_KEY, TRADING_STORAGE_KEY } from "../constants/storage";

export type Price = {
  price: number;
  changePct24h: number;
};
type RegisterResult =
  | { ok: true; trader: Trader }
  | { ok: false; field: "username" | "nickname"; error: string };
type BuyResult = { ok: true; trade: Trade } | { ok: false; error: string };
type SellResult = { ok: true; trade: Trade } | { ok: false; error: string };
type AddAlertResult = { ok: true; alert: Alert } | { ok: false; error: string };
type NicknameResult = { ok: true } | { ok: false; error: string };

/** TRADE-4: quantity rules shared by buy and sell — returns an error or null. */
function quantityError(quantity: number): string | null {
  if (!Number.isFinite(quantity) || quantity <= 0) {
    return "Quantity must be a positive number.";
  }
  if (!/^\d+(\.\d{1,6})?$/.test(String(quantity))) {
    return "Quantity can have up to 6 decimal places.";
  }
  return null;
}

/** The shape we save: live data (prices, connection) never goes in here. */
type PersistedState = {
  traders: Record<string, Trader>;
  trades: Trade[];
  alerts: Alert[];
};

/**
 * v1/v2 stored only { traders } — trades did not exist yet. Fill the gaps:
 * - demo traders    → re-synced from the current seeds, so their cash always
 *                     matches SEED_TRADES (see seedCash.test)
 * - user-created traders → untouched, they have no trades
 * - every trader    → gains `settings` (v5), keeping any flag already set
 * - every trader    → gains `resetCount` (v8), old payloads start at 0
 * - every trader    → gains `theme`, `defaultSymbol`, `alertSound` (v9),
 *                     old payloads get the defaults, saved choices kept
 *
 * Seed trades are regenerated whenever the seed data changes (that is why the
 * persist version gets bumped with it). Seeds have ids `t-1…t-N`; any trade with
 * a different id is the user's own and is kept.
 *
 * NOTE for TR-8+: once traders can place real trades, the seed data must stop
 * changing, or this replacement would wipe them.
 */
export function migratePersisted(persisted: unknown): PersistedState {
  const old = (persisted ?? {}) as Partial<PersistedState>;
  const traders = { ...(old.traders ?? {}) };

  // flags already set by the user — the seed spread below would overwrite them
  const previouslyDismissed = new Set(
    Object.entries(old.traders ?? {})
      .filter(([, trader]) => trader.settings?.welcomeDismissed)
      .map(([id]) => id),
  );

  // TR-17 (v9): same trap for theme/default coin/sound — a user who switched
  // to light mode must still be in light mode after the rehydration
  const previousSettings = new Map(
    Object.entries(old.traders ?? {})
      .filter(([, trader]) => trader.settings)
      .map(([id, trader]) => [id, trader.settings]),
  );

  // same trap for watchlists (TR-13): the seed spread below would reset a
  // user's saved coins to the seed's default — keep them for the re-apply
  const previousWatchlists = new Map(
    Object.entries(old.traders ?? {})
      .filter(([, trader]) => Array.isArray(trader.watchlist))
      .map(([id, trader]) => [id, trader.watchlist]),
  );

  for (const [id, seed] of Object.entries(SEED_TRADERS)) {
    traders[id] = { ...traders[id], ...seed };
  }

  for (const [id, trader] of Object.entries(traders)) {
    traders[id] = {
      ...trader,
      settings: {
        ...DEFAULT_SETTINGS,
        ...previousSettings.get(id),
        welcomeDismissed: previouslyDismissed.has(id),
      },
      // old data has no watchlist at all → give it an empty one
      watchlist: previousWatchlists.get(id) ?? trader.watchlist ?? [],
      // v8: payloads written before TR-16 have no resetCount → start at 0
      resetCount: trader.resetCount ?? 0,
    };
  }

  const userTrades = (old.trades ?? []).filter(
    (trade) => !/^t-\d+$/.test(trade.id),
  );

  // v7: every payload written before alerts existed starts with none
  return {
    traders,
    trades: [...SEED_TRADES, ...userTrades],
    alerts: Array.isArray(old.alerts) ? old.alerts : [],
  };
}

export type ConnectionStatus =
  | "connecting"
  | "live"
  | "reconnecting"
  | "offline";

type TradingState = {
  prices: Partial<Record<Symbol, Price>>;
  updatePrice: (symbol: Symbol, price: number, changePct24h: number) => void;
  /** Which coin the trade panel is showing — in-memory only, never persisted. */
  selectedSymbol: Symbol;
  setSelectedSymbol: (symbol: Symbol) => void;
  /** Which side (Buy/Sell) the trade panel is showing — in-memory only. */
  tradeSide: Side;
  setTradeSide: (side: Side) => void;
  traders: Record<string, Trader>;
  trades: Trade[];
  addTrader: () => void;
  selectTraderById: (id: string) => Trader | undefined;
  selectTraderByUsername: (username: string) => Trader | undefined;
  selectTraderByNickname: (nickname: string) => Trader | undefined;
  registerTrader: (input: {
    username: string;
    password: string;
    nickname: string;
  }) => RegisterResult;
  /** EMP-4: hides the welcome note for good (persisted with the trader). */
  dismissWelcome: (traderId: string) => void;
  /** TR-17 (SET-1/2/3): every settings write except the nickname. */
  updateSettings: (traderId: string, patch: Partial<TraderSettings>) => void;
  /** TR-17 (AUTH-6/SET-4): change nickname — unique, username stays fixed. */
  changeNickname: (traderId: string, nickname: string) => NicknameResult;
  /**
   * TR-18 (SET-5): fresh $10,000, trades cleared, reset count +1 — alerts
   * and settings survive. No-op for demo accounts (see the action).
   */
  resetAccount: (traderId: string) => void;
  /** TR-18 (SET-6): wipe everything this browser stored, log out, reseed. */
  clearAllData: () => void;
  /**
   * TRADE-1/4/7/9 — the gatekeeper: validates the order again and executes a
   * market buy at the latest live price, fee included in the cash deduction.
   */
  buy: (symbol: Symbol, quantity: number) => BuyResult;
  /**
   * TRADE-2/4/6/7/9 — the sell gatekeeper: validates the order against the
   * quantity owned, computes proceeds and realized P&L, raises cash and
   * appends a SELL trade. Average entry comes from history, never edited.
   */
  sell: (symbol: Symbol, quantity: number) => SellResult;
  connectionStatus: ConnectionStatus;
  setConnectionStatus: (status: ConnectionStatus) => void;
  /** RES-4: true while a returning tab briefly shows "Updating…" — never persisted. */
  feedUpdating: boolean;
  setFeedUpdating: (updating: boolean) => void;
  addToWatchlist: (symbol: Symbol) => void;
  removeFromWatchlist: (symbol: Symbol) => void;
  alerts: Alert[];
  addAlert: (input: {
    symbol: Symbol;
    target: number;
    direction: AlertDirection;
  }) => AddAlertResult;
  setAlertEnabled: (id: string, enabled: boolean) => void;
  deleteAlert: (id: string) => void;
  /** Returns the alert the first time it fires, null on every call after. */
  fireAlert: (id: string) => Alert | null;
};

export const useTradingStore = create<TradingState>()(
  persist(
    (set, get) => ({
      prices: {},
      traders: SEED_TRADERS,
      alerts: [],
      updatePrice: (symbol, price, changePct24h) =>
        set((state) => ({
          prices: {
            ...state.prices,
            [symbol]: { price, changePct24h },
          },
        })),
      selectedSymbol: "BTCUSDT", // first coin in COINS
      setSelectedSymbol: (symbol) => set({ selectedSymbol: symbol }),
      tradeSide: "BUY",
      setTradeSide: (side) => set({ tradeSide: side }),
      trades: SEED_TRADES,
      addTrader: () =>
        set((state) => {
          const id = crypto.randomUUID();
          const newTrader: Trader = {
            id,
            username: `test-${id.slice(0, 6)}`,
            password: "test123",
            nickname: `Test_${id.slice(0, 6)}`,
            cash: 10000,
            resetCount: 0,
            joinedAt: Date.now(),
            isDemo: false,
            settings: { ...DEFAULT_SETTINGS },
            watchlist: [],
          };
          return { traders: { ...state.traders, [id]: newTrader } };
        }),
      selectTraderById: (id: string) => {
        return get().traders[id];
      },
      selectTraderByUsername: (username: string) => {
        const find = username.trim().toLowerCase();
        return Object.values(get().traders).find((t) => t.username === find);
      },
      selectTraderByNickname: (nickname: string) => {
        const find = nickname.trim().toLowerCase();
        return Object.values(get().traders).find(
          (t) => t.nickname.trim().toLowerCase() === find,
        );
      },
      registerTrader: (input) => {
        if (get().selectTraderByUsername(input.username)) {
          return {
            ok: false,
            field: "username",
            error: "Username is already taken.",
          };
        }
        if (get().selectTraderByNickname(input.nickname)) {
          return {
            ok: false,
            field: "nickname",
            error: "Nickname is already taken.",
          };
        }
        const id = crypto.randomUUID();
        const newTrader: Trader = {
          id,
          username: input.username,
          password: input.password,
          nickname: input.nickname,
          cash: 10000,
          resetCount: 0,
          joinedAt: Date.now(),
          isDemo: false,
          settings: { ...DEFAULT_SETTINGS },
          watchlist: [],
        };
        set((state) => ({
          traders: { ...state.traders, [id]: newTrader },
        }));
        return { ok: true, trader: newTrader };
      },
      dismissWelcome: (traderId) => {
        const trader = get().traders[traderId];
        if (!trader) return;
        set((state) => ({
          traders: {
            ...state.traders,
            [traderId]: {
              ...trader,
              settings: { ...trader.settings, welcomeDismissed: true },
            },
          },
        }));
      },
      updateSettings: (traderId, patch) => {
        const trader = get().traders[traderId];
        if (!trader) return;
        set((state) => ({
          traders: {
            ...state.traders,
            [traderId]: {
              ...trader,
              settings: { ...trader.settings, ...patch },
            },
          },
        }));
      },
      changeNickname: (traderId, nickname) => {
        const trader = get().traders[traderId];
        if (!trader) return { ok: false, error: "Account not found." };
        const trimmed = nickname.trim();
        if (!trimmed) return { ok: false, error: "Nickname cannot be empty." };
        // NFR-4 (TR-19): the same format rule as sign-up. Your own current
        // nickname is exempt — seeded demo nicknames contain spaces, and
        // AUTH-6 explicitly allows keeping your own.
        if (trimmed !== trader.nickname && !isValidNickname(trimmed)) {
          return {
            ok: false,
            error: "Nickname must be 3–16 letters, numbers and underscore",
          };
        }
        // AUTH-6: unique among nicknames — but your own is obviously allowed
        const taken = get().selectTraderByNickname(trimmed);
        if (taken && taken.id !== traderId) {
          return { ok: false, error: "Nickname is already taken." };
        }
        set((state) => ({
          traders: {
            ...state.traders,
            [traderId]: { ...trader, nickname: trimmed },
          },
        }));
        return { ok: true };
      },
      resetAccount: (traderId) => {
        const trader = get().traders[traderId];
        // Demo accounts can't be reset: migratePersisted re-seeds their cash,
        // trades and resetCount from SEED_* on every reload (TR-3's re-sync),
        // so the reset would silently undo itself on refresh.
        if (!trader || trader.isDemo) return;
        set((state) => ({
          traders: {
            ...state.traders,
            // the spread keeps settings, watchlist and reset history (SET-5)
            [traderId]: {
              ...trader,
              cash: 10000,
              resetCount: trader.resetCount + 1,
            },
          },
          // positions are derived from trades → clearing these empties both
          trades: state.trades.filter((trade) => trade.traderId !== traderId),
          // alerts deliberately untouched — SET-5 keeps them
        }));
      },
      clearAllData: () => {
        // fresh-install state first: the persist middleware rewrites its key
        // on every set, so the removal below must happen AFTER this
        set({ traders: SEED_TRADERS, trades: SEED_TRADES, alerts: [] });
        useAuthStore.getState().logout();
        localStorage.removeItem(TRADING_STORAGE_KEY);
        localStorage.removeItem(AUTH_STORAGE_KEY);
      },
      buy: (symbol, quantity) => {
        // who is buying? read the auth store inside the action (both stores
        // only touch each other inside function bodies, so the import cycle is safe)
        const traderId = useAuthStore.getState().activeTraderId;
        const trader = traderId ? get().traders[traderId] : undefined;
        if (!trader) return { ok: false, error: "Log in first." };

        // TRADE-8: never trade against a feed that is down or stale
        if (get().connectionStatus !== "live") {
          return {
            ok: false,
            error:
              "The price feed is down — trading is paused until it reconnects.",
          };
        }

        // TRADE-9: execute at the latest live price at the moment of confirming
        const price = get().prices[symbol]?.price;
        if (price === undefined) {
          return { ok: false, error: "Price not loaded yet." };
        }

        // TRADE-4: positive quantity, at most 6 decimals
        const qtyError = quantityError(quantity);
        if (qtyError) return { ok: false, error: qtyError };

        const orderValue = quantity * price;
        if (orderValue < 1) {
          return { ok: false, error: "Minimum order value is $1." };
        }

        // TRADE-7: the 0.1% fee is inside buyCost — total charged to cash
        const cost = round2(buyCost(quantity, price));
        if (cost > trader.cash) {
          return { ok: false, error: "Not enough cash for this order." };
        }

        const trade: Trade = {
          id: crypto.randomUUID(),
          traderId: trader.id,
          symbol,
          side: "BUY",
          quantity,
          price,
          fee: round2(feeFor(orderValue)),
          timestamp: new Date().toISOString(),
          realizedPnL: null,
        };

        set((state) => ({
          traders: {
            ...state.traders,
            [trader.id]: { ...trader, cash: round2(trader.cash - cost) },
          },
          trades: [...state.trades, trade],
        }));

        return { ok: true, trade };
      },
      sell: (symbol, quantity) => {
        // who is selling? (same auth read as buy — inside the action)
        const traderId = useAuthStore.getState().activeTraderId;
        const trader = traderId ? get().traders[traderId] : undefined;
        if (!trader) return { ok: false, error: "Log in first." };

        // TRADE-8: never trade against a feed that is down or stale
        if (get().connectionStatus !== "live") {
          return {
            ok: false,
            error:
              "The price feed is down — trading is paused until it reconnects.",
          };
        }

        // TRADE-9: execute at the latest live price at the moment of confirming
        const price = get().prices[symbol]?.price;
        if (price === undefined) {
          return { ok: false, error: "Price not loaded yet." };
        }

        // TRADE-4: positive quantity, at most 6 decimals, order >= $1
        const qtyError = quantityError(quantity);
        if (qtyError) return { ok: false, error: qtyError };

        const orderValue = quantity * price;
        if (orderValue < 1) {
          return { ok: false, error: "Minimum order value is $1." };
        }

        // TRADE-2: only sell a coin the trader owns, never more than they hold
        const shortName = symbol.replace("USDT", "");
        const traderTrades = get().trades.filter(
          (trade) => trade.traderId === trader.id && trade.symbol === symbol,
        );
        const held =
          getPositions(traderTrades).find(
            (position) => position.symbol === symbol,
          )?.quantity ?? 0;
        if (held === 0) {
          return { ok: false, error: `You don't own any ${shortName} yet.` };
        }
        if (quantity > held) {
          return {
            ok: false,
            error: `You can only sell up to ${held} ${shortName}.`,
          };
        }

        // TRADE-7: the 0.1% fee lowers what reaches cash
        const proceeds = round2(sellProceeds(quantity, price));
        // sells never change the average entry — it is derived from history
        const avgEntry = positionAverageEntry(traderTrades);
        const realized = round2(realizedPnL(quantity, price, avgEntry));

        const trade: Trade = {
          id: crypto.randomUUID(),
          traderId: trader.id,
          symbol,
          side: "SELL",
          quantity,
          price,
          fee: round2(feeFor(orderValue)),
          timestamp: new Date().toISOString(),
          realizedPnL: realized,
        };

        set((state) => ({
          traders: {
            ...state.traders,
            [trader.id]: { ...trader, cash: round2(trader.cash + proceeds) },
          },
          trades: [...state.trades, trade],
        }));

        return { ok: true, trade };
      },
      connectionStatus: "connecting",
      setConnectionStatus: (status) => set({ connectionStatus: status }),
      feedUpdating: false,
      setFeedUpdating: (updating) => set({ feedUpdating: updating }),
      addToWatchlist: (symbol) => {
        const traderId = useAuthStore.getState().activeTraderId;
        const trader = traderId ? get().traders[traderId] : undefined;
        // WATCH-1: no duplicates — re-adding is a no-op
        if (!trader || trader.watchlist.includes(symbol)) return;
        set((state) => ({
          traders: {
            ...state.traders,
            [traderId!]: {
              ...trader,
              watchlist: [...trader.watchlist, symbol],
            },
          },
        }));
      },
      removeFromWatchlist: (symbol) => {
        const traderId = useAuthStore.getState().activeTraderId;
        const trader = traderId ? get().traders[traderId] : undefined;
        if (!trader) return;
        set((state) => ({
          traders: {
            ...state.traders,
            [traderId!]: {
              ...trader,
              watchlist: trader.watchlist.filter((s) => s !== symbol),
            },
          },
        }));
      },
      addAlert: ({ symbol, target, direction }) => {
        const traderId = useAuthStore.getState().activeTraderId; // same inside-action auth read as buy/sell
        if (!traderId) return { ok: false, error: "Log in first." };
        if (!Number.isFinite(target) || target <= 0) {
          return { ok: false, error: "Target must be a positive price." };
        }

        const alert: Alert = {
          id: crypto.randomUUID(),
          traderId,
          symbol,
          target,
          direction,
          enabled: true, // a new alert starts armed
        };
        set((state) => ({ alerts: [...state.alerts, alert] }));

        // "permission is requested when the FIRST alert is created": browsers
        // only ever prompt while permission is still "default", so the guard
        // IS the "first" (jsdom / unsupported browsers skip it, and the
        // in-app toast never depends on it)
        if (
          typeof Notification !== "undefined" &&
          Notification.permission === "default"
        ) {
          void Notification.requestPermission(); // fire-and-forget; we don't await it
        }

        return { ok: true, alert };
      },
      setAlertEnabled: (id, enabled) =>
        set((state) => ({
          alerts: state.alerts.map((a) =>
            a.id === id ? { ...a, enabled } : a,
          ),
        })),
      deleteAlert: (id) =>
        set((state) => ({ alerts: state.alerts.filter((a) => a.id !== id) })),
      fireAlert: (id) => {
        const alert = get().alerts.find((a) => a.id === id);
        // already fired / paused / deleted — the caller stays silent
        if (!alert || !alert.enabled) return null;
        // check and flip inside one synchronous set: no price tick in between
        set((state) => ({
          alerts: state.alerts.map((a) =>
            a.id === id ? { ...a, enabled: false } : a,
          ),
        }));
        return alert; // caller builds the toast from this
      },
    }),
    {
      name: TRADING_STORAGE_KEY,
      partialize: (state) => ({
        traders: state.traders,
        trades: state.trades,
        alerts: state.alerts,
      }),
      version: 9,
      migrate: (persisted) => migratePersisted(persisted),
    },
  ),
);
