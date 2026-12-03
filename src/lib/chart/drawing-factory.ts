import type { HorizontalLineShape, VerticalLineShape, TextShape, EllipseShape, DateRangeShape } from "@/components/charts/interactive-candlestick-chart";

export type DrawingAnchor = { time: number; price: number };

export function createAnchorDrawing(tool: "horizontal_line" | "vertical_line" | "text", point: DrawingAnchor, color: string, id: string, text = "Note"): HorizontalLineShape | VerticalLineShape | TextShape {
  if (tool === "horizontal_line") return { id, type: tool, price: point.price, color };
  if (tool === "vertical_line") return { id, type: tool, time: point.time, color };
  return { id, type: "text", time: point.time, price: point.price, text: text.trim().slice(0, 120) || "Note", color };
}

export function createRangeDrawing(tool: "ellipse" | "date_range" | "fixed_range_volume_profile", start: DrawingAnchor, end: DrawingAnchor, color: string, id: string): EllipseShape | DateRangeShape {
  return { id, type: tool, time1: start.time, price1: start.price, time2: end.time, price2: end.price, color };
}
