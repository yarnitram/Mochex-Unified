"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Edit3, List, Plus, Search, Trash2, X } from "lucide-react";
import { AddPairModal } from "@/mochex/components/watchlist/AddPairModal";
import { calculatePricePrecision } from "@/mochex/lib/chart/price-precision";
import { normalizeWatchlistToken, parseWatchlistQuotes, type WatchlistGroup, type WatchlistQuote, type WatchlistToken } from "@/lib/chart/token-watchlist";

type SavedLists = { tokens: WatchlistToken[]; groups: WatchlistGroup[]; user_id: string };
export function ChartWatchlist({ symbol: selectedSymbol, onSelectSymbol }: { symbol: string; onSelectSymbol: (symbol: string) => void }) {
  const [data, setData] = useState<SavedLists>({ tokens: [], groups: [], user_id: "" });
  const [activeProfileId, setActiveProfileId] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [isListDropdownOpen, setIsListDropdownOpen] = useState(false);
  const [isCreatingProfile, setIsCreatingProfile] = useState(false);
  const [newProfileName, setNewProfileName] = useState("");
  const [editingProfileId, setEditingProfileId] = useState<string | null>(null);
  const [editingProfileName, setEditingProfileName] = useState("");
  const [isAddPairOpen, setIsAddPairOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [quotes, setQuotes] = useState<Record<string, WatchlistQuote>>({});
  const [quoteError, setQuoteError] = useState("");
  const profiles = data.groups.map((group) => ({ ...group, symbols: data.tokens.filter((token) => token.group_id === group.id).map((token) => token.symbol.replace("_", "")) }));
  const activeProfile = profiles.find((group) => group.id === activeProfileId) ?? profiles[0];
  const activeListName = activeProfile?.name ?? "Watchlist";
  const activeSymbols = activeProfile?.symbols ?? [];
  const tickerList = activeSymbols.filter((symbol) => symbol.includes(searchQuery.trim().toUpperCase().replaceAll("/", "").replaceAll("_", ""))).map((symbol) => {
    const quote = quotes[symbol];
    return { symbol, price: quote?.price ?? 0, change: quote?.change ?? 0, volume: quote?.volume ?? null, hasQuote: !!quote, hasChange: quote?.change != null };
  });
  const refresh = useCallback(async () => {
    const response = await fetch("/api/chart-watchlist", { cache: "no-store" });
    const next: SavedLists & { error?: string } = await response.json();
    if (!response.ok) throw new Error(next.error ?? "Could not load watchlists");
    setData(next);
    setActiveProfileId((current) => {
      let saved: string | null = null;
      try { saved = localStorage.getItem(`mochex-unified:${next.user_id}:active-watchlist`); } catch {}
      return [current, saved].find((id) => next.groups.some((group) => group.id === id)) ?? next.groups[0]?.id ?? "";
    });
    return next;
  }, []);
  useEffect(() => { void refresh().catch((error: Error) => setError(error.message)).finally(() => setLoading(false)); }, [refresh]);
  useEffect(() => {
    if (activeProfileId && data.user_id) { try { localStorage.setItem(`mochex-unified:${data.user_id}:active-watchlist`, activeProfileId); } catch {} }
  }, [activeProfileId, data.user_id]);
  useEffect(() => {
    const controller = new AbortController(); let pending = false;
    async function poll() {
      if (pending) return; pending = true;
      try {
        const response = await fetch("/api/mochex-market/ticker", { signal: controller.signal });
        if (!response.ok) throw new Error();
        const parsed = parseWatchlistQuotes(await response.json());
        if (!Object.keys(parsed).length) throw new Error();
        setQuotes(parsed); setQuoteError("");
      } catch { if (!controller.signal.aborted) setQuoteError("Market data unavailable · quotes may be stale"); }
      finally { pending = false; }
    }
    void poll(); const timer = setInterval(() => { void poll(); }, 4000);
    return () => { controller.abort(); clearInterval(timer); };
  }, []);
  async function mutate(url: string, method: string, body: object) {
    const response = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error ?? "Could not update watchlist");
    await refresh(); return result;
  }
  async function run(action: () => Promise<void>) {
    if (busyRef.current) return; busyRef.current = true; setBusy(true); setError(""); setMessage("");
    try { await action(); } catch (error) { setError((error as Error).message); } finally { busyRef.current = false; setBusy(false); }
  }
  const handleAddSymbol = (symbol: string) => { void run(async () => {
    await mutate("/api/chart-watchlist", "POST", { symbol: normalizeWatchlistToken(symbol), group_id: activeProfile?.id });
    setMessage(`${symbol.replace("USDT", "/USDT")} added to ${activeListName}.`);
  }); };
  const handleRemoveSymbol = (symbol: string, event: React.MouseEvent) => { event.stopPropagation(); void run(async () => {
    const token = data.tokens.find((token) => token.group_id === activeProfile?.id && token.symbol.replace("_", "") === symbol);
    if (token) await mutate("/api/chart-watchlist", "DELETE", { id: token.id });
    setMessage("Pair removed from watchlist.");
  }); };
  const handleSelectProfile = (id: string) => { setActiveProfileId(id); setSearchQuery(""); setIsListDropdownOpen(false); };
  const handleCreateProfile = (event: React.FormEvent) => { event.preventDefault(); void run(async () => {
    const result = await mutate("/api/chart-watchlist/groups", "POST", { name: newProfileName });
    setActiveProfileId(result.group.id); setNewProfileName(""); setIsCreatingProfile(false); setIsListDropdownOpen(false);
  }); };
  const handleRenameProfile = (id: string, name: string) => { void run(async () => {
    await mutate("/api/chart-watchlist/groups", "PATCH", { id, name }); setEditingProfileId(null);
  }); };
  const handleDeleteProfile = (id: string, event: React.MouseEvent) => { event.stopPropagation(); void run(async () => {
    await mutate("/api/chart-watchlist/groups", "DELETE", { id }); setMessage("Watchlist removed.");
  }); };
  return <div className="flex min-h-0 flex-1 flex-col font-mono">
    {error && !isAddPairOpen && <p role="alert" className="px-3 py-2 text-xs text-tertiary">{error}</p>}
    {message && <p role="status" className="sr-only">{message}</p>}
    {quoteError && <p role="status" className="px-3 py-1 text-[10px] text-muted">{quoteError}</p>}
          {/* Named Watchlist Profile Selector Ribbon (DEC-091) */}
          <div className="px-2.5 py-1.5 border-b border-border bg-surface-container-low flex items-center justify-between text-xs font-mono">
            <div className="relative">
              <button
                aria-label="Choose watchlist" aria-expanded={isListDropdownOpen} disabled={loading || busy} onClick={() => setIsListDropdownOpen(!isListDropdownOpen)}
                className="flex items-center gap-1.5 text-on-surface hover:text-primary font-semibold transition-colors cursor-pointer"
              >
                <List size={12} className="text-muted" />
                <span suppressHydrationWarning>{activeListName}</span>
                <ChevronDown size={11} className="text-muted" />
              </button>

              {isListDropdownOpen && (
                <div className="absolute top-full left-0 mt-1 w-56 bg-surface-container-low border border-border rounded-md shadow-2xl py-1 z-50">
                  <div className="px-2.5 py-1 border-b border-border text-[10px] font-semibold text-muted uppercase tracking-wider flex items-center justify-between">
                    <span>Watchlists / Profiles</span>
                    <button
                      onClick={() => setIsCreatingProfile(true)}
                      className="text-primary hover:underline flex items-center gap-0.5 text-[10px] cursor-pointer"
                    >
                      <Plus size={10} />
                      <span>New</span>
                    </button>
                  </div>

                  {/* Profile list */}
                  <div className="max-h-52 overflow-y-auto py-0.5">
                    {profiles.map((p) => (
                      <div
                        key={p.id}
                        className={`flex items-center justify-between px-2.5 py-1.5 text-xs hover:bg-surface-container transition-colors cursor-pointer group ${
                          p.id === activeProfileId ? "text-primary font-bold bg-primary/10" : "text-on-surface"
                        }`}
                        onClick={() => handleSelectProfile(p.id)}
                      >
                        {editingProfileId === p.id ? (
                          <input
                            type="text"
                            aria-label="Watchlist name" maxLength={60} value={editingProfileName}
                            onChange={(e) => setEditingProfileName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") handleRenameProfile(p.id, editingProfileName);
                              if (e.key === "Escape") setEditingProfileId(null);
                            }}
                            onBlur={() => handleRenameProfile(p.id, editingProfileName)}
                            autoFocus
                            onClick={(e) => e.stopPropagation()}
                            className="bg-surface px-1.5 py-0.5 rounded border border-primary text-xs text-on-surface w-32 outline-hidden"
                          />
                        ) : (
                          <div className="flex items-center gap-1.5 truncate">
                            {p.id === activeProfileId && <Check size={12} className="text-primary shrink-0" />}
                            <span className="truncate">{p.name}</span>
                            <span className="text-[10px] text-muted font-normal shrink-0">({p.symbols.length})</span>
                          </div>
                        )}

                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingProfileId(p.id);
                              setEditingProfileName(p.name);
                            }}
                            title="Rename Profile" aria-label={`Rename ${p.name}`}
                            className="p-1 hover:text-primary text-muted rounded cursor-pointer"
                          >
                            <Edit3 size={11} />
                          </button>
                          {profiles.length > 1 && (
                            <button
                              onClick={(e) => handleDeleteProfile(p.id, e)}
                              title="Delete Profile" aria-label={`Delete ${p.name}`}
                              className="p-1 hover:text-tertiary text-muted rounded cursor-pointer"
                            >
                              <Trash2 size={11} />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Inline Create Form */}
                  {isCreatingProfile && (
                    <form onSubmit={handleCreateProfile} className="p-2 border-t border-border bg-surface-container-lowest">
                      <div className="flex items-center gap-1">
                        <input
                          type="text"
                          aria-label="New watchlist name" maxLength={60} placeholder="Profile name..."
                          value={newProfileName}
                          onChange={(e) => setNewProfileName(e.target.value)}
                          autoFocus
                          className="flex-1 bg-surface-container-low px-2 py-1 rounded text-xs border border-border text-on-surface outline-hidden"
                        />
                        <button
                          type="submit"
                          disabled={!newProfileName.trim()}
                          className="px-2 py-1 rounded bg-primary text-white text-[10px] font-semibold hover:bg-primary-hover disabled:opacity-40 cursor-pointer"
                        >
                          Add
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setIsCreatingProfile(false);
                            setNewProfileName("");
                          }}
                          className="p-1 text-muted hover:text-on-surface cursor-pointer"
                        >
                          <X size={12} />
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}
            </div>

            <span suppressHydrationWarning className="text-[10px] text-muted">{tickerList.length} pairs</span>
          </div>

          {/* Search Input + Add Pair Action */}
          <div className="p-2 border-b border-border bg-surface-container-lowest flex items-center gap-2">
            <div className="flex-1 relative flex items-center">
              <Search size={13} className="absolute left-2.5 text-muted pointer-events-none" />
              <input
                type="text"
                aria-label="Search pair in watchlist" value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search pair in list..."
                className="w-full bg-surface-container-low text-on-surface placeholder-muted text-xs font-mono pl-7 pr-2 py-1.5 rounded border border-outline-variant/30 focus:outline-hidden focus:border-primary-container transition-colors"
              />
            </div>
            <button
              onClick={() => setIsAddPairOpen(true)}
              title="Add market pair to watchlist" aria-label="Add market pair to watchlist"
              className="p-1.5 rounded bg-surface-container-low hover:bg-surface-container text-muted hover:text-primary border border-outline-variant/30 transition-colors shrink-0"
            >
              <Plus size={14} />
            </button>
          </div>

          {/* Ticker Table Header */}
          <div className="grid grid-cols-12 px-3 py-1.5 text-[10px] font-mono text-muted uppercase tracking-wider border-b border-border bg-surface-container-lowest">
            <span className="col-span-5 text-left">Symbol / Vol</span>
            <span className="col-span-4 text-right">Last Price</span>
            <span className="col-span-3 text-right">24h Chg</span>
          </div>

          {/* High-Density Ticker Rows */}
          <div className="flex-1 overflow-y-auto no-scrollbar">
            {loading && <p className="p-3 text-xs text-muted">Loading watchlist…</p>}
            {!loading && !tickerList.length && <p className="p-3 text-xs text-muted">{searchQuery ? "No matching pairs in this watchlist." : "No pairs yet. Use + to add a market pair."}</p>}
            {tickerList.map((t) => {
              const isSelected = t.symbol === selectedSymbol;
              const isPositive = t.change >= 0;
              return (
                <div
                  key={t.symbol}
                  role="button" tabIndex={0} aria-label={`Open ${t.symbol.replace("USDT", "/USDT")} chart`} onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); onSelectSymbol(t.symbol); } }} onClick={() => onSelectSymbol(t.symbol)}
                  className={`grid grid-cols-12 items-center px-3 py-2 cursor-pointer transition-colors border-b border-border/40 group ${
                    isSelected
                      ? "bg-surface-container-high border-l-2 border-l-primary-container"
                      : "hover:bg-surface-container-low"
                  }`}
                >
                  {/* Symbol & Volume */}
                  <div className="col-span-5 flex flex-col">
                    <span className="text-xs font-mono font-bold text-on-surface">
                      {t.symbol.replace("USDT", "")}
                      <span className="text-[10px] font-normal text-muted">/USDT</span>
                    </span>
                    <span className="text-[9px] font-mono text-muted">
                      Vol {t.hasQuote && t.volume != null ? t.volume >= 1000 ? `${(t.volume / 1000).toFixed(1)}K` : t.volume.toFixed(0) : "—"}
                    </span>
                  </div>

                  {/* Price */}
                  <div className="col-span-4 text-right font-mono text-xs font-semibold text-on-surface">
                    {t.hasQuote ? calculatePricePrecision(t.price).formatPrice(t.price) : "—"}
                  </div>

                  {/* Change Pill + Quick Remove */}
                  <div className="col-span-3 flex items-center justify-end gap-1">
                    <span
                      className={`text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded text-right ${
                        isPositive
                          ? "bg-secondary/15 text-secondary border border-secondary/30"
                          : "bg-tertiary/15 text-tertiary border border-tertiary/30"
                      }`}
                    >
                      {t.hasChange ? `${isPositive ? "+" : ""}${t.change.toFixed(2)}%` : "—"}
                    </span>

                    <button
                      onClick={(e) => handleRemoveSymbol(t.symbol, e)}
                      title="Remove from watchlist" aria-label={`Remove ${t.symbol.replace("USDT", "/USDT")} from watchlist`} disabled={busy}
                      className="opacity-0 group-hover:opacity-100 focus:opacity-100 text-muted hover:text-tertiary transition-colors ml-1"
                    >
                      <Trash2 size={11} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
    <AddPairModal isOpen={isAddPairOpen} onClose={() => setIsAddPairOpen(false)} existingSymbols={activeSymbols} onAddSymbol={handleAddSymbol} busy={busy} error={error} />
  </div>;
}
