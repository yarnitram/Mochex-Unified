import { NextResponse } from "next/server";
import { mochexFuturesRequest } from "@/lib/chart/mochex-market-adapter";
import { parseFuturesKlines } from "@/lib/chart/futures-klines";
import { normalizeFuturesSymbol } from "@/lib/chart/futures-klines";

export async function GET(request: Request, { params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params;
  const query = new URL(request.url).searchParams;
  try {
    if (kind === "depth" || kind === "deals") {
      const symbol = normalizeFuturesSymbol(query.get("symbol") ?? "");
      if (!symbol) return NextResponse.json({ error: "USDT Futures symbol required" }, { status: 400 });
      const [response, detailResponse] = await Promise.all([
        fetch(`https://contract.mexc.com/api/v1/contract/${kind}/${symbol}`, { next: { revalidate: 2 }, signal: AbortSignal.timeout(10000) }),
        fetch(`https://contract.mexc.com/api/v1/contract/detail?symbol=${symbol}`, { next: { revalidate: 300 }, signal: AbortSignal.timeout(10000) }),
      ]);
      const decoded = await response.json();
      const raw = typeof decoded === "string" ? JSON.parse(decoded) : decoded;
      const detail = await detailResponse.json();
      const size = Number(detail.data?.contractSize);
      if (!raw.success || !(size > 0)) throw new Error("Futures depth/trade data unavailable");
      if (kind === "depth") return NextResponse.json({ asks: raw.data.asks.map((row: number[]) => [row[0], row[1] * size]), bids: raw.data.bids.map((row: number[]) => [row[0], row[1] * size]), timestamp: raw.data.timestamp });
      return NextResponse.json(raw.data.map((row: { i: string; p: number; v: number; T: number; t: number }) => ({ id: row.i, price: row.p, amount: row.v * size, time: row.t, side: row.T === 1 ? "buy" : "sell", quoteAmount: row.p * row.v * size })));
    }
    if (kind === "klines") {
      const resolution = query.get("resolution") ?? query.get("interval") ?? "15";
      const limit = Math.min(2000, Math.max(1, Number(query.get("limit") ?? 1500)));
      const url = mochexFuturesRequest(query.get("symbol") ?? "", resolution, query.has("endTime") ? Number(query.get("endTime")) : undefined, resolution === "120" ? limit * 2 : limit);
      const res = await fetch(url, { next: { revalidate: 5 }, signal: AbortSignal.timeout(15000) });
      if (!res.ok) throw new Error(`Futures feed HTTP ${res.status}`);
      let bars = parseFuturesKlines(await res.json()).map((bar) => ({ ...bar, time: bar.time * 1000 }));
      if (resolution === "120") {
        const buckets = new Map<number, (typeof bars)[number]>();
        for (const bar of bars) {
          const time = Math.floor(bar.time / 7200000) * 7200000;
          const prior = buckets.get(time);
          buckets.set(time, prior ? { ...prior, high: Math.max(prior.high, bar.high), low: Math.min(prior.low, bar.low), close: bar.close, volume: prior.volume + bar.volume } : { ...bar, time });
        }
        bars = [...buckets.values()];
      }
      return NextResponse.json(bars.slice(-limit));
    }
    if (kind === "ticker" || kind === "symbols") {
      const res = await fetch("https://contract.mexc.com/api/v1/contract/ticker", { next: { revalidate: 5 }, signal: AbortSignal.timeout(15000) });
      const data = await res.json();
      if (!data.success || !Array.isArray(data.data)) throw new Error("Futures ticker unavailable");
      const tickers = data.data.filter((item: { symbol: string }) => item.symbol.endsWith("_USDT"));
      if (kind === "ticker") return NextResponse.json(tickers.map((item: Record<string, number | string>) => ({ symbol: String(item.symbol).replace("_", ""), lastPrice: String(item.lastPrice), priceChangePercent: String(item.riseFallRate), highPrice: String(item.high24Price), lowPrice: String(item.lower24Price), volume: String(item.volume24), quoteVolume: String(item.amount24) })));
      return NextResponse.json({ symbols: tickers.map((item: Record<string, number | string>) => ({ symbol: String(item.symbol).replace("_", ""), baseAsset: String(item.symbol).replace("_USDT", ""), quoteAsset: "USDT", fullName: String(item.symbol).replace("_USDT", ""), price: Number(item.lastPrice), change24h: Number(item.riseFallRate) * 100, quoteVolume: Number(item.amount24), category: "TOP_FUTURES", isFuturesPopular: true })) });
    }
    return NextResponse.json({ error: "Unknown market resource" }, { status: 404 });
  } catch (error) { return NextResponse.json({ error: (error as Error).message }, { status: 502 }); }
}
