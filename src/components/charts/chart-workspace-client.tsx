"use client";

import WorkstationPage from "@/mochex/app/chart/page";

export function ChartWorkspaceClient({ symbol, initialInterval = "15m", returnHref = "/watchlist", returnLabel = "Watchlist" }: {
  symbol: string; initialInterval?: string; preferLinkedMarket?: boolean; returnHref?: string; returnLabel?: string;
}) {
  return <div className="mochex-terminal fixed inset-0 z-[80] overflow-hidden">
    <WorkstationPage initialSymbol={symbol} initialInterval={initialInterval} />
    <a href={returnHref} title={`Return to ${returnLabel}`} aria-label={`Return to ${returnLabel}`}
      className="absolute bottom-1 left-1 z-[100] rounded border border-[#434656] bg-[#131c27] px-2 py-0.5 font-mono text-[9px] text-[#b6c4ff] hover:bg-[#212b36]">← {returnLabel}</a>
  </div>;
}
