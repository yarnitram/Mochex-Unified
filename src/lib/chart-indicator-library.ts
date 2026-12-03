import { SCRIPT_TEMPLATES } from "@/lib/chart-script-engine";

export interface ChartIndicator {
  id: string;
  name: string;
  category: "Trend" | "Volatility" | "Momentum" | "Channel";
  description: string;
  code: string;
}

export interface SavedChartScript {
  id: string;
  name: string;
  code: string;
  updatedAt: number;
}

export const CHART_INDICATORS: ChartIndicator[] = [
  {
    id: "ema-ribbon",
    name: "4 EMA Ribbon (20, 50, 100, 200)",
    category: "Trend",
    description: "Mochex trend stack with four exponential moving averages.",
    code: [20, 50, 100, 200].map((period, index) =>
      `plot(ema(close, ${period}), { title: "EMA ${period}", color: "${["#e2e8f0", "#3b82f6", "#facc15", "#f97316"][index]}", lineWidth: 2 });`
    ).join("\n"),
  },
  {
    id: "bollinger",
    name: "Bollinger Bands (20, 2)",
    category: "Volatility",
    description: "Twenty bar basis with upper and lower standard deviation bands.",
    code: SCRIPT_TEMPLATES[1].code,
  },
  {
    id: "donchian",
    name: "Donchian Channels (20)",
    category: "Channel",
    description: "Twenty bar breakout high, low, and midpoint.",
    code: SCRIPT_TEMPLATES[2].code,
  },
  {
    id: "triple-ma",
    name: "Triple Moving Average (10, 30, 100)",
    category: "Trend",
    description: "Three moving averages for trend confirmation.",
    code: SCRIPT_TEMPLATES[3].code,
  },
  {
    id: "rsi",
    name: "RSI (14)",
    category: "Momentum",
    description: "Relative strength index, shown on its own price scale.",
    code: 'plot(rsi(close, 14), { title: "RSI 14", color: "#a78bfa", lineWidth: 2, pane: "oscillator" });',
  },
  {
    id: "macd",
    name: "MACD (12, 26, 9)",
    category: "Momentum",
    description: "MACD and signal line from fast and slow EMAs.",
    code: `const fast = ema(close, 12); const slow = ema(close, 26);
const macd = fast.map((value, i) => value - slow[i]);
plot(macd, { title: "MACD", color: "#38bdf8", lineWidth: 2, pane: "oscillator" });
plot(ema(macd.map(v => Number.isFinite(v) ? v : 0), 9), { title: "Signal", color: "#f97316", lineWidth: 2, pane: "oscillator" });`,
  },
  {
    id: "ema-9-21",
    name: "EMA Ribbon (9 & 21)",
    category: "Trend",
    description: "Fast and slow EMA crossover pair.",
    code: SCRIPT_TEMPLATES[0].code,
  },
];

export function chartIndicatorStorageKey(symbol: string): string {
  return `mochex-unified:indicators:v1:${symbol}`;
}

export function parseActiveIndicatorIds(value: string | null): string[] {
  if (!value) return [];
  try {
    const ids = JSON.parse(value);
    if (!Array.isArray(ids)) return [];
    return [...new Set(ids.filter((id): id is string => typeof id === "string" && CHART_INDICATORS.some((item) => item.id === id)))];
  } catch { return []; }
}

export function parseSavedChartScripts(value: string | null): SavedChartScript[] {
  if (!value) return [];
  try {
    const scripts = JSON.parse(value);
    if (!Array.isArray(scripts)) return [];
    return scripts.filter((item): item is SavedChartScript =>
      !!item && typeof item.id === "string" && typeof item.name === "string" &&
      typeof item.code === "string" && typeof item.updatedAt === "number"
    ).slice(0, 50);
  } catch { return []; }
}
