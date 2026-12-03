"""Record provenance and exact source comparison after import and integration edits."""
from pathlib import Path
import hashlib
import json
import subprocess

root = Path(__file__).resolve().parents[1]
source = Path(r"C:\Users\Samjie\ProjectCenter\Mochex")
records = []
for file in sorted((root / "src/mochex").rglob("*")):
    if not file.is_file() or file.suffix not in [".ts", ".tsx"]:
        continue
    relative = file.relative_to(root / "src/mochex")
    original = source / "src" / relative
    if not original.is_file():
        continue
    before = original.read_text(encoding="utf-8-sig").replace("@/", "@/mochex/")
    after = file.read_text(encoding="utf-8-sig")
    records.append({
        "path": str(relative).replace("\\", "/"),
        "original_after_namespace_sha256": hashlib.sha256(before.encode()).hexdigest(),
        "ported_sha256": hashlib.sha256(after.encode()).hexdigest(),
        "identical_after_namespace_change": before == after,
    })
report = {
    "source_repository": "Mochex",
    "source_commit": subprocess.check_output(["git", "-C", str(source), "rev-parse", "HEAD"], text=True).strip(),
    "original_files": len(records),
    "unchanged_after_namespace_change": sum(item["identical_after_namespace_change"] for item in records),
    "files": records,
}
(root / "docs/ORIGINAL-MOCHEX-SOURCE-MANIFEST.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
print({key: report[key] for key in ["source_commit", "original_files", "unchanged_after_namespace_change"]})
print("Integration edits:", [item["path"] for item in records if not item["identical_after_namespace_change"]])
