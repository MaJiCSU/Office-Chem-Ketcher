# Ketcher Chemistry for ONLYOFFICE

Draw chemical structures and reactions in ONLYOFFICE documents, presentations
and spreadsheets using [Ketcher](https://github.com/epam/ketcher). Works offline.

## Install

You need ONLYOFFICE Desktop Editors. Tested with version 10.0 on Linux.

1. Download the `ketcher-chemistry-<version>.plugin` file from the
   [latest release](https://github.com/MaJiCSU/Office-Chem-Ketcher/releases/latest).
2. In ONLYOFFICE, open **Plugins > Plugin Manager** and choose
   **Install plugin manually**, then pick the file.
3. Restart ONLYOFFICE.

Use **Plugins > Ketcher Chemistry** to insert a structure, and double-click a
structure to edit it.

## Build from source

Needs Python 3.9 or later.

    tools/update-ketcher.py     # downloads the pinned Ketcher release
    tools/build.py              # writes dist/ketcher-chemistry-<version>.plugin

On Linux, `tools/install.sh` copies the working files straight into your
profile, and `tools/install.sh --uninstall` removes them. For a new release,
raise `version` in `plugin/config.json` before building.

## Update Ketcher

    tools/update-ketcher.py latest      # or a version, such as 3.21.0
    tools/install.sh

The version and checksum are pinned in `ketcher.lock.json`. Try inserting and
editing a structure before you commit a new pin.

## How it works

Each structure is an OLE object holding an SVG picture and Ketcher's KET data.
KET is what gets edited. SMILES is written to the picture's alt text.

To change a structure through its alt text, edit the SMILES, double-click the
structure and choose **Redraw from alt text**, then save. This makes a new
layout, so manual positioning and text notes are lost. Ketcher may write the
same structure back as a differently ordered SMILES.

| File | Purpose |
|---|---|
| `plugin/scripts/chem-editor.js` | Ketcher load/save, independent of the office suite |
| `plugin/scripts/onlyoffice.js` | ONLYOFFICE insert, edit and alt text |
| `plugin/ketcher/` | Downloaded Ketcher release (not in git) |

## Known limits

- Double-clicking a structure in the first few seconds after a file opens can
  show an ONLYOFFICE error, because its plugin window code is still loading.
  Close the message and reopen the file.
- Other programs, and possibly PDF exports, show the PNG copy that ONLYOFFICE
  stores beside the SVG. It is 384 dpi at the default size, less for drawings
  over 2000 px wide. Structures saved with version 0.2.0 or earlier stay at
  96 dpi until you open and save them again.
- ONLYOFFICE 10.0 ignores the saved alt text of these objects when it reopens a
  document or spreadsheet, and saving that file again then removes it. Editing a
  structure restores its alt text. Structures stay editable, and presentations
  are not affected.

## Licence

Apache License 2.0; see [LICENSE](LICENSE) and [NOTICE](NOTICE). Packaged builds
include Ketcher by EPAM Systems, also under Apache 2.0. This project is not
affiliated with EPAM Systems or ONLYOFFICE.
