"""Apply the narrow unified integration boundary to a fresh original-source import."""
from pathlib import Path
import re
root = Path(__file__).resolve().parents[1]
base = root / "src/mochex"
client = base / "lib/mexc/client.ts"
text = client.read_text(encoding="utf-8")
start = text.index("  public async getKlines(")
end = text.index("  /**", start)
text = text[:start] + '''  public async getKlines(options: FetchKlinesOptions): Promise<CandlestickBar[]> {
    const query = new URLSearchParams({ symbol: options.symbol, resolution: options.resolution, limit: String(options.limit ?? 1500) });
    if (options.endTime !== undefined) query.set("endTime", String(options.endTime));
    const response = await fetch("/api/mochex-market/klines?" + query);
    if (!response.ok) throw new Error("MEXC Futures candle feed unavailable");
    return response.json();
  }

''' + text[end:]
client.write_text(text, encoding="utf-8")
# The renderer already has a REST fallback. Never subscribe its Futures chart to Spot streams.
ws = base / "lib/mexc/websocket.ts"
text = ws.read_text(encoding="utf-8")
start = text.index("  public connect(): void {")
end = text.index("  public disconnect()", start)
text = text[:start] + '  public connect(): void { /* Futures polling is handled by the renderer and sidebar. */ }\n\n' + text[end:]
ws.write_text(text, encoding="utf-8")
for file in base.rglob("*.ts*"):
    if file.name in ["terminal-fetch.ts", "use-auth.ts", "client.ts"]:
        continue
    text = file.read_text(encoding="utf-8")
    if re.search(r'fetch\(["\x27\x60]/api/(layouts|watchlists|alerts|mexc)', text):
        text = text.replace('"use client";', '"use client";\nimport { terminalFetch as fetch } from "@/mochex/lib/terminal-fetch";', 1) if '"use client";' in text else 'import { terminalFetch as fetch } from "@/mochex/lib/terminal-fetch";\n' + text
    file.write_text(text, encoding="utf-8")
# Remove the original POI navigation entry, preserving the rest of the tactical header.
header = base / "components/terminal/TacticalHeader.tsx"
text = header.read_text(encoding="utf-8")
start = text.index("        {/* Institutional POI Radar Page Link */}")
end = text.index("        {/*", start + 12)
text = text[:start] + text[end:]
header.write_text(text, encoding="utf-8")
# Supply /chart/[symbol] and linked-record defaults to the original page.
page = base / "app/chart/page.tsx"
text = page.read_text(encoding="utf-8").replace(
    "export default function WorkstationPage() {",
    'export default function WorkstationPage({ initialSymbol = "BTC_USDT", initialInterval = "15m" }: { initialSymbol?: string; initialInterval?: string }) {'
).replace('urlParams.get("symbol") || urlParams.get("pair")', 'urlParams.get("symbol") || urlParams.get("pair") || initialSymbol'
).replace('urlParams.get("tf") || urlParams.get("interval") || urlParams.get("resolution")', 'urlParams.get("tf") || urlParams.get("interval") || urlParams.get("resolution") || initialInterval')
page.write_text(text, encoding="utf-8")
# No POI/Radar alerts appear in the chart sidebar. Keep ordinary chart alerts browser-scoped.
sidebar = base / "components/terminal/RightSidebar.tsx"
text = sidebar.read_text(encoding="utf-8").replace('return alerts.filter(isRadarAlert);', 'return [];')
text = text.replace('return alerts;', 'return chartAlerts;')
text = text.replace('24/7 Cloud', 'Browser').replace('Monitored 24/7 on server even if your browser is closed', 'Monitored while this chart is open')
text = text.replace('No alerts configured yet. Add a price level above, or create Radar Alarms on /radar.', 'No chart alerts configured. Add a price level above.')
text = text.replace("No chart-specific alerts configured yet. Switch to 'All (0)' tab to see Radar POI alarms.", "No chart alerts configured yet.")
sidebar.write_text(text, encoding="utf-8")
