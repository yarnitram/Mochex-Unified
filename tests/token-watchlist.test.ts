import { describe, expect, it } from "vitest";
import { normalizeWatchlistToken } from "@/lib/chart/token-watchlist";

describe("token-only watchlist symbols", () => {
  it("normalizes token names and USDT pair variants into one saved symbol", () => {
    for (const input of ["btc", " BTCUSDT ", "BTC_USDT", "btc/usdt"]) expect(normalizeWatchlistToken(input)).toBe("BTC_USDT");
    expect(normalizeWatchlistToken("1000PEPE")).toBe("1000PEPE_USDT");
  });
  it("rejects empty input, other quote pairs, addresses and malformed values", () => {
    for (const input of [null, {}, 123, "", " ", "B", "BTC/ETH", "BTC_USDC", "BTC USDT", "BTC;drop table", "A".repeat(31), "0x" + "a".repeat(40)]) {
      expect(() => normalizeWatchlistToken(input)).toThrow();
    }
  });
});
