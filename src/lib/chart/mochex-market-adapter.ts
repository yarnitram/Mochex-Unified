import { normalizeFuturesSymbol } from "@/lib/chart/futures-klines";

export const MOCHEX_FUTURES_INTERVALS: Record<string, string> = {
  "1": "Min1", "1m": "Min1", "5": "Min5", "5m": "Min5", "15": "Min15", "15m": "Min15",
  "30": "Min30", "30m": "Min30", "60": "Min60", "60m": "Min60", "1h": "Min60",
  "120": "Min60", "240": "Hour4", "4h": "Hour4", "1D": "Day1", "1d": "Day1", "1W": "Week1", "1w": "Week1",
};

export function mochexFuturesRequest(symbol: string, resolution: string, endTime?: number, limit = 1500) {
  const normalized = normalizeFuturesSymbol(symbol);
  const interval = MOCHEX_FUTURES_INTERVALS[resolution];
  if (!normalized || !interval) throw new Error("Unsupported Futures symbol or timeframe");
  const url = new URL(`https://contract.mexc.com/api/v1/contract/kline/${normalized}`);
  url.searchParams.set("interval", interval);
  const intervalMs = ({ Min1: 60_000, Min5: 300_000, Min15: 900_000, Min30: 1800_000, Min60: 3600_000, Hour4: 14400_000, Day1: 86400_000, Week1: 604800_000 } as Record<string, number>)[interval];
  const end = endTime ?? Date.now();
  url.searchParams.set("end", String(Math.floor(end / 1000)));
  url.searchParams.set("start", String(Math.floor((end - Math.min(2000, limit + 2) * intervalMs) / 1000)));
  return url;
}
