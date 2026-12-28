# Ketcher Chemistry for ONLYOFFICE

Draw chemical structures and reactions in ONLYOFFICE documents, presentations
and spreadsheets using [Ketcher](https://github.com/epam/ketcher). Works offline.

## Install

    tools/update-ketcher.py     # downloads the pinned Ketcher release
    tools/install.sh            # copies the plugin to your user profile

Restart ONLYOFFICE. Use **Plugins > Ketcher Chemistry** to insert a structure
and double-click a structure to edit it. `tools/install.sh --uninstall` removes it.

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
- Other programs may show the 96 dpi PNG copy that ONLYOFFICE stores beside the SVG.
