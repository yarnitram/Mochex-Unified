"use client";

import { useEffect, useState } from "react";
import { InteractiveCandlestickChart } from "./interactive-candlestick-chart";
import { FUTURES_INTERVALS, normalizeFuturesSymbol } from "@/lib/chart/futures-klines";
import {
  createInitialMultiChartState,
  getVisiblePanes,
  setGridLayoutMode,
  toggleGridSyncOption,
  toggleMaximizePane,
  updateActivePaneResolution,
  updateActivePaneSymbol,
  type GridLayoutMode,
  type MultiChartWorkspaceState,
} from "@/lib/chart/multi-chart-grid";

const STORAGE_KEY = "mochex-unified:chart-grid:v1";
const layouts: GridLayoutMode[] = ["1x1", "2x1", "1x2", "2x2"];

export function ChartWorkspaceClient({ symbol, initialInterval = "15m", preferLinkedMarket = false }: {
  symbol: string;
  initialInterval?: string;
  preferLinkedMarket?: boolean;
}) {
  const initialSymbol = normalizeFuturesSymbol(symbol) ?? "BTC_USDT";
  const [grid, setGrid] = useState<MultiChartWorkspaceState>(() => createInitialMultiChartState(initialSymbol, initialInterval));
  const [draftSymbols, setDraftSymbols] = useState<Record<string, string>>({});
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as MultiChartWorkspaceState;
        if (layouts.includes(saved.layoutMode) && Array.isArray(saved.panes) && saved.panes.length === 4) {
          const panes = saved.panes.map((pane) => ({
            ...pane,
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
  const gridClass = grid.maximizedPaneId || grid.layoutMode === "1x1"
    ? "grid-cols-1"
    : grid.layoutMode === "1x2" ? "grid-cols-1" : "grid-cols-1 xl:grid-cols-2";

  function applySymbol(paneId: string, currentSymbol: string) {
    const normalized = normalizeFuturesSymbol(draftSymbols[paneId] ?? currentSymbol);
    if (!normalized) return;
    setGrid((state) => updateActivePaneSymbol(state, normalized, paneId));
    setDraftSymbols((current) => ({ ...current, [paneId]: normalized }));
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div>
          <h1 className="text-2xl font-bold">Chart workspace</h1>
          <p className="text-xs text-muted">MEXC USDT perpetual futures · drawings, indicators, and read-only replay</p>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2" aria-label="Chart layout">
          {layouts.map((layout) => (
            <button type="button" key={layout} onClick={() => setGrid((state) => setGridLayoutMode(state, layout))}
              aria-pressed={grid.layoutMode === layout}
              className={`rounded border px-2 py-1 text-sm ${grid.layoutMode === layout ? "border-accent text-accent" : "border-line text-muted"}`}>
              {layout}
            </button>
          ))}
          <button type="button" aria-pressed={grid.sync.syncSymbol}
            onClick={() => setGrid((state) => toggleGridSyncOption(state, "syncSymbol"))}
            className={`rounded border px-2 py-1 text-sm ${grid.sync.syncSymbol ? "border-accent text-accent" : "border-line text-muted"}`}>
            Sync symbol
          </button>
          <button type="button" aria-pressed={grid.sync.syncInterval}
            onClick={() => setGrid((state) => toggleGridSyncOption(state, "syncInterval"))}
            className={`rounded border px-2 py-1 text-sm ${grid.sync.syncInterval ? "border-accent text-accent" : "border-line text-muted"}`}>
            Sync interval
          </button>
        </div>
      </div>

      <div className={`grid gap-3 ${gridClass}`}>
        {panes.map((pane) => (
          <div key={pane.id} onClick={() => setGrid((state) => state.activePaneId === pane.id ? state : { ...state, activePaneId: pane.id })}
            className={`min-w-0 overflow-hidden rounded-xl border bg-panel ${grid.activePaneId === pane.id ? "border-accent" : "border-line"}`}>
            <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2">
              <span className="text-xs text-muted">{pane.id.replace("pane-", "Pane ")}</span>
              <input aria-label={`Symbol for ${pane.id}`} value={draftSymbols[pane.id] ?? pane.symbol}
                onChange={(event) => setDraftSymbols((current) => ({ ...current, [pane.id]: event.target.value }))}
                onKeyDown={(event) => { if (event.key === "Enter") applySymbol(pane.id, pane.symbol); }}
                className="w-32 rounded border border-line bg-paper px-2 py-1 font-mono text-sm" />
              <button type="button" onClick={() => applySymbol(pane.id, pane.symbol)} className="text-xs text-accent">Load</button>
              <span className="text-xs text-muted">{pane.resolution}</span>
              {grid.layoutMode !== "1x1" && (
                <button type="button" className="ml-auto text-xs text-muted" onClick={() => setGrid((state) => toggleMaximizePane(state, pane.id))}>
                  {grid.maximizedPaneId === pane.id ? "Restore" : "Maximize"}
                </button>
              )}
            </div>
            <InteractiveCandlestickChart key={`${pane.id}:${pane.symbol}:${pane.resolution}`}
              symbol={pane.symbol} initialInterval={pane.resolution}
              onIntervalChange={(interval) => setGrid((state) => updateActivePaneResolution(state, interval, pane.id))}
              height={grid.layoutMode === "2x2" && !grid.maximizedPaneId ? 420 : 650}
              showOverlayToggle={false} />
          </div>
        ))}
      </div>
    </section>
  );
}
