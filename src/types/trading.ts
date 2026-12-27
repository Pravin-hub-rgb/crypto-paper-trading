export type Symbol =
  | "BTCUSDT"
  | "ETHUSDT"
  | "SOLUSDT"
  | "BNBUSDT"
  | "ADAUSDT"
  | "DOTUSDT"
  | "XRPUSDT"
  | "DOGEUSDT";

/** TR-17 (SET-1): dark is the default theme (docs/02-data-model.md). */
export type Theme = "dark" | "light";

export type TraderSettings = {
  /** EMP-4: the welcome note is dismissed once and never returns */
  welcomeDismissed: boolean;
  /** TR-17 (SET-1): remembered per trader; applied to `html.dark` */
  theme: Theme;
  /** TR-17 (SET-2): coin the dashboard opens on */
  defaultSymbol: Symbol;
  /** TR-17 (SET-3): whether an alert firing plays a beep */
  alertSound: boolean;
};

/**
 * TR-17 (SET-1/2/3): what every new account starts with, and the fallback the
 * v9 migrate fills into payloads written before these fields existed.
 */
export const DEFAULT_SETTINGS: TraderSettings = {
  welcomeDismissed: false,
  theme: "dark",
  defaultSymbol: "BTCUSDT",
  alertSound: true,
};

export type Trader = {
  id: string;
  username: string;
  password: string;
  nickname: string;
  cash: number;
  /** TR-16 (A3/SET-5): shown on the leaderboard, +1 by TR-18's reset. */
  resetCount: number;
  joinedAt: number;
  isDemo: boolean;
  settings: TraderSettings;
  watchlist: Symbol[];
};

export type AlertDirection = "ABOVE" | "BELOW";

/**
 * TR-15 (ALERT-1): a notification-only price trigger — there is no automatic
 * selling (ALERT-5). Stored flat in the store like Trade, keyed by traderId.
 */
export interface Alert {
  id: string;
  traderId: string;
  symbol: Symbol;
  target: number;
  direction: AlertDirection;
  /** false = paused or already fired; only enabled alerts are ever checked */
  enabled: boolean;
}

export type Side = "BUY" | "SELL";

export interface Trade {
  id: string;
  traderId: string;
  symbol: Symbol;
  side: Side;
  quantity: number;
  price: number;
  fee: number;
  timestamp: string;
  realizedPnL: number | null;
}

export interface Position {
  symbol: Symbol;
  quantity: number;
}