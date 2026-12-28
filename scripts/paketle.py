#!/usr/bin/env python3
"""Builds the two downloadable editions of the band.

Usage:  python scripts/paketle.py   ->  dist/kota-bandi-ultra.zip and dist/kota-bandi-5h.zip

The code is the same in both; only the default of the `gorunum` option differs: `ultra` shows the
weekly limit, `5h` every window of the plan, the 5-hour one too. Each zip carries its own
marketplace file, so the unzipped folder can be installed as it is:

    /plugin marketplace add <the unzipped folder>
    /plugin install kota-bandi@kota-bandi-5h        (or @kota-bandi-ultra)

The names carry no version number, so that releases/latest/download/<name> stays the same link.
`dist/` is in .gitignore and never enters the repository. Standard library only.
"""
import json
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EDITIONS = {"ultra": "hafta", "5h": "hepsi"}
INCLUDE = ["hooks", "types", "skills", "README.md", "README.tr.md", "UPDATE.md", "LICENSE", ".claude-plugin/icon.png"]


def files():
    for item in INCLUDE:
        p = ROOT / item
        if p.is_dir():
            yield from (f for f in sorted(p.rglob("*")) if f.is_file())
        elif p.is_file():
            yield p


def as_json(data: dict) -> str:
    return json.dumps(data, ensure_ascii=False, indent=2) + "\n"


def build(edition: str) -> Path:
    manifest = json.loads((ROOT / ".claude-plugin" / "plugin.json").read_text(encoding="utf-8"))
    manifest["userConfig"]["gorunum"]["default"] = EDITIONS[edition]
    market = json.loads((ROOT / ".claude-plugin" / "marketplace.json").read_text(encoding="utf-8"))
    market["name"] = f"kota-bandi-{edition}"
    out_dir = ROOT / "dist"
    out_dir.mkdir(exist_ok=True)
    out = out_dir / f"kota-bandi-{edition}.zip"
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr(".claude-plugin/plugin.json", as_json(manifest))
        z.writestr(".claude-plugin/marketplace.json", as_json(market))
        for f in files():
            z.write(f, f.relative_to(ROOT).as_posix())
    return out


if __name__ == "__main__":
    for name in EDITIONS:
        print(build(name))
