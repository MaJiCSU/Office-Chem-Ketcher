/* Connects ChemEditor to ONLYOFFICE's OLE object API. */
(function (window) {
  'use strict';

  var plugin = window.Asc.plugin;
  var MM_PER_UNIT = 25.4 / 96;
  var MAX_NEW_WIDTH_MM = 160;

  var editor = new window.ChemEditor(document.getElementById('ketcher'));
  var message = document.getElementById('message');
  var messageText = document.getElementById('message-text');
  var redrawButton = document.getElementById('redraw');
  var editedAltText = '';
  var original = null;   // record being edited, null for a new structure
  var loaded = false;    // blocks saving until the existing structure is on the canvas
  var saving = false;

  function show(text, isError) {
    messageText.textContent = text || '';
    message.hidden = !text;
    message.className = isError ? 'error' : '';
  }

  function altTextFor(smiles) {
    return smiles || 'Chemical structure';
  }

  function call(method, args) {
    return new Promise(function (resolve) {
      plugin.executeMethod(method, args, resolve);
    });
  }

  function close() {
    plugin.executeCommand('close', '');
  }

  // Keeps the scale the user chose by resizing, so bond lengths stay the same
  // when atoms are added or removed.
  function scaleFor(result) {
    var info = plugin.info;
    if (original && original.natural && info.width > 0)
      return info.width / original.natural.width;
    return Math.min(MM_PER_UNIT, MAX_NEW_WIDTH_MM / result.width);
  }

  // Runs once against the selected object, which is the one being edited or
  // just added. Writes the alt text if given, then resolves with "alt:" + the
  // current text; anything else means the command did not run.
  function tryAltText(text) {
    window.Asc.scope.altText = text;
    window.Asc.scope.editorType = plugin.info.editorType;
    return new Promise(function (resolve) {
      plugin.callCommand(function () {
        // Check the editor type, not the API: every editor has GetDocument.
        var type = Asc.scope.editorType;
        var drawings;
        if (type === 'word') drawings = Api.GetDocument().GetSelectedDrawings();
        else if (type === 'slide') drawings = Api.GetSelection().GetShapes();
        else drawings = Api.GetActiveSheet().GetSelectedDrawings();
        if (!drawings || drawings.length !== 1) return false;
        if (typeof Asc.scope.altText === 'string') drawings[0].SetDescription(Asc.scope.altText);
        return 'alt:' + (drawings[0].GetDescription() || '');
      }, false, false, resolve);
    });
  }

  // ONLYOFFICE drops commands sent while it is still finishing an OLE edit
  // (the callback gets undefined), so repeat until one is confirmed.
  // Resolves with the alt text, or null if it could not be reached.
  async function altText(text) {
    for (var attempt = 0; attempt < 20; attempt++) {
      var reply = await tryAltText(text);
      if (typeof reply === 'string' && reply.indexOf('alt:') === 0) return reply.slice(4);
      await new Promise(function (resolve) { setTimeout(resolve, 100); });
    }
    console.warn('Could not access the alt text');
    return null;
  }

  // Offers a redraw if the alt text was edited since the structure was saved.
  async function checkAltText() {
    var current = ((await altText()) || '').trim();
    if (!current || current === altTextFor(original.smiles)) return;
    editedAltText = current;
    show('The alt text was changed to “' + current + '”. Saving replaces it with the SMILES of this drawing.');
    redrawButton.hidden = false;
  }

  async function save() {
    var result = await editor.save();
    if (!result) {
      show('Draw a structure first.', true);
      return;
    }
    var info = plugin.info;
    var scale = scaleFor(result);
    var width = result.width * scale;
    var height = result.height * scale;
    var editing = info.objectId !== undefined;
    var param = {
      guid: info.guid,
      data: result.data,
      imgSrc: result.image,
      width: width,
      height: height,
      widthPix: Math.round(info.mmToPx * width),
      heightPix: Math.round(info.mmToPx * height),
      objectId: info.objectId,
      resize: info.resize
    };
    await call(editing ? 'EditOleObject' : 'AddOleObject', [param]);
    await altText(altTextFor(result.smiles));
    close();
  }

  plugin.init = async function (data) {
    try {
      await editor.ready();
      if (data) original = await editor.load(data);
      show('');
      if (original) await checkAltText();
      loaded = true;
    } catch (e) {
      console.error(e);
      show(e.message || String(e), true);
    }
  };

  redrawButton.onclick = async function () {
    redrawButton.disabled = true;
    try {
      await editor.redraw(editedAltText);
      redrawButton.hidden = true;
      show('Redrawn from the alt text. Save to keep it, or Cancel to leave the document unchanged.');
    } catch (e) {
      console.error(e);
      show('Could not redraw from “' + editedAltText + '”: ' + (e.message || e) +
        '. The drawing is unchanged.', true);
    } finally {
      redrawButton.disabled = false;
    }
  };

  plugin.button = async function (id) {
    if (id !== 0) return close();
    if (!loaded || saving) return;
    saving = true;
    try {
      await save();
    } catch (e) {
      console.error(e);
      show('Could not save the structure: ' + (e.message || e), true);
    } finally {
      saving = false;
    }
  };
})(window);
