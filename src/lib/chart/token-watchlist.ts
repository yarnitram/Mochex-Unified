import { normalizeFuturesSymbol } from "./futures-klines";

export type WatchlistToken = { id: string; symbol: string; created_at: string };

/** Accept a ticker alone or a USDT pair, never a position/order payload. */
export function normalizeWatchlistToken(value: unknown): string {
  if (typeof value !== "string") throw new Error("Enter a token symbol such as BTC or ETHUSDT.");
  const raw = value.trim().toUpperCase();
  const pair = raw.replace(/\/USDT$/, "_USDT");
  const symbol = normalizeFuturesSymbol(pair.endsWith("USDT") ? pair : `${pair}_USDT`);
  if (!symbol || !/^[A-Z0-9]{2,30}_USDT$/.test(symbol)) throw new Error("Enter a token symbol or USDT pair, such as BTC or ETH/USDT.");
  return symbol;
}
