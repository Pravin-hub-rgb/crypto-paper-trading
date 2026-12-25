import { useMemo } from "react";
import { useShallow } from "zustand/shallow";
import type { Symbol, Trade } from "../types/trading";
import { useTradingStore } from "../store/useTradingStore";
import {
  getPositions,
  weightedAverageEntry,
} from "../utils/trading";

export interface PositionRow {
  symbol: Symbol;
  quantity: number;
  avgEntry: number;
  /** null until the first price tick for that coin arrives */
  currentPrice: number | null;
  value: number | null;
  unrealizedPnl: number | null;
  unrealizedPnlPct: number | null;
}

export interface PortfolioStats {
  cash: number;
  holdingsValue: number;
  equity: number;
  totalPnl: number;
  returnPct: number;
  winRate: number | null;
  openPositions: number;
  positions: PositionRow[];
  bestTrade: Trade | null;
  worstTrade: Trade | null;
}

export function usePortfolio(activeTraderId: string | null) {
  const trades = useTradingStore((state) => state.trades);
  const selectTraderById = useTradingStore(
    (state) => state.selectTraderById,
  );

  // which coins this trader holds — changes only when trades change
  const heldSymbols = useMemo(() => {
    if (!activeTraderId) return [] as Symbol[];
    return getPositions(
      trades.filter((trade) => trade.traderId === activeTraderId),
    ).map((position) => position.symbol);
  }, [trades, activeTraderId]);

  // Subscribe to ONLY the prices we need. A tick on any other coin leaves this
  // slice equal, so useShallow hands back the previous object and React skips
  // the re-render (the ticket's "a tick does not re-render the whole page").
  const heldPrices = useTradingStore(
    useShallow((state) => {
      const slice: Partial<Record<Symbol, number | null>> = {};
      for (const symbol of heldSymbols) {
        slice[symbol] = state.prices[symbol]?.price ?? null;
      }
      return slice;
    }),
  );

  return useMemo(() => {
    if (!activeTraderId) return null;

    const traderTrades = trades.filter(
      (trade) => trade.traderId === activeTraderId,
    );
    if (traderTrades.length === 0) return null;

    const trader = selectTraderById(activeTraderId);
    if (!trader) return null;

    // trader.cash is already net of every trade (seedCash.test proves it),
    // so never replay history on top of it.
    const cash = trader.cash;

    // realized P&L from sells
    let realized = 0;
    for (const trade of traderTrades) {
      if (trade.realizedPnL !== null) {
        realized += trade.realizedPnL;
      }
    }

    // one pass over the open positions: rows for the table, plus totals
    let unrealized = 0;
    let totalHoldingsValue = 0;
    const positions: PositionRow[] = getPositions(traderTrades).map(
      (position) => {
        const buys = traderTrades.filter(
          (trade) =>
            trade.symbol === position.symbol && trade.side === "BUY",
        );
        const avgEntry = weightedAverageEntry(buys);
        const currentPrice = heldPrices[position.symbol] ?? null;

        const value =
          currentPrice === null ? null : currentPrice * position.quantity;
        const pnl =
          currentPrice === null
            ? null
            : (currentPrice - avgEntry) * position.quantity;
        const pnlPct =
          currentPrice === null
            ? null
            : ((currentPrice - avgEntry) / avgEntry) * 100;

        if (currentPrice !== null) {
          totalHoldingsValue += currentPrice * position.quantity;
          unrealized += (currentPrice - avgEntry) * position.quantity;
        }

        return {
          symbol: position.symbol,
          quantity: position.quantity,
          avgEntry,
          currentPrice,
          value,
          unrealizedPnl: pnl,
          unrealizedPnlPct: pnlPct,
        };
      },
    );

    const equity = cash + totalHoldingsValue;
    const returnPct = ((equity - 10000) / 10000) * 100;

    const sells = traderTrades.filter(
      (trade) => trade.realizedPnL !== null,
    );
    const winRate =
      sells.length === 0
        ? null
        : (sells.filter((trade) => (trade.realizedPnL ?? 0) > 0).length /
            sells.length) * 100;

    const bestTrade = sells.length
      ? sells.reduce((best, trade) =>
          (trade.realizedPnL ?? 0) > (best.realizedPnL ?? 0) ? trade : best,
        )
      : null;
    const worstTrade = sells.length
      ? sells.reduce((worst, trade) =>
          (trade.realizedPnL ?? 0) < (worst.realizedPnL ?? 0) ? trade : worst,
        )
      : null;

    return {
      cash,
      holdingsValue: totalHoldingsValue,
      equity,
      totalPnl: realized + unrealized,
      returnPct,
      winRate,
      openPositions: positions.length,
      positions,
      bestTrade,
      worstTrade,
    };
  }, [trades, heldPrices, activeTraderId, selectTraderById]);
}
