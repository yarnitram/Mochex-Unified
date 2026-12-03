"""Copy the original chart's source dependency closure, never environment/data files."""
from pathlib import Path
import re

source = Path(r"C:\Users\Samjie\ProjectCenter\Mochex\src")
destination = Path(__file__).resolve().parents[1] / "src" / "mochex"
queue = [source / "app/chart/page.tsx"]
seen = set()
external = set()
missing = set()
while queue:
    file = queue.pop()
    if file in seen:
        continue
    seen.add(file)
    content = file.read_text(encoding="utf-8-sig")
    imports = re.findall(r'(?:from\s*|import\s*\()["\x27]([^"\x27]+)', content)
    for specifier in imports:
        if specifier.startswith("@/"):
            base = source / specifier[2:]
        elif specifier.startswith("."):
            base = file.parent / specifier
        else:
            external.add(specifier)
            continue
        candidates = [base, *[Path(str(base) + ext) for ext in [".ts", ".tsx", ".js", ".json"]], base / "index.ts", base / "index.tsx"]
        resolved = next((candidate.resolve() for candidate in candidates if candidate.is_file()), None)
        if resolved:
            queue.append(resolved)
        else:
            missing.add(str(base))
    relative = file.relative_to(source)
    target = destination / relative
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(content.replace("@/", "@/mochex/"), encoding="utf-8")
print(f"Copied {len(seen)} source files")
print("External modules:", sorted(external))
print("Unresolved:", sorted(missing))
