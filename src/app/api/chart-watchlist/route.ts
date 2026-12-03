import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { normalizeWatchlistToken } from "@/lib/chart/token-watchlist";

const columns = "id,symbol,created_at";

export async function GET() {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { data, error } = await db.from("chart_watchlist_tokens").select(columns)
    .eq("user_id", user.id).order("created_at", { ascending: true });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ tokens: data ?? [] });
}

export async function POST(request: Request) {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = await request.json();
    const symbol = normalizeWatchlistToken(body?.symbol);
    const { error } = await db.from("chart_watchlist_tokens").upsert({ user_id: user.id, symbol },
      { onConflict: "user_id,symbol", ignoreDuplicates: true });
    if (error) throw new Error(error.message);
    const { data, error: readError } = await db.from("chart_watchlist_tokens").select(columns)
      .eq("user_id", user.id).eq("symbol", symbol).single();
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
