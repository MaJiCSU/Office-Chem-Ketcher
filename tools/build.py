#!/usr/bin/env python3
"""Build dist/ketcher-chemistry-<version>.plugin, installable from ONLYOFFICE's Plugin Manager."""
import hashlib
import json
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PLUGIN = ROOT / "plugin"

for name in ("index.html", "LICENSE", "NOTICE"):
    if not (PLUGIN / "ketcher" / name).is_file():
        sys.exit(f"plugin/ketcher/{name} is missing; run tools/update-ketcher.py first")

version = json.loads((PLUGIN / "config.json").read_text())["version"]
target = ROOT / "dist" / f"ketcher-chemistry-{version}.plugin"
target.parent.mkdir(exist_ok=True)

# ONLYOFFICE expects config.json at the top of the archive.
files = {p.relative_to(PLUGIN).as_posix(): p for p in PLUGIN.rglob("*") if p.is_file()}
files |= {name: ROOT / name for name in ("LICENSE", "NOTICE")}

with zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
    for name in sorted(files):
        # Fixed timestamps, so the same source always gives the same file.
        info = zipfile.ZipInfo(name, (2026, 1, 1, 0, 0, 0))
        info.compress_type = zipfile.ZIP_DEFLATED
        info.external_attr = 0o644 << 16
        archive.writestr(info, files[name].read_bytes())

print(f"{target.relative_to(ROOT)}  {target.stat().st_size / 1e6:.1f} MB")
print(f"sha256 {hashlib.sha256(target.read_bytes()).hexdigest()}")
