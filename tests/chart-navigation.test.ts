import { describe, expect, it } from "vitest";
import { buildChartHref, pageForRecord, parseChartContext } from "@/lib/chart/chart-navigation";

describe("trade-to-chart navigation", () => {
  it("opens the intended Futures symbol and returns to its source record", () => {
    const href = buildChartHref("btcusdt", "triggered", "record-123", "1h");
    expect(href).toContain("symbol=BTC_USDT");
    const context = parseChartContext(new URL(href!, "http://localhost").searchParams);
    expect(context).toMatchObject({
      symbol: "BTC_USDT", interval: "1h", source: "triggered", recordId: "record-123",
      returnHref: "/watchlist?tab=triggered&focus=record-123#record-record-123",
    });
  });

  it("maps closed trades to their tab", () => {
    const href = buildChartHref("ETH_USDT", "closed-trade", "abc-123");
    expect(parseChartContext(new URL(href!, "http://localhost").searchParams).returnHref)
      .toBe("/trades?tab=closed&focus=abc-123#record-abc-123");
  });

  it("rejects unsafe record identifiers and cannot create an external return URL", () => {
    expect(buildChartHref("BTC_USDT", "trade", "../outside")).toBeNull();
    expect(buildChartHref("BTCUSD", "trade", "abc-123")).toBeNull();
    const context = parseChartContext(new URLSearchParams({
      symbol: "BTC_USDT", source: "https://evil.test", record: "abc-123", interval: "invalid",
    }));
    expect(context.returnHref).toBeNull();
    expect(context.interval).toBe("15m");
    expect(parseChartContext(new URLSearchParams({ symbol: "BTCUSD", source: "trade", record: "abc-123" })).returnHref).toBeNull();
    expect(parseChartContext(new URLSearchParams({ symbol: "BTC_USDT", source: "trade", record: "../outside" })).returnHref).toBeNull();
  });

  it("finds the correct page for a returned record even beyond the first page", () => {
    const items = Array.from({ length: 43 }, (_, index) => ({ id: `record-${index}` }));
    expect(pageForRecord(items, "record-41", 20)).toBe(2);
    expect(pageForRecord(items, "record-41", Number.POSITIVE_INFINITY)).toBe(0);
    expect(pageForRecord(items, "missing", 20)).toBeNull();
  });
});
