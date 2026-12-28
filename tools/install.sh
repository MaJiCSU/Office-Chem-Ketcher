#!/usr/bin/env bash
# Copy the plugin into the current user's ONLYOFFICE Desktop Editors.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
data="${XDG_DATA_HOME:-$HOME/.local/share}/onlyoffice/desktopeditors/data/sdkjs-plugins"
dest="$data/{7C0E4B52-3D1F-4E7A-9B86-5A2D61F0C8E3}"

[ -f "$root/plugin/ketcher/index.html" ] || { echo "Run tools/update-ketcher.py first" >&2; exit 1; }
if [ "${1:-}" = "--uninstall" ]; then rm -rf "$dest"; echo "Removed $dest"; exit; fi
mkdir -p "$dest"
rsync -a --delete "$root/plugin/" "$dest/"
echo "Installed in $dest"
echo "Restart ONLYOFFICE, then look in the Plugins tab."
