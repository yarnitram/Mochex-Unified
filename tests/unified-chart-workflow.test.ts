import { describe, it, expect } from "vitest";
import { workflowRecord, validateRecordedTrade } from "@/lib/chart/workflow";
import { buildChartHref, parseChartContext } from "@/lib/chart/chart-navigation";
describe("unified chart workflow", () => {
  const plan = { symbol: "BTCUSDT", side: "long", entry: 100, stop: 95, target: 110, margin: 10, leverage: 2 };
  it("normalizes a recording plan and rejects wrong-side stops, targets and invalid sizes", () => {
    expect(validateRecordedTrade(plan).symbol).toBe("BTC_USDT");
    for (const changes of [{ stop: 105 }, { target: 90 }, { margin: 0 }, { leverage: Infinity }, { entry: "" }, { side: "buy" }]) {
      expect(() => validateRecordedTrade({ ...plan, ...changes })).toThrow();
    }
    expect(validateRecordedTrade({ ...plan, side: "short", stop: 105, target: 90 }).side).toBe("short");
  });
  it("maps setup, alert and journal records to the same chart levels", () => {
    expect(workflowRecord({ id: "a", symbol: "ETHUSDT", fired_price: 100, stop_loss: 105, take_profit: 90 }, "trade")).toMatchObject({ entry_price: 100, stop_loss: 105, side: "short" });
    expect(workflowRecord({ id: "j", symbol: "BTC_USDT", direction: "long", entry_price: 100, stop_price: 95, exit_price: 110 }, "journal")).toMatchObject({ entry_price: 100, stop_loss: 95, exit_price: 110, side: "long" });
  });
  it("round-trips journal navigation through a fixed return route", () => {
    const href = buildChartHref("BTC_USDT", "journal", "journal-record")!;
    const context = parseChartContext(new URL(href, "http://localhost").searchParams);
    expect(context.returnHref).toBe("/journal?tab=active&focus=journal-record#record-journal-record");
    expect(context.source).toBe("journal");
  });
});
