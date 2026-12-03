import { normalizeFuturesSymbol } from "./futures-klines";
import { deriveTradeSide } from "@/lib/types";
export type WorkflowRecord = {
  id: string; symbol: string; source: "watchlist" | "triggered" | "trade" | "closed-trade" | "journal";
  entry_price: number | null; stop_loss: number | null; take_profit: number | null; exit_price: number | null;
  side: "long" | "short"; notes?: string | null; journal_id?: string | null; source_trade_alert_id?: string | null;
};
export type WorkflowData = { watchlist: WorkflowRecord[]; triggered: WorkflowRecord[]; trades: WorkflowRecord[]; journal: WorkflowRecord[] };
export function workflowRecord(row: Record<string, any>, source: WorkflowRecord["source"]): WorkflowRecord {
  return { ...row, id: row.id, source, symbol: normalizeFuturesSymbol(row.symbol) ?? row.symbol,
    entry_price: row.entry_price ?? row.fired_price ?? null, stop_loss: row.stop_loss ?? row.stop_price ?? null,
    take_profit: row.take_profit ?? null, exit_price: row.exit_price ?? null,
    side: row.direction === "short" || row.direction === "long" ? row.direction : deriveTradeSide({ ...row, entry_price: row.entry_price ?? row.fired_price, stop_loss: row.stop_loss ?? row.stop_price }) };
}
export function validateRecordedTrade(body: Record<string, unknown>) {
  const symbol = normalizeFuturesSymbol(String(body.symbol ?? ""));
  const side = body.side === "long" || body.side === "short" ? body.side : null;
  const positive = (value: unknown) => value !== "" && value != null && Number.isFinite(Number(value)) && Number(value) > 0;
  if (!symbol || !side || !["entry", "stop", "target", "margin", "leverage"].every((key) => positive(body[key]))) throw new Error("Enter a valid symbol, direction, entry, stop, target, margin and leverage.");
  const entry = Number(body.entry), stop = Number(body.stop), target = Number(body.target);
  if (side === "long" ? !(stop < entry && target > entry) : !(stop > entry && target < entry)) throw new Error("Stop and target must match the trade direction.");
  return { symbol, side, entry, stop, target, margin: Number(body.margin), leverage: Number(body.leverage) };
}
