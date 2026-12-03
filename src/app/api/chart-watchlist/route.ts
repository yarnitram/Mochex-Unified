import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { normalizeWatchlistToken } from "@/lib/chart/token-watchlist";

const columns = "id,symbol,created_at,group_id";

export async function GET() {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { error: ensureError } = await db.rpc("ensure_chart_watchlist");
  if (ensureError) return NextResponse.json({ error: ensureError.message }, { status: 500 });
  const { data: groups, error: groupError } = await db.from("chart_watchlist_groups").select("id,name,created_at")
    .eq("user_id", user.id).order("created_at", { ascending: true }).order("id");
  if (groupError) return NextResponse.json({ error: groupError.message }, { status: 500 });
  const { data, error } = await db.from("chart_watchlist_tokens").select(columns)
    .eq("user_id", user.id).order("created_at", { ascending: true });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ tokens: data ?? [], groups: groups ?? [], user_id: user.id });
}

export async function POST(request: Request) {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = await request.json();
    const symbol = normalizeWatchlistToken(body?.symbol);
    let groupId = body?.group_id;
    if (!groupId) {
      const { data, error } = await db.rpc("ensure_chart_watchlist");
      if (error) throw new Error(error.message);
      groupId = data;
    }
    const { data: group } = await db.from("chart_watchlist_groups").select("id").eq("user_id", user.id).eq("id", groupId).maybeSingle();
    if (!group) throw new Error("Watchlist not found");
    const { error } = await db.from("chart_watchlist_tokens").upsert({ user_id: user.id, symbol, group_id: groupId },
      { onConflict: "group_id,symbol", ignoreDuplicates: true });
    if (error) throw new Error(error.message);
    const { data, error: readError } = await db.from("chart_watchlist_tokens").select(columns)
      .eq("user_id", user.id).eq("group_id", groupId).eq("symbol", symbol).single();
    if (readError) throw new Error(readError.message);
    return NextResponse.json({ token: data });
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 400 });
  }
}

export async function DELETE(request: Request) {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = await request.json();
    if (typeof body?.id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.id)) {
      throw new Error("Valid saved token ID required");
    }
    const { data, error } = await db.from("chart_watchlist_tokens").delete()
      .eq("user_id", user.id).eq("id", body.id).select("id").maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) return NextResponse.json({ error: "Saved token not found" }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 400 });
  }
}
