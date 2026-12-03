"use client";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { ChartContext } from "@/lib/chart/chart-navigation";
import type { WorkflowData, WorkflowRecord } from "@/lib/chart/workflow";

type Intent = { symbol: string; side: "long" | "short"; entry?: number; stop?: number; target?: number; key: number };
type Context = {
  data: WorkflowData; error: string | null; selected: WorkflowRecord | null; intent: Intent | null;
  select: (record: WorkflowRecord) => void; refresh: () => Promise<WorkflowData | null>;
  clear: () => void;
};
const Context = createContext<Context | null>(null);
const empty: WorkflowData = { watchlist: [], triggered: [], trades: [], journal: [] };
export const useUnifiedWorkflow = () => useContext(Context);
export function UnifiedWorkflowProvider({ children, initialContext }: { children: React.ReactNode; initialContext?: ChartContext }) {
  const [data, setData] = useState<WorkflowData>(empty);
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [selection, setSelection] = useState<{ id: string; source: string } | null>(initialContext?.recordId ? { id: initialContext.recordId, source: initialContext.source! } : null);
  const [intent, setIntent] = useState<Intent | null>(null);
  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/chart-workflow", { cache: "no-store" });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error ?? "Could not load trading records");
      setData(result); setError(null); setLoaded(true); return result as WorkflowData;
    } catch (error) { setError((error as Error).message); return null; }
  }, []);
  useEffect(() => {
    void refresh(); const timer = setInterval(() => { void refresh(); }, 5000);
    return () => clearInterval(timer);
  }, [refresh]);
  useEffect(() => {
    const handler = (event: Event) => {
      setSelection((current) => current?.source === "watchlist" || current?.source === "triggered" ? current : null);
      const detail = (event as CustomEvent).detail;
      const order = detail.order;
      if (typeof (order?.symbol ?? detail.symbol) !== "string") return;
      setIntent({ ...(order ? { symbol: order.symbol, side: order.side, entry: order.price ?? order.limitPrice, stop: order.stopLoss, target: order.takeProfit } : detail), key: Date.now() });
    };
    window.addEventListener("unified:record-trade", handler);
    return () => window.removeEventListener("unified:record-trade", handler);
  }, []);
  const selected = selection ? [...data.watchlist, ...data.triggered, ...data.trades, ...data.journal]
    .find((record) => record.id === selection.id && (record.source === selection.source ||
      (["trade", "closed-trade"].includes(record.source) && ["trade", "closed-trade"].includes(selection.source)))) ?? null : null;
  return <Context.Provider value={{ data, error: error ?? (loaded && selection && !selected ? "This trading record is no longer available. Select another record or create a new setup." : null), selected, intent, select: (record) => { setSelection({ id: record.id, source: record.source }); setIntent(null); }, clear: () => { setSelection(null); setIntent(null); }, refresh }}>{children}</Context.Provider>;
}
