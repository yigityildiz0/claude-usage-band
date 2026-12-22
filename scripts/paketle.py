#!/usr/bin/env python3
"""Builds one zip per band view, with the default `gorunum` option set to that view.

Usage:  python scripts/paketle.py          ->  dist/kota-bandi-<gorunum>-<version>.zip (4 zips)
        python scripts/paketle.py hepsi    ->  that view only
`dist/` is in .gitignore and never enters the repository. Standard library only.
"""
import json
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
GORUNUMLER = ["hafta", "hafta-model", "hepsi", "baglam"]
INCLUDE = ["hooks", "types", "skills", "README.md", "README.tr.md", "UPDATE.md", "LICENSE", ".claude-plugin/icon.png"]


def files():
    for item in INCLUDE:
        p = ROOT / item
        if p.is_dir():
            yield from (f for f in sorted(p.rglob("*")) if f.is_file())
        elif p.is_file():
            yield p


def build(gorunum: str) -> Path:
    manifest = json.loads((ROOT / ".claude-plugin" / "plugin.json").read_text(encoding="utf-8"))
    manifest["userConfig"]["gorunum"]["default"] = gorunum
    out_dir = ROOT / "dist"
    out_dir.mkdir(exist_ok=True)
    out = out_dir / f"kota-bandi-{gorunum}-{manifest['version']}.zip"
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr(".claude-plugin/plugin.json", json.dumps(manifest, ensure_ascii=False, indent=2) + "\n")
        for f in files():
            z.write(f, f.relative_to(ROOT).as_posix())
    return out


if __name__ == "__main__":
    wanted = sys.argv[1:] or GORUNUMLER
    for g in wanted:
        if g not in GORUNUMLER:
            sys.exit(f"unknown view: {g} (valid: {', '.join(GORUNUMLER)})")
        print(build(g))
