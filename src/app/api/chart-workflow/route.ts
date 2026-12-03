import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { workflowRecord, validateRecordedTrade } from "@/lib/chart/workflow";
export async function GET() {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const [watchlist, triggered, trades, accounts] = await Promise.all([
    db.from("watchlist_items").select("*").eq("user_id", user.id).order("added_at", { ascending: false }),
    db.from("triggered_watchlist_items").select("*").eq("user_id", user.id).order("fired_at", { ascending: false }),
    db.from("trade_alerts").select("*").eq("user_id", user.id).order("fired_at", { ascending: false }),
    db.from("accounts").select("id").eq("user_id", user.id),
  ]);
  const error = watchlist.error ?? triggered.error ?? trades.error ?? accounts.error;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const ids = (accounts.data ?? []).map((item) => item.id);
  const journal = ids.length ? await db.from("trades").select("*").in("account_id", ids).order("entry_time", { ascending: false }) : { data: [], error: null };
  if (journal.error) return NextResponse.json({ error: journal.error.message }, { status: 500 });
  const journalRows = (journal.data ?? []).map((row) => {
    const source = (trades.data ?? []).find((alert) => alert.id === row.source_trade_alert_id);
    return workflowRecord({ ...row, take_profit: source?.take_profit ?? null }, "journal");
  });
  return NextResponse.json({
    watchlist: (watchlist.data ?? []).map((row) => workflowRecord(row, "watchlist")),
    triggered: (triggered.data ?? []).map((row) => workflowRecord(row, "triggered")),
    trades: (trades.data ?? []).map((row) => ({ ...workflowRecord(row, row.status === "closed" ? "closed-trade" : "trade"), journal_id: journalRows.find((journal) => journal.source_trade_alert_id === row.id)?.id ?? null })),
    journal: journalRows,
  });
}
export async function POST(request: Request) {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = await request.json();
    const plan = validateRecordedTrade(body);
    if (!/^[0-9a-f-]{36}$/i.test(body.request_id ?? "")) throw new Error("Trade request ID required");
    if (body.source != null && !["watchlist", "triggered"].includes(body.source)) throw new Error("Invalid setup source");
    const { data, error } = await db.rpc("open_chart_trade", { p_request: body.request_id, p_symbol: plan.symbol, p_side: plan.side,
      p_entry: plan.entry, p_stop: plan.stop, p_target: plan.target, p_margin: plan.margin, p_leverage: plan.leverage,
      p_source: body.source ?? null, p_record: body.record ?? null, p_notes: body.notes != null ? String(body.notes).slice(0, 10000) : null });
    if (error) throw new Error(error.message);
    return NextResponse.json({ trade: data });
  } catch (error) { return NextResponse.json({ error: (error as Error).message }, { status: 400 }); }
}
