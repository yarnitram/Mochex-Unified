import { describe, it, expect } from "vitest";
import { mochexFuturesRequest } from "@/lib/chart/mochex-market-adapter";

describe("original chart Futures adapter", () => {
  it("normalizes original symbols and converts millisecond history cursors to seconds", () => {
    const url = mochexFuturesRequest("BTCUSDT", "60", 1_700_000_000_000, 500);
    expect(url.pathname).toBe("/api/v1/contract/kline/BTC_USDT");
    expect(url.searchParams.get("interval")).toBe("Min60");
    expect(url.searchParams.get("end")).toBe("1700000000");
    expect(Number(url.searchParams.get("start"))).toBeLessThan(1700000000);
  });
  it("keeps daily, weekly and two-hour source resolutions explicit", () => {
    expect(mochexFuturesRequest("ETH_USDT", "1D").searchParams.get("interval")).toBe("Day1");
    expect(mochexFuturesRequest("ETHUSDT", "1W").searchParams.get("interval")).toBe("Week1");
    expect(mochexFuturesRequest("ETHUSDT", "120").searchParams.get("interval")).toBe("Min60");
  });
  it("rejects non-USDT markets and unsupported resolutions", () => {
    expect(() => mochexFuturesRequest("ETHBTC", "15")).toThrow();
    expect(() => mochexFuturesRequest("BTCUSDT", "7")).toThrow();
  });
});
