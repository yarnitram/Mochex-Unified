import { describe, expect, it } from "vitest";
import { createAnchorDrawing, createRangeDrawing } from "@/lib/chart/drawing-factory";

describe("chart drawing creation", () => {
  const point = { time: 1_700_000_000, price: 42.5 };

  it("anchors horizontal, vertical, and text drawings to chart coordinates", () => {
    expect(createAnchorDrawing("horizontal_line", point, "#fff", "h")).toEqual({
      id: "h", type: "horizontal_line", price: 42.5, color: "#fff",
    });
    expect(createAnchorDrawing("vertical_line", point, "#fff", "v")).toEqual({
      id: "v", type: "vertical_line", time: point.time, color: "#fff",
    });
    expect(createAnchorDrawing("text", point, "#fff", "t", "  Entry  ")).toMatchObject({
      id: "t", type: "text", time: point.time, price: point.price, text: "Entry",
    });
  });

  it("retains both anchors for ellipse and date-range drawings", () => {
    const end = { time: point.time + 3600, price: 45 };
    for (const tool of ["ellipse", "date_range"] as const) {
      expect(createRangeDrawing(tool, point, end, "#abc", tool)).toEqual({
        id: tool, type: tool, time1: point.time, price1: point.price,
        time2: end.time, price2: end.price, color: "#abc",
      });
    }
  });
});
