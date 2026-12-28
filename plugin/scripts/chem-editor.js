/*
 * Wrapper around an embedded Ketcher page. Knows nothing about ONLYOFFICE, so
 * it can be reused by another host (for example a PowerPoint add-in).
 *
 * A saved structure is a JSON string:
 *   { type, version, ket, smiles, natural: { width, height } }
 * KET is the source of truth (it keeps layout, arrows and text); SMILES is
 * derived from it and used only as readable alt text.
 */
(function (root) {
  'use strict';

  var TYPE = 'ketcher-structure';
  var VERSION = 1;
  var READY_TIMEOUT_MS = 60000;
  // The host makes its PNG copy at the SVG's own size, 96 dpi by default. That
  // copy is what other programs and exports may show, so ask for a larger one.
  var IMAGE_SCALE = 4;
  var MAX_IMAGE_PX = 8000;

  function parse(text) {
    var record;
    try {
      record = JSON.parse(text);
    } catch (e) {
      throw new Error('The saved structure data is damaged.');
    }
    if (!record || record.type !== TYPE || typeof record.ket !== 'string')
      throw new Error('This object was not created by the Ketcher plugin.');
    if (record.version > VERSION)
      throw new Error('This structure was saved by a newer version of the plugin.');
    return record;
  }

  // Returns the drawing's natural size and an enlarged copy of the SVG.
  function enlarge(svg) {
    var doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
    var el = doc.documentElement;
    var box = (el.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
    var width = parseFloat(el.getAttribute('width')) || box[2];
    var height = parseFloat(el.getAttribute('height')) || box[3];
    if (!(width > 0 && height > 0)) throw new Error('Ketcher returned an image with no size.');

    var scale = Math.max(1, Math.min(IMAGE_SCALE, MAX_IMAGE_PX / Math.max(width, height)));
    if (!el.hasAttribute('viewBox')) el.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
    el.setAttribute('width', Math.round(width * scale));
    el.setAttribute('height', Math.round(height * scale));
    return { svg: new XMLSerializer().serializeToString(doc), size: { width: width, height: height } };
  }

  function toDataUrl(blob) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(reader.result); };
      reader.onerror = function () { reject(reader.error); };
      reader.readAsDataURL(blob);
    });
  }

  function ChemEditor(frame) {
    this.frame = frame;
  }

  // Resolves with Ketcher's API object once the page has created it.
  ChemEditor.prototype.ready = function () {
    var frame = this.frame;
    if (!this._ready) {
      this._ready = new Promise(function (resolve, reject) {
        var started = Date.now();
        (function poll() {
          var api;
          try {
            api = frame.contentWindow.ketcher;
          } catch (e) {
            return reject(e);
          }
          if (api && api.editor) return resolve(api);
          if (Date.now() - started > READY_TIMEOUT_MS)
            return reject(new Error('Ketcher did not start. Is the ketcher folder installed?'));
          setTimeout(poll, 100);
        })();
      });
    }
    return this._ready;
  };

  ChemEditor.prototype.load = async function (text) {
    var record = parse(text);
    var api = await this.ready();
    await api.setMolecule(record.ket);
    return record;
  };

  // Replaces the drawing with a fresh layout of a SMILES string. Rejects, and
  // leaves the canvas alone, if the text is not valid SMILES. setMolecule alone
  // cannot be used for this: it ignores errors and guesses at other formats.
  ChemEditor.prototype.redraw = async function (smiles) {
    var text = smiles.trim();
    // Anything after a space is a title to the parser, so "A photo" would pass.
    // Extended SMILES (" |...|") is the one legitimate use.
    if (!text || /\s(?!\|)/.test(text.replace(/\s\|.*\|$/, '')))
      throw new Error('it contains more than a SMILES string');
    var api = await this.ready();
    var KET = 'chemical/x-indigo-ket';
    var parsed;
    try {
      parsed = await api.structService.convert(
        { struct: text, input_format: 'chemical/x-daylight-smiles', output_format: KET }, {});
    } catch (e) {
      console.warn(e);
      throw new Error('it is not valid SMILES');
    }
    var laidOut = await api.structService.layout({ struct: parsed.struct, output_format: KET }, {});
    await api.setMolecule(laidOut.struct);
  };

  // Returns { data, smiles, image, width, height }, or null for an empty canvas.
  ChemEditor.prototype.save = async function () {
    var api = await this.ready();
    var ket = await api.getKet();
    if (!(JSON.parse(ket).root.nodes || []).length) return null;

    var smiles = '';
    try {
      smiles = await api.getSmiles();
    } catch (e) {
      // Some drawings (free text, query features) have no SMILES form.
      console.warn('No SMILES for this drawing', e);
    }

    var blob = await api.generateImage(ket, { outputFormat: 'svg', backgroundColor: '255, 255, 255' });
    var picture = enlarge(await blob.text());
    var size = picture.size;
    return {
      data: JSON.stringify({ type: TYPE, version: VERSION, ket: ket, smiles: smiles, natural: size }),
      smiles: smiles,
      image: await toDataUrl(new Blob([picture.svg], { type: 'image/svg+xml' })),
      width: size.width,
      height: size.height
    };
  };

  root.ChemEditor = ChemEditor;
})(window);
