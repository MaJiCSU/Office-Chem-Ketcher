#!/usr/bin/env python3
"""Download a Ketcher release into plugin/ketcher.

  tools/update-ketcher.py            install the version pinned in ketcher.lock.json
  tools/update-ketcher.py latest     move to the newest release and update the pin
  tools/update-ketcher.py 3.21.0     move to a specific release and update the pin
"""
import hashlib
import io
import json
import re
import shutil
import sys
import tempfile
import urllib.request
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LOCK = ROOT / "ketcher.lock.json"
TARGET = ROOT / "plugin" / "ketcher"
API = "https://api.github.com/repos/epam/ketcher/releases/"
# Extra demo pages in the release; each carries its own 8 MB bundle.
UNUSED = re.compile(r"(^|/)(popup|closable|duo)\.|(^|/)iframe\.html$")


def get(url):
    request = urllib.request.Request(url, headers={"User-Agent": "ketcher-updater"})
    with urllib.request.urlopen(request, timeout=60) as response:
        return response.read()


def resolve(version):
    path = "latest" if version == "latest" else f"tags/v{version.removeprefix('v')}"
    release = json.loads(get(API + path))
    number = release["tag_name"].removeprefix("v")
    name = f"ketcher-standalone-{number}.zip"
    for asset in release["assets"]:
        if asset["name"] == name:
            digest = (asset.get("digest") or "").removeprefix("sha256:")
            return {"version": number, "url": asset["browser_download_url"], "sha256": digest}
    sys.exit(f"Release {number} has no {name}")


def main():
    if len(sys.argv) > 2 or sys.argv[1:2] in (["-h"], ["--help"]):
        sys.exit(__doc__)
    if len(sys.argv) == 2:
        pin = resolve(sys.argv[1])
    elif LOCK.exists():
        pin = json.loads(LOCK.read_text())
    else:
        sys.exit("No ketcher.lock.json; pass a version or 'latest'")

    print(f"Downloading Ketcher {pin['version']}")
    archive = get(pin["url"])
    digest = hashlib.sha256(archive).hexdigest()
    if pin["sha256"] and digest != pin["sha256"]:
        sys.exit(f"Checksum mismatch: expected {pin['sha256']}, got {digest}")
    pin["sha256"] = digest

    # Unpack beside the target, so a failure leaves the current copy alone.
    with tempfile.TemporaryDirectory(dir=TARGET.parent, prefix=".ketcher-") as tmp:
        new = Path(tmp) / "new"
        with zipfile.ZipFile(io.BytesIO(archive)) as z:
            z.extractall(new, [n for n in z.namelist() if not UNUSED.search(n)])
        if not (new / "index.html").is_file():
            sys.exit("Unexpected archive layout: no index.html")
        # The release zip omits these, and redistributing Ketcher requires them.
        for name in ("LICENSE", "NOTICE"):
            (new / name).write_bytes(
                get(f"https://raw.githubusercontent.com/epam/ketcher/v{pin['version']}/{name}"))
        if TARGET.exists():
            shutil.move(TARGET, Path(tmp) / "old")
        shutil.move(new, TARGET)
    LOCK.write_text(json.dumps(pin, indent=2) + "\n")
    print(f"Installed Ketcher {pin['version']} in {TARGET.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
