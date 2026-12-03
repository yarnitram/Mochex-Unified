"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChartWatchlist } from "./chart-watchlist";
import { useUnifiedWorkflow } from "./unified-workflow-context";
import { buildChartHref } from "@/lib/chart/chart-navigation";
import { normalizeFuturesSymbol } from "@/lib/chart/futures-klines";
import { validateRecordedTrade, type WorkflowRecord } from "@/lib/chart/workflow";

export function UnifiedTradingPanel({ mode, symbol, price = 0, onSelectSymbol, onReview }: {
  mode: "list" | "trade"; symbol: string; price?: number; onSelectSymbol: (symbol: string) => void; onReview: () => void;
}) {
  const workflow = useUnifiedWorkflow()!;
  const [tab, setTab] = useState<"tokens" | "watchlist" | "triggered" | "trades" | "journal">("tokens");
  const [form, setForm] = useState({ side: "long", entry: "", stop: "", target: "", margin: "10", leverage: "1", notes: "" });
  const [exit, setExit] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const requestId = useRef<string | null>(null);
  const selected = workflow.selected?.symbol === normalizeFuturesSymbol(symbol) ? workflow.selected : null;
  const intent = workflow.intent?.symbol.replaceAll("_", "") === symbol.replaceAll("_", "") ? workflow.intent : null;
  useEffect(() => {
    const entry = intent?.entry ?? selected?.entry_price ?? price;
    const side = intent?.side ?? selected?.side ?? "long";
    setForm((prior) => ({ ...prior, side, entry: entry > 0 ? String(entry) : "",
      stop: String(intent?.stop ?? selected?.stop_loss ?? (entry > 0 ? entry * (side === "long" ? .98 : 1.02) : "")),
      target: String(intent?.target ?? selected?.take_profit ?? (entry > 0 ? entry * (side === "long" ? 1.04 : .96) : "")),
      notes: selected?.notes ?? "" }));
    setMessage(""); setExit(""); requestId.current = null;
  // Keep a trader's edited prices stable while market data refreshes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, symbol, selected?.id, intent?.key]);
  const choose = (record: WorkflowRecord) => { workflow.select(record); onSelectSymbol(record.symbol.replaceAll("_", "")); onReview(); };
  const inputClass = "w-full rounded border border-[#434656] bg-[#0a141f] px-2 py-1.5 text-xs text-[#d9e3f3] outline-none focus:border-[#2962ff]";
  async function perform(action: "open" | "save" | "close") {
    setBusy(true); setMessage("");
    try {
      if (action === "close") {
        if (!selected || selected.source !== "trade" || !Number.isFinite(Number(exit)) || Number(exit) <= 0) throw new Error("Enter an exit price.");
        const res = await fetch("/api/trade-alerts/close", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ alert_id: selected.id, exit_price: Number(exit), closed_reason: "manual_close", close_notes: form.notes }) });
        const result = await res.json(); if (!res.ok || !result.journalLogged) throw new Error(result.error ?? "Journal close could not be verified.");
        const updated = await workflow.refresh();
        const closed = updated?.trades.find((row) => row.id === selected.id);
        if (closed) workflow.select(closed);
        setMessage("Trade closed and saved to Journal.");
      } else {
        const plan = validateRecordedTrade({ symbol, ...form });
        requestId.current ??= crypto.randomUUID();
        const setup = action === "save";
        const linkedSetup = selected && (selected.source === "watchlist" || selected.source === "triggered") ? selected : null;
        const res = await fetch(setup ? "/api/watchlist" : "/api/chart-workflow", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(setup
          ? { symbol: plan.symbol, entry_price: plan.entry, stop_loss: plan.stop, take_profit: plan.target, notes: form.notes, trigger_price: plan.entry, trigger_direction: plan.side === "long" ? "below" : "above", order_type: "market" }
          : { ...form, symbol: plan.symbol, request_id: requestId.current, source: linkedSetup?.source ?? null, record: linkedSetup?.id ?? null }) });
        const result = await res.json(); if (!res.ok) throw new Error(result.error ?? "Could not save trading record");
        const updated = await workflow.refresh();
        if (!setup) {
          const trade = updated?.trades.find((row) => row.id === result.trade.id);
          if (trade) workflow.select(trade);
        }
        requestId.current = null;
        setMessage(setup ? "Setup saved to your trading Watchlist." : "Trade recorded on the Trades page.");
      }
    } catch (error) { setMessage((error as Error).message); }
    finally { setBusy(false); }
  }
  return <div className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-[#131c27] font-mono text-[#d9e3f3]">
    {workflow.error && <p role="alert" className="m-2 rounded border border-red-500/30 p-2 text-xs text-red-300">{workflow.error}</p>}
    {mode === "list" ? <>
      <div className="grid grid-cols-3 gap-1 border-b border-[#1f2536] p-2">{(["tokens", "watchlist", "triggered", "trades", "journal"] as const).map((name) => <button key={name} type="button" onClick={() => setTab(name)} className={`rounded px-2 py-1.5 text-[11px] capitalize ${tab === name ? "bg-[#2962ff] text-white" : "bg-[#17202b] text-[#848e9c]"}`}>{name === "tokens" ? "Watchlist" : `${name === "watchlist" ? "Setups" : name} (${workflow.data[name].length})`}</button>)}</div>
      {tab === "tokens" ? <ChartWatchlist symbol={symbol} onSelectSymbol={(savedSymbol) => { workflow.clear(); onSelectSymbol(savedSymbol); }} /> : <>
      <div className="flex items-center justify-between border-b border-[#1f2536] p-2 text-xs"><span>Unified trading records</span><button type="button" onClick={() => { workflow.clear(); onReview(); }} className="text-[#b6c4ff]">+ New setup / trade</button></div>
      {workflow.data[tab].length === 0 && <p className="p-3 text-xs text-[#848e9c]">No {tab} records yet.</p>}
      {workflow.data[tab].map((record) => <button key={record.id} type="button" onClick={() => choose(record)} className="border-b border-[#1f2536] px-3 py-2 text-left hover:bg-[#212b36]"><span className="flex justify-between text-xs font-semibold"><span>{record.symbol.replace("_", "/")}</span><span className={record.side === "long" ? "text-[#00c087]" : "text-[#ff3b30]"}>{record.side.toUpperCase()}</span></span><span className="mt-1 block text-[10px] text-[#848e9c]">{record.source} · Entry {record.entry_price ?? "—"}</span></button>)}
      </> }
    </> : <div className="space-y-3 p-3">
      <div><h3 className="text-xs font-bold uppercase">Trade record · {symbol.replace("_", "")}</h3><p className="mt-1 text-[10px] leading-4 text-[#848e9c]">Record your trade and review it in Journal. No exchange order is placed.</p></div>
      {selected && <p className="rounded border border-[#434656] p-2 text-[10px]">{selected.source} · {selected.id.slice(0, 8)} · {selected.side.toUpperCase()}<br />Entry {selected.entry_price ?? "—"} · Stop {selected.stop_loss ?? "—"} · Target {selected.take_profit ?? "—"}</p>}
      {selected?.source === "trade" ? <>
        <label className="block text-[11px]">Exit price<input aria-label="Exit price" type="number" step="any" className={inputClass} value={exit} onChange={(event) => setExit(event.target.value)} /></label>
        <button type="button" onClick={() => setExit(String(price))} className="text-[10px] text-[#b6c4ff]">Use current market price</button>
        <label className="block text-[11px]">Review notes<textarea aria-label="Review notes" className={inputClass} value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} /></label>
        <button type="button" disabled={busy || !!workflow.error} onClick={() => void perform("close")} className="w-full rounded bg-[#2962ff] p-2 text-xs font-bold text-white disabled:opacity-50">Close trade & journal</button>
        <Link href={buildChartReturn(selected)} className="block text-xs text-[#b6c4ff]">View on Trades</Link>
      </> : selected && (selected.source === "closed-trade" || selected.source === "journal") ? <>
        <p className="text-xs">Exit {selected.exit_price ?? "—"}</p>
        <Link className="block rounded bg-[#2962ff] p-2 text-center text-xs text-white" href={selected.source === "journal" ? buildChartReturn(selected) : `/journal?focus=${selected.journal_id ?? ""}#record-${selected.journal_id ?? ""}`}>View Journal & analytics</Link>
      </> : <>
        <label className="block text-[11px]">Direction<select aria-label="Trade direction" className={inputClass} value={form.side} onChange={(event) => setForm({ ...form, side: event.target.value })}><option value="long">Long</option><option value="short">Short</option></select></label>
        <button type="button" disabled={price <= 0} onClick={() => setForm({ ...form, entry: String(price) })} className="text-[10px] text-[#b6c4ff] disabled:opacity-50">Use current market entry</button>
        {(["entry", "stop", "target", "margin", "leverage"] as const).map((field) => <label key={field} className="block text-[11px] capitalize">{field}{field === "margin" ? " (USDT)" : ""}<input aria-label={`Trade ${field}`} type="number" step="any" className={inputClass} value={form[field]} onChange={(event) => setForm({ ...form, [field]: event.target.value })} /></label>)}
        <label className="block text-[11px]">Setup notes<textarea aria-label="Setup notes" className={inputClass} value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} /></label>
        <div className="flex gap-2"><button type="button" disabled={busy || !!workflow.error} onClick={() => void perform("save")} className="flex-1 rounded border border-[#434656] p-2 text-xs disabled:opacity-50">Save setup</button><button type="button" disabled={busy || !!workflow.error} onClick={() => void perform("open")} className="flex-1 rounded bg-[#2962ff] p-2 text-xs text-white disabled:opacity-50">Record trade</button></div>
      </>}
      {message && <p role="status" className="rounded border border-[#434656] p-2 text-xs leading-5">{message}</p>}
    </div>}
  </div>;
}
function buildChartReturn(record: WorkflowRecord) {
  const url = buildChartHref(record.symbol, record.source, record.id);
  if (!url) return "/watchlist";
  if (record.source === "journal") return `/journal?focus=${record.id}#record-${record.id}`;
  return `/trades?tab=${record.source === "trade" ? "active" : "closed"}&focus=${record.id}#record-${record.id}`;
}
