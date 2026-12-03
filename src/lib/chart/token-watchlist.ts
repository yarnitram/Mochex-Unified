import { normalizeFuturesSymbol } from "./futures-klines";

export type WatchlistToken = { id: string; symbol: string; created_at: string; group_id: string };
export type WatchlistGroup = { id: string; name: string; created_at: string };

export function watchlistGroupName(value: unknown): string {
  if (typeof value !== "string" || !value.trim() || value.trim().length > 60) throw new Error("Enter a watchlist name (1–60 characters).");
  return value.trim();
}

export type WatchlistQuote = { price: number; change: number | null; volume: number | null };
export function parseWatchlistQuotes(value: unknown): Record<string, WatchlistQuote> {
  if (!Array.isArray(value)) throw new Error("Watchlist market feed unavailable");
  const result: Record<string, WatchlistQuote> = {};
  const finite = (value: unknown) => value !== null && value !== undefined && value !== "" && Number.isFinite(Number(value)) ? Number(value) : null;
  for (const row of value) {
    if (!row || typeof row.symbol !== "string") continue;
    const price = finite(row.lastPrice);
    if (price === null || price <= 0) continue;
    const change = finite(row.priceChangePercent);
    result[row.symbol.replace("_", "")] = { price, change: change === null ? null : change * 100, volume: finite(row.volume) };
  }
  return result;
}

/** Accept a ticker alone or a USDT pair, never a position/order payload. */
export function normalizeWatchlistToken(value: unknown): string {
  if (typeof value !== "string") throw new Error("Enter a token symbol such as BTC or ETHUSDT.");
  const raw = value.trim().toUpperCase();
  const pair = raw.replace(/\/USDT$/, "_USDT");
  const symbol = normalizeFuturesSymbol(pair.endsWith("USDT") ? pair : `${pair}_USDT`);
  if (!symbol || !/^[A-Z0-9]{1,30}_USDT$/.test(symbol)) throw new Error("Enter a token symbol or USDT pair, such as BTC or ETH/USDT.");
  return symbol;
}
