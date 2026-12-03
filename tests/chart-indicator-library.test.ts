import { describe, expect, it } from "vitest";
import { CHART_INDICATORS, parseActiveIndicatorIds, parseSavedChartScripts } from "@/lib/chart-indicator-library";
import { executeChartScript } from "@/lib/chart-script-engine";
import type { CandleData } from "@/app/api/mexc/kline/route";

const candles = Array.from({ length: 80 }, (_, index) => ({
  time: 1_700_000_000 + index * 60,
  open: 100 + index,
  high: 102 + index,
  low: 98 + index,
  close: 101 + index,
  volume: 1_000 + index,
})) as CandleData[];

describe("Mochex chart indicator library", () => {
  it("runs every catalog indicator on Futures candles", () => {
    for (const indicator of CHART_INDICATORS) {
      const result = executeChartScript(indicator.code, candles);
      expect(result.success, indicator.name).toBe(true);
      expect(result.plots.length, indicator.name).toBeGreaterThan(0);
      expect(result.plots.some((plot) => plot.data.length > 0), indicator.name).toBe(true);
    }
  });

  it("keeps oscillator studies in a separate chart pane", () => {
    for (const id of ["rsi", "macd"]) {
      const indicator = CHART_INDICATORS.find((item) => item.id === id)!;
      const result = executeChartScript(indicator.code, candles);
      expect(result.plots.every((plot) => plot.pane === "oscillator")).toBe(true);
    }
  });

  it("ignores malformed and unknown persisted indicators", () => {
    expect(parseActiveIndicatorIds('["rsi","rsi","unknown",42]')).toEqual(["rsi"]);
    expect(parseActiveIndicatorIds("{")).toEqual([]);
    expect(parseSavedChartScripts('[{"id":"x","name":"Mine","code":"plot(close)","updatedAt":1},{"id":4}]')).toHaveLength(1);
  });

  it("runs Mochex Charts calculate(bars, inputs, ta) line scripts", () => {
    const code = `function calculate(bars, inputs, ta) {
      const values = ta.ema(bars.map(bar => bar.close), 9);
      return bars.map((bar, index) => ({ time: bar.time, value: values[index] }));
    }`;
    const result = executeChartScript(code, candles);
    expect(result.success).toBe(true);
    expect(result.plots[0].data.length).toBeGreaterThan(60);
  });

  it("rejects zone-only scripts until a box renderer is available", () => {
    const result = executeChartScript("function calculate() { return { boxes: [] }; }", candles);
    expect(result.success).toBe(false);
    expect(result.error).toMatch(/Zone boxes/);
  });
});
