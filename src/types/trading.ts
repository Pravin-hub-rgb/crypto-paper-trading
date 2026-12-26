export type Symbol =
  | "BTCUSDT"
  | "ETHUSDT"
  | "SOLUSDT"
  | "BNBUSDT"
  | "ADAUSDT"
  | "DOTUSDT"
  | "XRPUSDT"
  | "DOGEUSDT";

export type TraderSettings = {
  /** EMP-4: the welcome note is dismissed once and never returns */
  welcomeDismissed: boolean;
};

export type Trader = {
  id: string;
  username: string;
  password: string;
  nickname: string;
  cash: number;
  joinedAt: number;
  isDemo: boolean;
  settings: TraderSettings;
  watchlist: Symbol[];
};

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