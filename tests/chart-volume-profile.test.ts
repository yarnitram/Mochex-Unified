import { describe, it, expect } from "vitest";
import { calculateFixedRangeVolumeProfile } from "@/lib/chart/volume-profile";

describe("Mochex fixed range volume profile", () => {
  const bars = [
    { time: 1000, open: 100, high: 110, low: 95, close: 108, volume: 100 },
    { time: 2000, open: 108, high: 112, low: 105, close: 106, volume: 900 },
    { time: 3000, open: 106, high: 115, low: 104, close: 114, volume: 200 },
  ];

  it("conserves selected candle volume and computes the value area around POC", () => {
    const result = calculateFixedRangeVolumeProfile(bars, 3000, 2000, 24)!;
    expect(result.barCount).toBe(2);
    expect(result.totalVolume).toBe(1100);
    expect(result.buckets.reduce((sum, bucket) => sum + bucket.totalVolume, 0)).toBeCloseTo(1100);
    expect(result.valPrice).toBeLessThanOrEqual(result.pocPrice);
    expect(result.vahPrice).toBeGreaterThanOrEqual(result.pocPrice);
    const valueAreaVolume = result.buckets.filter((bucket) => bucket.isValueArea).reduce((sum, bucket) => sum + bucket.totalVolume, 0);
    expect(valueAreaVolume / result.totalVolume).toBeGreaterThanOrEqual(0.7);
  });

  it("handles an empty range and zero volume without invalid profile coordinates", () => {
    expect(calculateFixedRangeVolumeProfile([], 0, 1)).toBeNull();
    expect(calculateFixedRangeVolumeProfile(bars.map((bar) => ({ ...bar, volume: 0 })), 1000, 3000)).toBeNull();
  });
});
