import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { watchlistGroupName } from "@/lib/chart/token-watchlist";

async function mutate(request: Request, action: "create" | "rename" | "delete") {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = await request.json();
    if (action !== "create" && (typeof body?.id !== "string" || !/^[0-9a-f-]{36}$/i.test(body.id))) throw new Error("Valid watchlist ID required");
    const query = action === "create" ? db.from("chart_watchlist_groups").insert({ user_id: user.id, name: watchlistGroupName(body?.name) })
      : action === "rename" ? db.from("chart_watchlist_groups").update({ name: watchlistGroupName(body?.name) }).eq("user_id", user.id).eq("id", body.id)
      : db.from("chart_watchlist_groups").delete().eq("user_id", user.id).eq("id", body.id);
    const { data, error } = await query.select("id,name,created_at").maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) return NextResponse.json({ error: "Watchlist not found" }, { status: 404 });
    return NextResponse.json({ group: data });
  } catch (error) { return NextResponse.json({ error: (error as Error).message }, { status: 400 }); }
}
export const POST = (request: Request) => mutate(request, "create");
export const PATCH = (request: Request) => mutate(request, "rename");
export const DELETE = (request: Request) => mutate(request, "delete");
