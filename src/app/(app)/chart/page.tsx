import { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ChartWorkspaceClient } from "@/components/charts/chart-workspace-client";
import { cleanSymbol } from "@/lib/format";
import { parseChartContext } from "@/lib/chart/chart-navigation";
import Link from "next/link";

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
    <div className="space-y-3">
      {context.returnHref && (
        <Link href={context.returnHref} className="inline-flex rounded border border-line px-3 py-1.5 text-sm text-accent hover:bg-panel-soft">
          ← {context.returnLabel}
        </Link>
      )}
      <ChartWorkspaceClient key={`${context.symbol}:${context.interval}:${context.recordId ?? ""}`}
        symbol={context.symbol} initialInterval={context.interval} preferLinkedMarket={!!context.source} />
    </div>
  );
}
