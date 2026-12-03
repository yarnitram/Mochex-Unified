import { FUTURES_INTERVALS, normalizeFuturesSymbol, type FuturesInterval } from "./futures-klines";

export type ChartSource = "watchlist" | "triggered" | "trade" | "closed-trade" | "journal";

export interface ChartContext {
  symbol: string;
  interval: FuturesInterval;
  source: ChartSource | null;
  recordId: string | null;
  returnHref: string | null;
  returnLabel: string | null;
}

const sourceRoutes: Record<ChartSource, { path: string; tab: string; label: string }> = {
  watchlist: { path: "/watchlist", tab: "active", label: "Back to watchlist setup" },
  triggered: { path: "/watchlist", tab: "triggered", label: "Back to triggered setup" },
  trade: { path: "/trades", tab: "active", label: "Back to active trade" },
  "closed-trade": { path: "/trades", tab: "closed", label: "Back to closed trade" },
  journal: { path: "/journal", tab: "active", label: "Back to journal entry" },
};

function isSource(value: string | null): value is ChartSource {
  return value !== null && Object.prototype.hasOwnProperty.call(sourceRoutes, value);
}

export function isChartRecordId(value: string | null): value is string {
  return value !== null && /^[A-Za-z0-9][A-Za-z0-9-]{0,79}$/.test(value);
}

function isInterval(value: string | null): value is FuturesInterval {
  return value !== null && Object.prototype.hasOwnProperty.call(FUTURES_INTERVALS, value);
}

export function buildChartHref(
  symbol: string,
  source: ChartSource,
  recordId: string,
  interval: FuturesInterval = "15m",
): string | null {
  const normalized = normalizeFuturesSymbol(symbol);
  if (!normalized || !isSource(source) || !isChartRecordId(recordId) || !isInterval(interval)) return null;
  const query = new URLSearchParams({ symbol: normalized, interval, source, record: recordId });
  return `/chart?${query.toString()}`;
}

export function parseChartContext(params: URLSearchParams): ChartContext {
  const normalizedSymbol = normalizeFuturesSymbol(params.get("symbol") ?? "");
  const symbol = normalizedSymbol ?? "BTC_USDT";
  const rawInterval = params.get("interval");
  const interval = isInterval(rawInterval) ? rawInterval : "15m";
  const sourceValue = params.get("source");
  const recordValue = params.get("record");
  const source = normalizedSymbol && (rawInterval === null || isInterval(rawInterval)) && isSource(sourceValue) && isChartRecordId(recordValue)
    ? sourceValue : null;
  const recordId = source ? recordValue : null;
  const route = source ? sourceRoutes[source] : null;
  const returnHref = route && recordId
    ? `${route.path}?tab=${route.tab}&focus=${encodeURIComponent(recordId)}#record-${encodeURIComponent(recordId)}`
    : null;
  return { symbol, interval, source, recordId, returnHref, returnLabel: route?.label ?? null };
}

export function pageForRecord<T extends { id: string }>(items: readonly T[], recordId: string, pageSize: number): number | null {
  const index = items.findIndex((item) => item.id === recordId);
  if (index < 0) return null;
  return Number.isFinite(pageSize) && pageSize > 0 ? Math.floor(index / pageSize) : 0;
}
