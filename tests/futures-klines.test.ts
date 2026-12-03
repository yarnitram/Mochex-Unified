import { describe, expect, it } from "vitest";
import { normalizeFuturesSymbol, parseFuturesKlines } from "@/lib/chart/futures-klines";

const payload = {
  success: true,
  data: {
    time: [1700000060, 1700000000, 1700000060],
    open: [102, 100, 102],
    high: [104, 103, 104],
    low: [101, 99, 101],
    close: [103, 102, 103],
    vol: [6, 5, 6],
  },
};

describe("MEXC Futures candle boundary", () => {
  it("normalizes only USDT perpetual symbols", () => {
    expect(normalizeFuturesSymbol("btcusdt")).toBe("BTC_USDT");
    expect(normalizeFuturesSymbol("BTC_USDT")).toBe("BTC_USDT");
    expect(normalizeFuturesSymbol("HUSDT")).toBe("H_USDT");
    expect(normalizeFuturesSymbol("BTCUSD")).toBeNull();
    expect(normalizeFuturesSymbol("BTC/USDT")).toBeNull();
  });

  it("sorts candles and removes duplicate timestamps", () => {
    expect(parseFuturesKlines(payload)).toEqual([
      { time: 1700000000, open: 100, high: 103, low: 99, close: 102, volume: 5 },
      { time: 1700000060, open: 102, high: 104, low: 101, close: 103, volume: 6 },
    ]);
  });

  it("rejects corrupt or partial data rather than drawing fabricated prices", () => {
    expect(() => parseFuturesKlines({ ...payload, data: { ...payload.data, close: [1] } })).toThrow("Mismatched");
    expect(() => parseFuturesKlines({ ...payload, data: { ...payload.data, high: [99, 103, 104] } })).toThrow("Invalid Futures candle");
    expect(() => parseFuturesKlines({ success: false })).toThrow("failed");
  });
});
