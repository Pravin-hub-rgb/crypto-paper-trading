/**
 * TR-18 (SET-6): the localStorage keys this app owns — clearAllData removes
 * exactly these, nothing else. A leaf module on purpose: both stores import
 * it, and neither store may read a const from the other at module-eval time
 * (their import cycle is only safe inside function bodies).
 */
export const TRADING_STORAGE_KEY = "trading-store";
export const AUTH_STORAGE_KEY = "trading-dashboard-auth";
