import { describe, expect, it } from "vitest";
import { normalizeWatchlistToken, parseWatchlistQuotes, watchlistGroupName } from "@/lib/chart/token-watchlist";

describe("token-only watchlist symbols", () => {
  it("normalizes token names and USDT pair variants into one saved symbol", () => {
    for (const input of ["btc", " BTCUSDT ", "BTC_USDT", "btc/usdt"]) expect(normalizeWatchlistToken(input)).toBe("BTC_USDT");
    expect(normalizeWatchlistToken("1000PEPE")).toBe("1000PEPE_USDT");
    expect(normalizeWatchlistToken("HUSDT")).toBe("H_USDT");
  });
  it("rejects empty input, other quote pairs, addresses and malformed values", () => {
    for (const input of [null, {}, 123, "", " ", "?", "BTC/ETH", "BTC_USDC", "BTC USDT", "BTC;drop table", "A".repeat(31), "0x" + "a".repeat(40)]) {
      expect(() => normalizeWatchlistToken(input)).toThrow();
    }
  });
  it("validates profile names before writes", () => {
    expect(watchlistGroupName("  Core Majors  ")).toBe("Core Majors");
    for (const name of [null, "", "   ", "x".repeat(61)]) expect(() => watchlistGroupName(name)).toThrow();
  });
  it("converts fractional price changes once and preserves actual zero values", () => {
    const quotes = parseWatchlistQuotes([
      { symbol: "BTCUSDT", lastPrice: "100", priceChangePercent: "0", volume: "0" },
      { symbol: "ETH_USDT", lastPrice: "10", priceChangePercent: "-0.025", volume: "1234" },
      { symbol: "SOLUSDT", lastPrice: "0", priceChangePercent: ".2" },
      { symbol: "BADUSDT", lastPrice: "NaN" },
    ]);
    expect(quotes.BTCUSDT).toEqual({ price: 100, change: 0, volume: 0 });
    expect(quotes.ETHUSDT).toEqual({ price: 10, change: -2.5, volume: 1234 });
    expect(quotes.SOLUSDT).toBeUndefined();
    expect(quotes.BADUSDT).toBeUndefined();
    expect(() => parseWatchlistQuotes({ error: "unavailable" })).toThrow();
    expect(parseWatchlistQuotes([{ symbol: "BTCUSDT", lastPrice: "100" }]).BTCUSDT).toEqual({ price: 100, change: null, volume: null });
  });
});
