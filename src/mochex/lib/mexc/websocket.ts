import { parseDepthLevels, type CandlestickBar, type MexcDepthData, type MexcDealItem, type MexcMiniTickerItem } from "./types";
export type KlineCallback = (bar: CandlestickBar) => void;
export type MiniTickerCallback = (tickers: MexcMiniTickerItem[]) => void;
export type DepthCallback = (depth: MexcDepthData) => void;
export type DealsCallback = (deals: MexcDealItem[]) => void;

// Original components keep their subscription interface; the unified feed uses Futures REST.
export class MexcWebSocketManager {
  private subscriptions = new Map<string, { listeners: Set<(value: any) => void>; timer: ReturnType<typeof setInterval>; busy: boolean; seen: Set<string> }>();
  public connect() { /* Candles and mini-tickers use the original renderer's polling fallback. */ }
  public disconnect() { this.subscriptions.forEach((entry) => clearInterval(entry.timer)); this.subscriptions.clear(); }
  public subscribeKline(symbol: string, interval: string, _callback: KlineCallback) { return `${symbol}:${interval}`; }
  public unsubscribeKline(_channel: string, _callback?: KlineCallback) {}
  public subscribeMiniTickers(_callback: MiniTickerCallback) {}
  public unsubscribeMiniTickers(_callback: MiniTickerCallback) {}
  private subscribe(kind: "depth" | "deals", symbol: string, callback: (value: any) => void) {
    const channel = `${kind}:${symbol}`;
    let entry = this.subscriptions.get(channel);
    if (!entry) {
      const poll = async () => {
        const current = this.subscriptions.get(channel);
        if (!current || current.busy) return;
        current.busy = true;
        try {
          const res = await fetch(`/api/mochex-market/${kind}?symbol=${encodeURIComponent(symbol)}`);
          if (!res.ok) return;
          const raw = await res.json();
          if (kind === "depth") {
            const value: MexcDepthData = { symbol, asks: parseDepthLevels(raw.asks), bids: parseDepthLevels(raw.bids), timestamp: raw.timestamp ?? Date.now() };
            current.listeners.forEach((listener) => listener(value));
          } else {
            const fresh = (raw as MexcDealItem[]).filter((row) => !current.seen.has(row.id ?? `${row.time}:${row.price}:${row.amount}`));
            fresh.forEach((row) => current.seen.add(row.id ?? `${row.time}:${row.price}:${row.amount}`));
            if (current.seen.size > 2000) current.seen = new Set([...current.seen].slice(-1000));
            current.listeners.forEach((listener) => listener(fresh));
          }
        } finally { current.busy = false; }
      };
      entry = { listeners: new Set(), timer: setInterval(() => { void poll().catch(() => {}); }, 2000), busy: false, seen: new Set() };
      this.subscriptions.set(channel, entry);
      void poll().catch(() => {});
    }
    entry.listeners.add(callback);
    return channel;
  }
  private unsubscribe(channel: string, callback?: (value: any) => void) {
    const entry = this.subscriptions.get(channel);
    if (!entry) return;
    if (callback) entry.listeners.delete(callback); else entry.listeners.clear();
    if (entry.listeners.size === 0) { clearInterval(entry.timer); this.subscriptions.delete(channel); }
  }
  public subscribeDepth(symbol: string, callback: DepthCallback, _level: 5 | 10 | 20 = 20) { return this.subscribe("depth", symbol, callback); }
  public unsubscribeDepth(channel: string, callback?: DepthCallback) { this.unsubscribe(channel, callback); }
  public subscribeDeals(symbol: string, callback: DealsCallback) { return this.subscribe("deals", symbol, callback); }
  public unsubscribeDeals(channel: string, callback?: DealsCallback) { this.unsubscribe(channel, callback); }
}
export const mexcWsManager = new MexcWebSocketManager();
