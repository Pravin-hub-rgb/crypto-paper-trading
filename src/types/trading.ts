export type Symbol =
  | "BTCUSDT"
  | "ETHUSDT"
  | "SOLUSDT"
  | "BNBUSDT"
  | "ADAUSDT"
  | "DOTUSDT"
  | "XRPUSDT"
  | "DOGEUSDT";

export type Trader = {
  id: string;
  username: string;
  password: string;
  nickname: string;
  cash: number;
  joinedAt: number;
  isDemo: boolean;
};