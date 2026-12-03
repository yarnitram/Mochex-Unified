import { createClient } from "@/lib/supabase/client";

// Compatibility for original chart preferences. Trading records still use the unified APIs.
export async function terminalFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const path = typeof input === "string" ? input : input instanceof URL ? input.pathname : input.url;
  if (path.startsWith("/api/mexc/")) {
    return globalThis.fetch(path.replace("/api/mexc/", "/api/mochex-market/"), init);
  }
  if (!/^\/api\/(layouts|watchlists|alerts)(\/|$)/.test(path)) return globalThis.fetch(input, init);
  const { data } = await createClient().auth.getUser();
  if (!data.user) return Response.json({ error: "Sign in required" }, { status: 401 });
  if (path.endsWith("/notify")) return Response.json({ error: "Chart notification delivery is not configured" }, { status: 501 });
  const parts = path.split("/").filter(Boolean);
  const resource = parts.slice(1, parts[2] === "webhooks" ? 3 : 2).join(":");
  const key = `mochex-unified:${data.user.id}:${resource}`;
  const method = init?.method?.toUpperCase() ?? "GET";
  const isConfig = parts[2] === "webhooks";
  try {
    const stored = JSON.parse(localStorage.getItem(key) ?? (isConfig ? "{}" : "[]"));
    if (method === "GET") return Response.json(stored);
    const body = init?.body ? JSON.parse(String(init.body)) : {};
    if (isConfig) { localStorage.setItem(key, JSON.stringify(body)); return Response.json(body); }
    const list = Array.isArray(stored) ? stored : [];
    const existingByName = (resource === "layouts" || resource === "watchlists") && body.name ? list.find((item: { name: string }) => item.name === body.name) : undefined;
    const id = parts[2] ?? body.id ?? existingByName?.id ?? crypto.randomUUID();
    if (method === "DELETE") { localStorage.setItem(key, JSON.stringify(list.filter((item: { id: string }) => item.id !== id))); return Response.json({ success: true }); }
    const item = { ...list.find((entry: { id: string }) => entry.id === id), ...body, id, updatedAt: new Date().toISOString() };
    localStorage.setItem(key, JSON.stringify([item, ...list.filter((entry: { id: string }) => entry.id !== id)]));
    return Response.json(item);
  } catch { return Response.json({ error: "Browser chart storage unavailable" }, { status: 500 }); }
}
