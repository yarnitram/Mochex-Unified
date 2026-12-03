from pathlib import Path
root = Path(__file__).resolve().parents[1]
base = root / "src/mochex"
sidebar = base / "components/terminal/RightSidebar.tsx"
text = sidebar.read_text(encoding="utf-8")
position = text.index('onClick={() => setAlertsSubTab("radar")}')
start = text.rfind("<button", 0, position)
end = text.index("</button>", position) + len("</button>")
text = text[:start] + text[end:]
start = text.index('          {alertsSubTab === "radar" ? (')
end = text.index('              {/* Create Alert Form', start)
text = text[:start] + '          {(\n            <>\n' + text[end:]
sidebar.write_text(text, encoding="utf-8")
alerts = base / "lib/alerts/alerts-sync.ts"
text = alerts.read_text(encoding="utf-8").replace(
    'return Array.isArray(parsed) ? parsed : [];',
    'return Array.isArray(parsed) ? parsed.filter((item) => !item.poiMetadata && !String(item.id).startsWith("alert-poi-") && !String(item.id).startsWith("bulk-poi-")) : [];'
).replace('return Array.from(map.values());', 'return Array.from(map.values()).filter((item) => !item.poiMetadata && !item.id.startsWith("alert-poi-") && !item.id.startsWith("bulk-poi-"));')
alerts.write_text(text, encoding="utf-8")
catalog = base / "lib/mexc/symbol-catalog.ts"
text = catalog.read_text(encoding="utf-8")
start = text.index("  // 3. Fallback to direct")
end = text.index("  return getCachedSymbolCatalog();", start)
text = text[:start] + text[end:]
catalog.write_text(text, encoding="utf-8")
for name in ["drawing-math", "shortcuts-resizable-layout", "replay-engine", "custom-scripts-store"]:
    source = Path(r"C:\Users\Samjie\ProjectCenter\Mochex\tests") / f"{name}.test.ts"
    text = source.read_text(encoding="utf-8").replace("@/", "@/mochex/").replace("../src/", "../src/mochex/")
    (root / "tests" / f"mochex-original-{name}.test.ts").write_text(text, encoding="utf-8")
