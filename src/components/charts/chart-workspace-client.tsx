"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowDownRight, ArrowLeft, ArrowUpRight, BarChart3, CalendarRange, ChevronLeft, ChevronRight, Circle, Columns2, Eraser, Eye, EyeOff, Grid2X2, Layers3, Lock, Magnet, Maximize2, Minus, MousePointer2, PanelRightClose, PanelRightOpen, Pause, Play, Plus, Redo2, RotateCcw, Rows2, Search, Square, Trash2, TrendingUp, Type, Undo2, Unlock } from "lucide-react";
import { InteractiveCandlestickChart, type ChartTerminalHandle, type ChartTerminalStatus, type DrawingTool } from "./interactive-candlestick-chart";
import { FUTURES_INTERVALS, normalizeFuturesSymbol } from "@/lib/chart/futures-klines";
import { CHART_INDICATORS } from "@/lib/chart-indicator-library";
import { createInitialMultiChartState, getVisiblePanes, setGridLayoutMode, toggleGridSyncOption, toggleMaximizePane, updateActivePaneResolution, updateActivePaneSymbol, type GridLayoutMode, type MultiChartWorkspaceState } from "@/lib/chart/multi-chart-grid";

const STORAGE_KEY = "mochex-unified:chart-grid:v1";
const layouts: GridLayoutMode[] = ["1x1", "2x1", "1x2", "2x2"];
const intervals = ["1m", "5m", "15m", "1h", "4h", "1d"];
const tools: Array<{ id: DrawingTool; label: string; icon: typeof Square }> = [
  { id: "select", label: "Cursor", icon: MousePointer2 },
  { id: "trendline", label: "Trend line", icon: TrendingUp },
  { id: "horizontal_line", label: "Horizontal line", icon: Minus },
  { id: "vertical_line", label: "Vertical line", icon: Columns2 },
  { id: "ray", label: "Ray", icon: ChevronRight },
  { id: "rectangle", label: "Rectangle", icon: Square },
  { id: "gann_box", label: "Gann box", icon: Grid2X2 },
  { id: "ellipse", label: "Ellipse", icon: Circle },
  { id: "path", label: "Path", icon: Layers3 },
  { id: "brush", label: "Brush", icon: Eraser },
  { id: "text", label: "Text note", icon: Type },
  { id: "fibonacci", label: "Fibonacci", icon: Rows2 },
  { id: "trend_fib", label: "Fibonacci extension", icon: TrendingUp },
  { id: "long_position", label: "Long position", icon: ArrowUpRight },
  { id: "short_position", label: "Short position", icon: ArrowDownRight },
  { id: "date_range", label: "Date range", icon: CalendarRange },
  { id: "fixed_range_volume_profile", label: "Fixed range volume profile", icon: BarChart3 },
  { id: "risk_reward", label: "Risk / reward", icon: BarChart3 },
];

export function ChartWorkspaceClient({ symbol, initialInterval = "15m", preferLinkedMarket = false, returnHref = "/watchlist", returnLabel = "Watchlist" }: {
  symbol: string; initialInterval?: string; preferLinkedMarket?: boolean; returnHref?: string; returnLabel?: string;
}) {
  const initialSymbol = normalizeFuturesSymbol(symbol) ?? "BTC_USDT";
  const [grid, setGrid] = useState<MultiChartWorkspaceState>(() => createInitialMultiChartState(initialSymbol, initialInterval));
  const [loaded, setLoaded] = useState(false);
  const [symbolDraft, setSymbolDraft] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sidebarTab, setSidebarTab] = useState<"indicators" | "objects">("indicators");
  const [indicatorQuery, setIndicatorQuery] = useState("");
  const [statuses, setStatuses] = useState<Record<string, ChartTerminalStatus>>({});
  const handles = useRef<Record<string, ChartTerminalHandle | null>>({});

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as MultiChartWorkspaceState;
        if (layouts.includes(saved.layoutMode) && Array.isArray(saved.panes) && saved.panes.length === 4) {
          const panes = saved.panes.map((pane) => ({ ...pane,
            symbol: normalizeFuturesSymbol(typeof pane.symbol === "string" ? pane.symbol : "") ?? "BTC_USDT",
            resolution: typeof pane.resolution === "string" && pane.resolution in FUTURES_INTERVALS ? pane.resolution : "15m",
          }));
          if (preferLinkedMarket) {
            panes[0] = { ...panes[0], symbol: initialSymbol, resolution: initialInterval };
            if (saved.sync?.syncSymbol) panes.forEach((pane) => { pane.symbol = initialSymbol; });
            if (saved.sync?.syncInterval) panes.forEach((pane) => { pane.resolution = initialInterval; });
          }
          setGrid({ ...saved, activePaneId: preferLinkedMarket ? "pane-0" : saved.activePaneId, panes });
        }
      }
    } catch { /* Invalid local preference: use defaults. */ }
    setLoaded(true);
  }, [initialSymbol, initialInterval, preferLinkedMarket]);

  useEffect(() => {
    if (!loaded) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(grid)); } catch { /* Optional preference. */ }
  }, [grid, loaded]);

  const panes = getVisiblePanes(grid).filter((pane) => !grid.maximizedPaneId || pane.id === grid.maximizedPaneId);
  const activePane = grid.panes.find((pane) => pane.id === grid.activePaneId) ?? grid.panes[0];
  const status = statuses[activePane.id];
  const handle = handles.current[activePane.id];
  const twoColumns = !grid.maximizedPaneId && (grid.layoutMode === "2x1" || grid.layoutMode === "2x2");
  const twoRows = !grid.maximizedPaneId && (grid.layoutMode === "1x2" || grid.layoutMode === "2x2");

  function applySymbol() {
    const normalized = normalizeFuturesSymbol(symbolDraft ?? activePane.symbol);
    if (normalized) setGrid((state) => updateActivePaneSymbol(state, normalized, activePane.id));
    setSymbolDraft(null);
  }
  function updateStatus(id: string, next: ChartTerminalStatus) {
    setStatuses((current) => JSON.stringify(current[id]) === JSON.stringify(next) ? current : { ...current, [id]: next });
  }

  return (
    <section className="fixed inset-0 z-[80] flex min-h-0 flex-col overflow-hidden bg-[#050f19] text-[#d5e2f3]" aria-label="Mochex Charts terminal">
      <header className="flex h-12 shrink-0 items-center gap-2 border-b border-[#203349] bg-[#0b1826] px-2 text-xs sm:px-3">
        <Link href={returnHref} aria-label={`Back to ${returnLabel}`} title={`Back to ${returnLabel}`} className="terminal-header-button"><ArrowLeft size={16} /></Link>
        <div className="mr-2 hidden items-center gap-2 border-r border-[#263b52] pr-3 sm:flex"><span className="grid size-6 place-items-center rounded bg-[#2962ff] font-bold text-white">M</span><strong className="whitespace-nowrap tracking-[.12em] text-white">MOCHEX <span className="text-[#5488ff]">CHARTS</span></strong></div>
        <form onSubmit={(event) => { event.preventDefault(); applySymbol(); }} className="flex min-w-0 items-center gap-1 rounded border border-[#2b425c] bg-[#101f30] px-2 focus-within:border-[#2962ff]">
          <Search size={14} className="shrink-0 text-[#7790aa]" /><input aria-label="Chart symbol" value={symbolDraft ?? activePane.symbol} onChange={(event) => setSymbolDraft(event.target.value)} className="h-7 w-20 bg-transparent font-mono text-xs font-semibold text-white outline-none sm:w-28" /><button type="submit" className="sr-only">Load symbol</button>
        </form>
        <span className="hidden whitespace-nowrap text-[10px] font-bold tracking-wide text-[#8198b4] lg:block">MEXC PERP</span>
        <div className="mx-1 hidden h-5 border-l border-[#263b52] sm:block" />
        <div className="flex items-center gap-0.5 overflow-x-auto" aria-label="Chart intervals">{intervals.map((interval) => <button key={interval} type="button" aria-pressed={activePane.resolution === interval} onClick={() => setGrid((state) => updateActivePaneResolution(state, interval, activePane.id))} className={`rounded px-1.5 py-1 font-semibold transition-colors ${activePane.resolution === interval ? "bg-[#244b89] text-[#a9c6ff]" : "text-[#8198b4] hover:bg-[#1b3046] hover:text-white"}`}>{interval}</button>)}</div>
        <div className="ml-auto flex shrink-0 items-center gap-1">
          <button type="button" title="Indicators" onClick={() => { setSidebarOpen(true); setSidebarTab("indicators"); }} className="terminal-header-button"><BarChart3 size={16} /><span className="hidden lg:inline">Indicators</span></button>
          <button type="button" title="Replay" onClick={() => handle?.startReplay()} className="terminal-header-button"><RotateCcw size={16} /><span className="hidden lg:inline">Replay</span></button>
          <div className="mx-1 hidden h-5 border-l border-[#263b52] md:block" />
          <div className="hidden items-center gap-0.5 md:flex" aria-label="Chart layout">{layouts.map((layout) => { const Icon = layout === "1x1" ? Square : layout === "2x1" ? Columns2 : layout === "1x2" ? Rows2 : Grid2X2; return <button key={layout} type="button" title={`${layout} layout`} aria-label={`${layout} layout`} aria-pressed={grid.layoutMode === layout} onClick={() => setGrid((state) => setGridLayoutMode(state, layout))} className={`terminal-header-button ${grid.layoutMode === layout ? "!bg-[#244b89] !text-[#a9c6ff]" : ""}`}><Icon size={15} /></button>; })}</div>
          <button type="button" title="Toggle analysis panel" aria-label="Toggle analysis panel" onClick={() => setSidebarOpen((value) => !value)} className="terminal-header-button">{sidebarOpen ? <PanelRightClose size={17} /> : <PanelRightOpen size={17} />}</button>
        </div>
      </header>
      <div className="flex min-h-0 flex-1">
        <nav aria-label="Drawing tools" className="flex w-11 shrink-0 flex-col items-center gap-1 overflow-y-auto border-r border-[#203349] bg-[#0b1826] py-2">
          {tools.map(({ id, label, icon: Icon }) => <button key={id} type="button" title={label} aria-label={label} aria-pressed={status?.activeTool === id} disabled={status?.drawingsLocked || status?.drawingsHidden} onClick={() => handle?.selectTool(id)} className={`grid size-9 shrink-0 place-items-center rounded transition-colors disabled:opacity-30 ${status?.activeTool === id ? "bg-[#204a89] text-[#a9c6ff]" : "text-[#839bb6] hover:bg-[#1c3045] hover:text-white"}`}><Icon size={18} strokeWidth={1.7} /></button>)}
          <div className="my-1 w-6 border-t border-[#263b52]" />
          <button type="button" title={status?.magnetActive ? "Disable magnet" : "Enable magnet"} aria-label={status?.magnetActive ? "Disable magnet" : "Enable magnet"} aria-pressed={!!status?.magnetActive} onClick={() => handle?.toggleMagnet()} className={`grid size-9 shrink-0 place-items-center rounded hover:bg-[#1c3045] ${status?.magnetActive ? "text-[#64dce4]" : "text-[#839bb6]"}`}><Magnet size={18} /></button>
          <button type="button" title="Undo drawing" aria-label="Undo drawing" disabled={!status?.canUndo || status?.drawingsLocked} onClick={() => handle?.undoDrawing()} className="grid size-9 shrink-0 place-items-center rounded text-[#839bb6] hover:bg-[#1c3045] disabled:opacity-30"><Undo2 size={18} /></button>
          <button type="button" title="Redo drawing" aria-label="Redo drawing" disabled={!status?.canRedo || status?.drawingsLocked} onClick={() => handle?.redoDrawing()} className="grid size-9 shrink-0 place-items-center rounded text-[#839bb6] hover:bg-[#1c3045] disabled:opacity-30"><Redo2 size={18} /></button>
          <button type="button" title={status?.drawingsLocked ? "Unlock drawings" : "Lock drawings"} aria-label={status?.drawingsLocked ? "Unlock drawings" : "Lock drawings"} aria-pressed={!!status?.drawingsLocked} onClick={() => handle?.toggleDrawingLock()} className="grid size-9 shrink-0 place-items-center rounded text-[#839bb6] hover:bg-[#1c3045]">{status?.drawingsLocked ? <Lock size={18} /> : <Unlock size={18} />}</button>
          <button type="button" title={status?.drawingsHidden ? "Show drawings" : "Hide drawings"} aria-label={status?.drawingsHidden ? "Show drawings" : "Hide drawings"} aria-pressed={!!status?.drawingsHidden} onClick={() => handle?.toggleDrawingVisibility()} className="grid size-9 shrink-0 place-items-center rounded text-[#839bb6] hover:bg-[#1c3045]">{status?.drawingsHidden ? <EyeOff size={18} /> : <Eye size={18} />}</button>
          <button type="button" title="Clear drawings" aria-label="Clear drawings" disabled={status?.drawingsLocked} onClick={() => handle?.clearDrawings()} className="grid size-9 shrink-0 place-items-center rounded text-[#839bb6] hover:bg-[#482831] hover:text-[#ff8b99] disabled:opacity-30"><Eraser size={18} /></button>
        </nav>
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className={`grid min-h-0 flex-1 gap-px bg-[#27405a] ${twoColumns ? "grid-cols-2" : "grid-cols-1"} ${twoRows ? "grid-rows-2" : "grid-rows-1"}`}>
            {panes.map((pane) => <div key={pane.id} onPointerDown={() => setGrid((state) => state.activePaneId === pane.id ? state : { ...state, activePaneId: pane.id })} className={`relative min-h-0 min-w-0 overflow-hidden bg-[#0b111a] ${grid.activePaneId === pane.id && panes.length > 1 ? "ring-1 ring-inset ring-[#3478f6]" : ""}`}>
              <div className="absolute right-3 top-2 z-10 flex items-center gap-1 rounded bg-[#0c1a29]/90 px-1 text-[10px] text-[#9fb6d0]"><span>{pane.symbol.replace("_", "/")} · {pane.resolution}</span>{panes.length > 1 && <button type="button" title={grid.maximizedPaneId ? "Restore pane" : "Maximize pane"} onClick={() => setGrid((state) => toggleMaximizePane(state, pane.id))} className="p-1 hover:text-white"><Maximize2 size={12} /></button>}</div>
              <InteractiveCandlestickChart key={`${pane.id}:${pane.symbol}:${pane.resolution}`} ref={(instance) => { handles.current[pane.id] = instance; }} terminalMode isActivePane={grid.activePaneId === pane.id} symbol={pane.symbol} initialInterval={pane.resolution} onIntervalChange={(interval) => setGrid((state) => updateActivePaneResolution(state, interval, pane.id))} onTerminalStatusChange={(next) => updateStatus(pane.id, next)} height={650} showOverlayToggle={false} />
            </div>)}
          </div>
          {status?.replayIndex !== null && status?.replayIndex !== undefined && <div className="flex h-10 shrink-0 items-center gap-2 border-t border-[#263b52] bg-[#101e2d] px-3 text-xs"><span className="mr-2 font-semibold text-[#a9c6ff]">REPLAY</span><button type="button" aria-label="Previous bar" className="terminal-replay-button" onClick={() => handle?.stepReplay(-1)}><ChevronLeft size={16} /></button><button type="button" aria-label={status.replayPlaying ? "Pause replay" : "Play replay"} className="terminal-replay-button" onClick={() => handle?.toggleReplay()}>{status.replayPlaying ? <Pause size={15} /> : <Play size={15} />}</button><button type="button" aria-label="Next bar" className="terminal-replay-button" onClick={() => handle?.stepReplay(1)}><ChevronRight size={16} /></button><input aria-label="Replay position" type="range" min={0} max={Math.max(0, status.replayCount - 1)} value={status.replayIndex} onChange={(event) => handle?.seekReplay(Number(event.target.value))} className="mx-2 min-w-12 flex-1 accent-[#2962ff]" /><span className="font-mono text-[#90a8c2]">{status.replayIndex + 1}/{status.replayCount}</span><button type="button" className="terminal-replay-button" onClick={() => handle?.exitReplay()}>Exit</button></div>}
        </div>
        {sidebarOpen && <aside className="flex w-56 shrink-0 flex-col border-l border-[#203349] bg-[#0d1b2a] sm:w-64" aria-label="Analysis panel">
          <div className="flex h-10 shrink-0 border-b border-[#263b52]"><button type="button" onClick={() => setSidebarTab("indicators")} aria-pressed={sidebarTab === "indicators"} className={`flex-1 text-xs font-semibold ${sidebarTab === "indicators" ? "border-b-2 border-[#3478f6] text-white" : "text-[#829bb6]"}`}>Indicators</button><button type="button" onClick={() => setSidebarTab("objects")} aria-pressed={sidebarTab === "objects"} className={`flex-1 text-xs font-semibold ${sidebarTab === "objects" ? "border-b-2 border-[#3478f6] text-white" : "text-[#829bb6]"}`}>Object Tree</button></div>
          {status?.activeTool === "text" && <div className="border-b border-[#263b52] p-2"><input aria-label="Drawing text" value={status.textDraft} onChange={(event) => handle?.setTextDraft(event.target.value)} maxLength={120} placeholder="Type a note, then click chart" className="w-full rounded border border-[#345071] bg-[#101f30] px-2 py-1.5 text-xs text-white outline-none focus:border-[#3478f6]" /><p className="mt-1 text-[10px] text-[#7790aa]">Click the chart to place this note.</p></div>}
          <div className="flex gap-1 border-b border-[#263b52] p-2 text-[11px]"><button type="button" aria-pressed={grid.sync.syncSymbol} onClick={() => setGrid((state) => toggleGridSyncOption(state, "syncSymbol"))} className={`flex-1 rounded border px-2 py-1 ${grid.sync.syncSymbol ? "border-[#3478f6] bg-[#244b89] text-white" : "border-[#345071] text-[#8ca5bf]"}`}>Sync symbol</button><button type="button" aria-pressed={grid.sync.syncInterval} onClick={() => setGrid((state) => toggleGridSyncOption(state, "syncInterval"))} className={`flex-1 rounded border px-2 py-1 ${grid.sync.syncInterval ? "border-[#3478f6] bg-[#244b89] text-white" : "border-[#345071] text-[#8ca5bf]"}`}>Sync interval</button></div>
          {sidebarTab === "indicators" ? <div className="overflow-y-auto p-3"><p className="mb-3 text-[10px] font-semibold uppercase tracking-widest text-[#6e89a4]">Moving averages</p>{([20, 50, 100, 200] as const).map((period) => { const key = `ema${period}` as keyof ChartTerminalStatus["emas"]; return <button key={period} type="button" onClick={() => handle?.toggleEma(period)} aria-pressed={!!status?.emas[key]} className="mb-1 flex w-full items-center justify-between rounded px-2 py-2 text-xs hover:bg-[#1a2e43]"><span>EMA {period}</span><Eye size={15} className={status?.emas[key] ? "text-[#5794ff]" : "text-[#526a83]"} /></button>; })}<div className="my-3 border-t border-[#263b52]" /><button type="button" onClick={() => handle?.openScript()} className="flex w-full items-center gap-2 rounded border border-[#345071] px-2 py-2 text-xs text-[#bad0ee] hover:bg-[#1c3045]"><Plus size={14} />Custom indicator</button></div> : <div className="overflow-y-auto p-3"><p className="mb-3 text-[10px] font-semibold uppercase tracking-widest text-[#6e89a4]">Drawings · {status?.drawings.length ?? 0}</p>{status?.drawings.length ? status.drawings.map((drawing, index) => <button key={drawing.id} type="button" onClick={() => handle?.selectDrawing(drawing.id)} className="mb-1 flex w-full items-center gap-2 rounded px-2 py-2 text-left text-xs hover:bg-[#1a2e43]"><Layers3 size={14} className="text-[#5794ff]" /><span className="capitalize">{drawing.type.replaceAll("_", " ")} {index + 1}</span></button>) : <p className="text-xs leading-5 text-[#7790aa]">Choose a drawing tool on the left, then draw on the chart. Saved objects appear here.</p>}{!!status?.drawings.length && <button type="button" onClick={() => handle?.clearDrawings()} className="mt-3 flex items-center gap-2 text-xs text-[#e28a98]"><Trash2 size={14} />Clear all drawings</button>}</div>}
          {sidebarTab === "indicators" && <div className="min-h-0 flex-1 overflow-y-auto border-t border-[#263b52] p-3">
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-[#6e89a4]">Mochex indicator catalog</p>
            <input aria-label="Search indicators" value={indicatorQuery} onChange={(event) => setIndicatorQuery(event.target.value)} placeholder="Search indicators" className="mb-2 w-full rounded border border-[#345071] bg-[#101f30] px-2 py-1.5 text-xs text-white outline-none focus:border-[#3478f6]" />
            {CHART_INDICATORS.filter((item) => `${item.name} ${item.category}`.toLowerCase().includes(indicatorQuery.toLowerCase())).map((item) => <button key={item.id} type="button" aria-pressed={!!status?.activeIndicatorIds.includes(item.id)} onClick={() => handle?.toggleIndicator(item.id)} title={item.description} className={`mb-1 w-full rounded border px-2 py-2 text-left text-xs hover:bg-[#1b3046] ${status?.activeIndicatorIds.includes(item.id) ? "border-[#3478f6] bg-[#18376a] text-white" : "border-[#263b52] text-[#a7bdd7]"}`}><span className="block font-medium">{item.name}</span><span className="text-[10px] text-[#7690ac]">{item.category}</span></button>)}
          </div>}
        </aside>}
      </div>
      <footer className="flex h-6 shrink-0 items-center gap-3 border-t border-[#203349] bg-[#0b1826] px-3 text-[10px] text-[#8198b4]"><span className="font-semibold text-[#9eb9e3]">MOCHEX CHARTS</span><span>{activePane.symbol.replace("_", "/")} · {activePane.resolution}</span><span className="ml-auto">{status?.loading ? "Loading market data…" : status?.price != null ? `Last ${status.price.toLocaleString()}` : "MEXC Futures"}</span></footer>
    </section>
  );
}
