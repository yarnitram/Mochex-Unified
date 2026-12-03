export interface FuturesCandle {
  time: number; // UTC seconds, as required by Lightweight Charts
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export const FUTURES_INTERVALS = {
  "1m": "Min1",
  "5m": "Min5",
  "15m": "Min15",
  "1h": "Min60",
  "4h": "Hour4",
  "1d": "Day1",
} as const;

export type FuturesInterval = keyof typeof FUTURES_INTERVALS;

export function normalizeFuturesSymbol(raw: string): string | null {
  const symbol = raw.trim().toUpperCase();
  const match = /^([A-Z0-9]{2,30})(?:_?USDT)$/.exec(symbol);
  return match ? `${match[1]}_USDT` : null;
}

export function parseFuturesKlines(payload: unknown): FuturesCandle[] {
  if (!payload || typeof payload !== "object") throw new Error("Invalid Futures kline response");
  const response = payload as { success?: boolean; data?: Record<string, unknown> };
  if (response.success !== true || !response.data) throw new Error("MEXC Futures kline request failed");
  const { time, open, high, low, close, vol } = response.data;
  const arrays = [time, open, high, low, close, vol];
  if (!arrays.every(Array.isArray)) throw new Error("Invalid Futures kline arrays");
  const count = (time as unknown[]).length;
  if (!count || arrays.some((value) => (value as unknown[]).length !== count)) {
    throw new Error("Mismatched Futures kline arrays");
  }

  const seen = new Set<number>();
  const candles: FuturesCandle[] = [];
  for (let index = 0; index < count; index++) {
    const values = arrays.map((array) => Number((array as unknown[])[index]));
    const [timestamp, o, h, l, c, volume] = values;
    if (!values.every(Number.isFinite) || timestamp <= 0 || o <= 0 || h <= 0 || l <= 0 || c <= 0 || volume < 0 || h < Math.max(o, c) || l > Math.min(o, c) || l > h) {
      throw new Error(`Invalid Futures candle at index ${index}`);
    }
    // MEXC Futures timestamps are seconds; accept milliseconds only when clearly tagged by magnitude.
    const seconds = timestamp > 10_000_000_000 ? Math.floor(timestamp / 1000) : Math.floor(timestamp);
    if (seen.has(seconds)) continue;
    seen.add(seconds);
    candles.push({ time: seconds, open: o, high: h, low: l, close: c, volume });
  }
  candles.sort((a, b) => a.time - b.time);
  return candles;
}
