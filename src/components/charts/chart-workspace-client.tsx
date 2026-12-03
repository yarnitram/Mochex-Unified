"use client";

import WorkstationPage from "@/mochex/app/chart/page";
import { UnifiedWorkflowProvider } from "./unified-workflow-context";
import type { ChartContext } from "@/lib/chart/chart-navigation";

export function ChartWorkspaceClient({ symbol, initialInterval = "15m", returnHref = "/watchlist", returnLabel = "Watchlist", context }: {
  symbol: string; initialInterval?: string; preferLinkedMarket?: boolean; returnHref?: string; returnLabel?: string; context?: ChartContext;
}) {
  return <div className="mochex-terminal fixed inset-0 z-[80] overflow-hidden">
    <UnifiedWorkflowProvider initialContext={context}><WorkstationPage initialSymbol={symbol} initialInterval={initialInterval} /></UnifiedWorkflowProvider>
    <a href={returnHref} title={`Return to ${returnLabel}`} aria-label={`Return to ${returnLabel}`}
      className="absolute bottom-1 left-1 z-[100] rounded border border-[#434656] bg-[#131c27] px-2 py-0.5 font-mono text-[9px] text-[#b6c4ff] hover:bg-[#212b36]">← {returnLabel}</a>
  </div>;
}
