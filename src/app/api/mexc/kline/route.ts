import { NextResponse } from "next/server";
import {
  FUTURES_INTERVALS,
  normalizeFuturesSymbol,
  parseFuturesKlines,
  type FuturesCandle,
  type FuturesInterval,
} from "@/lib/chart/futures-klines";

export const dynamic = "force-dynamic";
export type CandleData = FuturesCandle;

const cache = new Map<string, { candles: FuturesCandle[]; fetchedAt: number }>();
const CACHE_MS = 10_000;

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const symbol = normalizeFuturesSymbol(params.get("symbol") ?? "");
  const interval = params.get("interval") ?? "15m";
  if (!symbol || !(interval in FUTURES_INTERVALS)) {
    return NextResponse.json({ success: false, error: "Valid USDT perpetual symbol and interval required" }, { status: 400 });
  }
  const cacheKey = `${symbol}:${interval}`;
  const cached = cache.get(cacheKey);
  if (cached && Date.now() - cached.fetchedAt < CACHE_MS) {
    return NextResponse.json({ success: true, symbol, interval, market: "MEXC_USDT_PERP", candles: cached.candles, cached: true });
  }

  try {
    const upstream = new URL(`https://contract.mexc.com/api/v1/contract/kline/${encodeURIComponent(symbol)}`);
    upstream.searchParams.set("interval", FUTURES_INTERVALS[interval as FuturesInterval]);
    const response = await fetch(upstream, { cache: "no-store", signal: AbortSignal.timeout(15_000) });
    if (!response.ok) throw new Error(`MEXC Futures HTTP ${response.status}`);
    const candles = parseFuturesKlines(await response.json());
    cache.set(cacheKey, { candles, fetchedAt: Date.now() });
    return NextResponse.json({ success: true, symbol, interval, market: "MEXC_USDT_PERP", candles, cached: false });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: (error as Error).message || "MEXC Futures candles unavailable" },
      { status: 502 },
    );
  }
}
