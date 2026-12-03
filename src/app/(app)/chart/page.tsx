import { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ChartWorkspaceClient } from "@/components/charts/chart-workspace-client";
import { cleanSymbol } from "@/lib/format";
import { parseChartContext } from "@/lib/chart/chart-navigation";

interface Props {
  searchParams: Promise<{ symbol?: string; interval?: string; source?: string; record?: string }>;
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { symbol = "BTC_USDT" } = await searchParams;
  const cleanSym = cleanSymbol(symbol);
  return {
    title: `${cleanSym} Chart Workspace | Mochex Unified`,
    description: `Full-screen interactive MEXC Futures technical analysis workstation and live market stats for ${cleanSym}.`,
  };
}

export default async function ChartIndexPage({ searchParams }: Props) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const raw = await searchParams;
  const context = parseChartContext(new URLSearchParams(raw as Record<string, string>));
  return (
    <ChartWorkspaceClient key={`${context.symbol}:${context.interval}:${context.recordId ?? ""}`}
      symbol={context.symbol} initialInterval={context.interval} preferLinkedMarket={!!context.source}
      context={context}
      returnHref={context.returnHref ?? "/watchlist"} returnLabel={context.returnLabel ?? "Watchlist"} />
  );
}
