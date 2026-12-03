"use client";

import { useCallback, useEffect, useState } from "react";
import { normalizeWatchlistToken, type WatchlistToken } from "@/lib/chart/token-watchlist";

export function TokenWatchlist({ symbol, onSelectSymbol }: { symbol: string; onSelectSymbol: (symbol: string) => void }) {
  const [tokens, setTokens] = useState<WatchlistToken[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const refresh = useCallback(async () => {
    const response = await fetch("/api/chart-watchlist", { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error ?? "Could not load saved tokens");
    setTokens(data.tokens);
  }, []);
  useEffect(() => {
    void refresh().catch((error: Error) => setError(error.message)).finally(() => setLoading(false));
  }, [refresh]);
  async function mutate(value: string, remove = false) {
    setBusy(true); setError(""); setMessage("");
    try {
      const normalized = remove ? null : normalizeWatchlistToken(value);
      const response = await fetch("/api/chart-watchlist", { method: remove ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify(remove ? { id: value } : { symbol: normalized }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not update saved tokens");
      await refresh();
      if (!remove) setInput("");
      setMessage(remove ? "Token removed from your list." : `${normalized!.replace("_", "/")} saved to Tokens.`);
    } catch (error) { setError((error as Error).message); }
    finally { setBusy(false); }
  }
  const current = normalizeWatchlistToken(symbol);
  const currentSaved = tokens.some((token) => token.symbol === current);
  return <div className="space-y-3 p-3 text-xs">
    <div><h3 className="font-bold">Tokens ({tokens.length})</h3><p className="mt-1 text-[10px] leading-4 text-[#848e9c]">Your symbols to follow. No position details needed.</p></div>
    <button type="button" disabled={busy || loading || currentSaved} onClick={() => void mutate(symbol)} className="w-full rounded border border-[#434656] p-2 text-[#b6c4ff] disabled:opacity-50">{currentSaved ? `${current.replace("_", "/")} saved` : `+ Save ${current.replace("_", "/")}`}</button>
    <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); void mutate(input); }}>
      <label className="min-w-0 flex-1"><span className="sr-only">Token symbol</span><input aria-label="Token symbol" value={input} onChange={(event) => setInput(event.target.value)} placeholder="BTC or ETHUSDT" maxLength={36} className="w-full rounded border border-[#434656] bg-[#0a141f] px-2 py-2 text-xs text-[#d9e3f3] outline-none focus:border-[#2962ff]" /></label>
      <button type="submit" disabled={busy || loading || !input.trim()} className="rounded bg-[#2962ff] px-3 py-2 text-white disabled:opacity-50">Add token</button>
    </form>
    {error && <p role="alert" className="text-red-300">{error}</p>}
    {message && <p role="status" className="text-[#b6c4ff]">{message}</p>}
    {loading ? <p className="text-[#848e9c]">Loading saved tokens…</p> : !tokens.length && <p className="text-[#848e9c]">No saved tokens yet. Add a symbol to start your list.</p>}
    <div>{tokens.map((token) => <div key={token.id} className="flex items-center gap-2 border-b border-[#1f2536]">
      <button type="button" aria-label={`Open ${token.symbol.replace("_", "/")} chart`} onClick={() => onSelectSymbol(token.symbol.replaceAll("_", ""))} className={`min-w-0 flex-1 py-3 text-left font-semibold ${token.symbol === current ? "text-[#b6c4ff]" : "text-[#d9e3f3]"}`}>{token.symbol.replace("_", "/")}</button>
      <button type="button" disabled={busy} aria-label={`Remove ${token.symbol.replace("_", "/")} from tokens`} onClick={() => void mutate(token.id, true)} className="p-2 text-[10px] text-[#848e9c] hover:text-red-300 disabled:opacity-50">Remove</button>
    </div>)}</div>
  </div>;
}
