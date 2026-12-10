/*!
 * VIMO v1.0 · vimo-plugins.js · complementos. Carga solo las librerías que uses, antes de este archivo:
 *   /vimo/lib/tom-select/2.6.2/tom-select.complete.min.js (+ tom-select.css)   → select con búsqueda, múltiple y etiquetas
 *   /vimo/lib/signature_pad/5.1.4/signature_pad.umd.min.js                     → firma en pantalla
 *   /vimo/lib/sortablejs/1.15.7/Sortable.min.js                                → arrastrar y soltar
 * Fuente de verdad: docs/vimo-guia-componentes.html (Formularios, Firma en pantalla, Arrastrar y soltar).
 *
 *   <select data-vm-select>…</select> · <select data-vm-select multiple> · <input data-vm-select="tags">
 *   <select data-vm-select data-vm-select-url="/api/proveedores">  → busca en la API con ?q=texto; espera [{ value, text, sub }]
 *   VmSelect.init(el, opcionesExtra)
 *
 *   <div class="vm-signature" data-vm-signature data-vm-input="FirmaRecibe"><canvas></canvas></div>
 *   <input type="hidden" name="FirmaRecibe" id="FirmaRecibe">       ← recibe data:image/png;base64,… en cada trazo
 *   VmSignature.isEmpty('FirmaRecibe') · .validate(id) · .clear(id) · .toDataURL(id) · .stamp()
 *
 *   <ol class="vm-sortable" data-vm-sortable>…</ol>                                     lista reordenable (Alt + ↑ / ↓)
 *   <div class="vm-kanban-list" data-vm-sortable data-vm-sortable-group="ot">…</div>   kanban (la agarradera abre un menú para mover)
 *   Evento vm:sorted { id, from, to, newIndex, revert() } · VmSortable.refresh(el)
 *
 *   <label class="vm-dropzone" data-vm-max-mb="10" data-vm-upload="/api/archivos">… <input type="file" multiple accept=".pdf,.jpg,.png"></label>
 *   <ul class="vm-file-list"></ul>
 *   Se eligen o se arrastran. Cada archivo se ve en la lista con miniatura (imágenes), tamaño, estado y «Ver» (vista previa).
 *   accept y data-vm-max-mb se revisan también al arrastrar. Con data-vm-upload cada archivo se sube al momento (POST multipart,
 *   campo data-vm-upload-field o "file", con el token antiforgery del formulario) y muestra su progreso; sin él quedan «Listos para enviar».
 *   VmFiles.files(zona) · VmFiles.existing(zona, [{ name, size, url }]) archivos ya guardados · VmFiles.status(zona, archivo, estado, %)
 *   Eventos: vm:files { files } · vm:file-uploaded { file, response } · vm:file-error { file, message } · vm:file-removed { file, name, response }
 */
(function () {
  'use strict';
  var doc = document, root = doc.documentElement;
  var STR = {
    es: { remove: 'Quitar', noResults: 'Sin resultados para “{q}”', add: 'Agregar <b>{q}</b>', undo: 'Deshacer último trazo', undoTip: 'Deshacer', clear: 'Borrar firma', clearTip: 'Borrar',
          signHere: 'Firma aquí', sigArea: 'Área de firma', signed: 'Firmado el {d} a las {h}', moveTo: 'Mover a {c}', up: 'Subir', down: 'Bajar', moveIn: 'Mover {n}, en {c}', moved: '{n} movida a {c}', reordered: '{n} reordenada en {c}',
          wentUp: '{n} subió en {c}', wentDown: '{n} bajó en {c}', movePos: 'Mover {n}, posición {i} de {t}', prio: '{n} ahora es la prioridad {i}', removeFile: 'Quitar {n}', dropHere: 'Suelta los archivos aquí', ready: 'Listo para enviar', uploading: 'Subiendo… {p} %', uploaded: 'Subido',
          failed: 'No se pudo subir', retry: 'Reintentar', view: 'Ver {n}', tooBig: 'Pesa más de {m} MB', badType: 'Tipo no permitido ({a})',
          preview: 'Vista previa de {n}', noPreview: 'Este tipo de archivo no tiene vista previa.', open: 'Abrir', close: 'Cerrar' },
    en: { remove: 'Remove', noResults: 'No results for “{q}”', add: 'Add <b>{q}</b>', undo: 'Undo last stroke', undoTip: 'Undo', clear: 'Clear signature', clearTip: 'Clear',
          signHere: 'Sign here', sigArea: 'Signature area', signed: 'Signed on {d} at {h}', moveTo: 'Move to {c}', up: 'Move up', down: 'Move down', moveIn: 'Move {n}, in {c}', moved: '{n} moved to {c}', reordered: '{n} reordered in {c}',
          wentUp: '{n} moved up in {c}', wentDown: '{n} moved down in {c}', movePos: 'Move {n}, position {i} of {t}', prio: '{n} is now priority {i}', removeFile: 'Remove {n}', dropHere: 'Drop the files here', ready: 'Ready to send', uploading: 'Uploading… {p} %', uploaded: 'Uploaded',
          failed: 'Upload failed', retry: 'Retry', view: 'View {n}', tooBig: 'Larger than {m} MB', badType: 'File type not allowed ({a})',
          preview: 'Preview of {n}', noPreview: 'This file type has no preview.', open: 'Open', close: 'Close' },
    ja: { remove: '削除', noResults: '「{q}」の結果はありません', add: '<b>{q}</b> を追加', undo: '最後の線を元に戻す', undoTip: '元に戻す', clear: '署名を消去', clearTip: '消去',
          signHere: 'ここに署名', sigArea: '署名欄', signed: '{d} {h} に署名', moveTo: '{c} に移動', up: '上へ', down: '下へ', moveIn: '{n} を移動（{c}）', moved: '{n} を {c} に移動しました', reordered: '{n} を {c} 内で並べ替えました',
          wentUp: '{n} を {c} 内で上へ移動しました', wentDown: '{n} を {c} 内で下へ移動しました', movePos: '{n} を移動（{t} 件中 {i} 位）', prio: '{n} は優先順位 {i} になりました', removeFile: '{n} を削除', dropHere: 'ここにファイルをドロップ', ready: '送信できます', uploading: 'アップロード中… {p} %', uploaded: 'アップロード済み',
          failed: 'アップロードできませんでした', retry: '再試行', view: '{n} を表示', tooBig: '{m} MB を超えています', badType: '許可されていない形式 ({a})',
          preview: '{n} のプレビュー', noPreview: 'この形式はプレビューできません。', open: '開く', close: '閉じる' }
  };
  function lang() { var l = (root.getAttribute('lang') || 'es').slice(0, 2).toLowerCase(); return STR[l] ? l : 'es'; }
  function t(k, v) { var s = STR[lang()][k] || STR.es[k]; if (v) Object.keys(v).forEach(function (x) { s = s.split('{' + x + '}').join(v[x]); }); return s; }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || doc).querySelectorAll(sel)); }
  function get(x) { return typeof x === 'string' ? (doc.getElementById(x.replace(/^#/, '')) || doc.querySelector(x)) : x; }
  function make(tag, attrs, text) {
    var el = doc.createElement(tag);
    if (attrs) for (var k in attrs) { if (attrs[k] == null || attrs[k] === false) continue; if (k === 'class') el.className = attrs[k]; else el.setAttribute(k, attrs[k] === true ? '' : attrs[k]); }
    if (text != null) el.textContent = text;
    return el;
  }
  function icon(n, s, x) { return window.VmIcon ? window.VmIcon(n, s, x) : doc.createElement('span'); }
  function toast(m) { if (window.VmToast) window.VmToast.success(m); }
  function cssv(n) { return getComputedStyle(root).getPropertyValue(n).trim(); }
  function pad2(n) { return String(n).padStart(2, '0'); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* ============ Select con búsqueda (Tom Select) ============ */
  var VmSelect = {
    init: function (el, extra) {
      el = get(el); if (!el || el.tomselect || !window.TomSelect) return el && el.tomselect;
      var mode = el.getAttribute('data-vm-select'), multi = el.multiple || mode === 'tags', url = el.getAttribute('data-vm-select-url');
      var cfg = {
        create: mode === 'tags',
        plugins: multi ? { remove_button: { title: t('remove'), label: '' } } : {},
        maxOptions: 200,
        render: {
          option: function (d, e) { return '<div>' + e(d.text) + (d.sub ? '<span class="sub">' + e(d.sub) + '</span>' : '') + '</div>'; },
          no_results: function (d, e) { return '<div class="no-results">' + t('noResults', { q: e(d.input) }) + '</div>'; },
          option_create: function (d, e) { return '<div class="create">' + t('add', { q: e(d.input) }) + '</div>'; }
        }
      };
      if (url) {
        cfg.valueField = 'value'; cfg.labelField = 'text'; cfg.searchField = ['text', 'sub'];
        cfg.shouldLoad = function (q) { return q.length >= 2; };
        cfg.load = function (q, cb) {
          fetch(url + (url.indexOf('?') < 0 ? '?' : '&') + 'q=' + encodeURIComponent(q), { credentials: 'same-origin', headers: { Accept: 'application/json' } })
            .then(function (r) { return r.json(); }).then(cb, function () { cb(); });
        };
      }
      if (extra) Object.keys(extra).forEach(function (k) { cfg[k] = extra[k]; });
      var ts = new TomSelect(el, cfg);
      // El control original queda oculto: que el lector de pantalla no lo encuentre sin nombre (axe: select-name, label)
      el.setAttribute('aria-hidden', 'true'); el.tabIndex = -1;
      return ts;
    }
  };

  /* ============ Firma en pantalla (signature_pad) ============ */
  function sigInput(box) {
    var k = box.getAttribute('data-vm-input'); if (!k) return null;
    return doc.getElementById(k) || (box.closest('form') || doc).querySelector('input[name="' + k + '"]');
  }
  function findSig(x) {
    if (x && x.nodeType === 1) return x.closest('[data-vm-signature]') || x;
    return doc.querySelector('[data-vm-signature][data-vm-input="' + x + '"]') || get(x);
  }
  function sigInit(box) {
    if (!box || box.__vmSig || !window.SignaturePad) return box && box.__vmSig;
    var canvas = box.querySelector('canvas') || box.appendChild(make('canvas'));
    if (!box.querySelector('.vm-signature-line')) { var ln = make('span', { 'class': 'vm-signature-line', 'aria-hidden': 'true' }); ln.appendChild(icon('x', 14, { 'stroke-width': 2 })); box.appendChild(ln); }
    if (!box.querySelector('.vm-signature-ph')) box.appendChild(make('span', { 'class': 'vm-signature-ph', 'aria-hidden': 'true' }, t('signHere')));
    var tools = box.querySelector('.vm-signature-tools');
    if (!tools) {
      tools = make('div', { 'class': 'vm-signature-tools' });
      [['undo', 'undo-2', t('undo'), t('undoTip')], ['clear', 'eraser', t('clear'), t('clearTip')]].forEach(function (b) {
        var x = make('button', { 'class': 'vm-btn vm-btn-ghost vm-btn-icon vm-btn-sm vm-tip', type: 'button', 'aria-label': b[2], 'data-vm-tip': b[3], 'data-vm-sig': b[0] });
        x.appendChild(icon(b[1], 16)); tools.appendChild(x);
      });
      box.appendChild(tools);
    }
    if (!canvas.getAttribute('role')) canvas.setAttribute('role', 'img');
    if (!canvas.hasAttribute('aria-label') && !canvas.hasAttribute('aria-labelledby')) canvas.setAttribute('aria-label', t('sigArea'));
    var pad = new SignaturePad(canvas, { penColor: cssv('--vm-text'), minWidth: 0.8, maxWidth: 2.6, backgroundColor: 'rgba(0,0,0,0)' });
    var input = sigInput(box), field = box.closest('.vm-field');
    function err() { return field && field.querySelector('.vm-field-error'); }
    function sync() {
      box.classList.toggle('has-ink', !pad.isEmpty());
      if (input) input.value = pad.isEmpty() ? '' : pad.toDataURL('image/png');
      box.dispatchEvent(new CustomEvent('vm:signature', { bubbles: true, detail: { empty: pad.isEmpty() } }));
    }
    // El trazo usa el color del texto: se repinta al cambiar de tema
    function recolor(d) {
      var c = cssv('--vm-text'); pad.penColor = c;
      d = d || pad.toData(); d.forEach(function (s) { s.penColor = c; });
      pad.fromData(d); sync();
    }
    function resize() {
      if (!canvas.offsetWidth) return;
      var keep = pad.toData(), r = Math.max(window.devicePixelRatio || 1, 1);
      canvas.width = canvas.offsetWidth * r; canvas.height = canvas.offsetHeight * r;
      canvas.getContext('2d').scale(r, r);
      pad.clear(); recolor(keep);
    }
    pad.addEventListener('endStroke', function () { sync(); var e = err(); if (e) e.hidden = true; box.classList.remove('is-invalid'); });
    box.addEventListener('click', function (e) {
      var b = e.target.closest('[data-vm-sig]'); if (!b) return;
      if (b.getAttribute('data-vm-sig') === 'undo') { var d = pad.toData(); d.pop(); pad.fromData(d); }
      else pad.clear();
      sync();
    });
    window.addEventListener('resize', resize);
    doc.addEventListener('vm:planta', function () { setTimeout(resize, 0); });
    doc.addEventListener('vm:theme', function () { setTimeout(function () { recolor(); }, 0); });
    resize();
    box.__vmSig = { pad: pad, sync: sync, resize: resize, err: err };
    return box.__vmSig;
  }
  var VmSignature = {
    init: function (el) { return sigInit(findSig(el)); },
    isEmpty: function (x) { var s = sigInit(findSig(x)); return !s || s.pad.isEmpty(); },
    toDataURL: function (x) { var s = sigInit(findSig(x)); return s && !s.pad.isEmpty() ? s.pad.toDataURL('image/png') : null; },
    clear: function (x) { var s = sigInit(findSig(x)); if (s) { s.pad.clear(); s.sync(); } },
    // Marca el error de "Falta la firma" (el .vm-field-error del mismo campo) y lleva el foco a la firma
    validate: function (x) {
      var box = findSig(x), s = sigInit(box); if (!s) return false;
      var ok = !s.pad.isEmpty(), e = s.err();
      box.classList.toggle('is-invalid', !ok); if (e) e.hidden = ok;
      if (!ok) { var c = box.querySelector('canvas'); if (c && c.focus) c.focus(); }
      return ok;
    },
    // "Firmado el 05/11/2026 a las 10:42": para mostrar debajo de la firma al confirmar
    stamp: function (d) { d = d || new Date(); return t('signed', { d: pad2(d.getDate()) + '/' + pad2(d.getMonth() + 1) + '/' + d.getFullYear(), h: pad2(d.getHours()) + ':' + pad2(d.getMinutes()) }); }
  };

  /* ============ Arrastrar y soltar (SortableJS) ============ */
  function liveFor(el) {
    var host = el.closest('.vm-kanban') || el.parentNode;
    var l = host.__vmLive;
    if (!l || !l.isConnected) { l = doc.getElementById('dragLive') || make('div', { 'class': 'vm-sr-only', 'aria-live': 'polite' }); if (!l.isConnected) host.parentNode.insertBefore(l, host.nextSibling); host.__vmLive = l; }
    return l;
  }
  function itemName(it) {
    if (it.dataset.label) return it.dataset.label;
    if (it.classList.contains('vm-kanban-card') && it.dataset.id) return it.dataset.id;
    var b = it.querySelector('b'); return b ? b.textContent.split(' · ')[0] : (it.dataset.id || '');
  }
  function colName(list) { var c = list.closest('.vm-kanban-col'); return (c && c.dataset.col) || list.getAttribute('data-column') || ''; }
  function kanbanOf(el) { return el.closest('.vm-kanban'); }
  function refreshKanban(kb) {
    $$('.vm-kanban-col', kb).forEach(function (c) { var n = c.querySelector('header .vm-count'); if (n) n.textContent = c.querySelectorAll('.vm-kanban-card').length; });
    $$('.vm-kanban-card', kb).forEach(function (card) { var h = card.querySelector('.vm-drag-handle'); if (h) { h.setAttribute('aria-label', t('moveIn', { n: itemName(card), c: colName(card.parentNode) })); h.setAttribute('aria-haspopup', 'menu'); } });
  }
  function refreshList(list) {
    var lis = Array.prototype.filter.call(list.children, function (x) { return x.tagName === 'LI'; });
    lis.forEach(function (li, i) {
      var p = li.querySelector('.vm-sortable-pos'); if (p) p.textContent = i + 1;
      var h = li.querySelector('.vm-drag-handle');
      if (h) {
        // Agarradera que no es <button> (p. ej. un <span> de una plantilla anterior): que sea un botón para el teclado y el lector de pantalla
        if (h.tagName !== 'BUTTON' && !h.getAttribute('role')) { h.setAttribute('role', 'button'); h.tabIndex = 0; }
        h.setAttribute('aria-label', t('movePos', { n: itemName(li), i: i + 1, t: lis.length }));
      }
    });
  }
  function refresh(el) {
    el = get(el); if (!el) return;
    var kb = kanbanOf(el); if (kb) refreshKanban(kb); else if (el.matches('.vm-sortable')) refreshList(el);
  }
  function sortedEvent(it, from, to, oldIndex, newIndex) {
    var target = kanbanOf(to) || to;
    target.dispatchEvent(new CustomEvent('vm:sorted', { bubbles: true, detail: {
      id: it.dataset.id, from: colName(from) || from.id, to: colName(to) || to.id, oldIndex: oldIndex, newIndex: newIndex, item: it,
      // Si el servidor rechaza el cambio, la tarjeta regresa a donde estaba
      revert: function () { var ref = from.children[oldIndex]; from.insertBefore(it, ref && ref !== it ? ref : null); refresh(from); refresh(to); }
    } }));
  }
  function movedCard(card, how, from, oldIndex) {
    var list = card.parentNode, kb = kanbanOf(list); if (kb) refreshKanban(kb);
    var msg = t(how, { n: itemName(card), c: colName(list) });
    liveFor(list).textContent = msg; toast(msg);
    sortedEvent(card, from, list, oldIndex, Array.prototype.indexOf.call(list.children, card));
  }
  function initSortable(list) {
    if (!list || list.__vmSortable) return;
    list.__vmSortable = true;
    var isList = list.matches('.vm-sortable');
    if (window.Sortable) {
      Sortable.create(list, {
        group: list.getAttribute('data-vm-sortable-group') || undefined, handle: '.vm-drag-handle', animation: 180,
        ghostClass: 'sortable-ghost', chosenClass: 'sortable-chosen', dragClass: 'sortable-drag',
        onEnd: function (e) {
          if (e.from === e.to && e.oldIndex === e.newIndex) return;
          if (isList) { refreshList(list); var msg = t('prio', { n: itemName(e.item), i: e.newIndex + 1 }); liveFor(list).textContent = msg; toast(msg); sortedEvent(e.item, e.from, e.to, e.oldIndex, e.newIndex); }
          else movedCard(e.item, e.from !== e.to ? 'moved' : 'reordered', e.from, e.oldIndex);
        }
      });
    }
    refresh(list);
  }
  // Lista: Alt + ↑ / ↓ con el foco en la agarradera
  doc.addEventListener('keydown', function (e) {
    if (!e.altKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') || !e.target.closest) return;
    var h = e.target.closest('.vm-sortable .vm-drag-handle'); if (!h) return;
    e.preventDefault();
    var li = h.closest('li'), list = li.parentNode, old = Array.prototype.indexOf.call(list.children, li);
    if (e.key === 'ArrowUp' && li.previousElementSibling) list.insertBefore(li, li.previousElementSibling);
    else if (e.key === 'ArrowDown' && li.nextElementSibling) list.insertBefore(li.nextElementSibling, li);
    else return;
    refreshList(list);
    var i = Array.prototype.indexOf.call(list.children, li);
    liveFor(list).textContent = t('prio', { n: itemName(li), i: i + 1 });
    sortedEvent(li, list, list, old, i);
    h.focus();
  });
  // Kanban: la agarradera abre un menú para mover sin mouse
  doc.addEventListener('click', function (e) {
    var h = e.target.closest && e.target.closest('.vm-kanban-card .vm-drag-handle'); if (!h || !window.VmMenu) return;
    var c = h.closest('.vm-kanban-card'), kb = kanbanOf(c), here = colName(c.parentNode), items = [];
    $$('.vm-kanban-col', kb).forEach(function (col) {
      var n = col.dataset.col, list = col.querySelector('.vm-kanban-list');
      if (n !== here) items.push({ label: t('moveTo', { c: n }), icon: 'arrow-right', onSelect: function () { var from = c.parentNode, oi = Array.prototype.indexOf.call(from.children, c); list.appendChild(c); movedCard(c, 'moved', from, oi); h.focus(); } });
    });
    items.push({ sep: true });
    items.push({ label: t('up'), icon: 'arrow-up', disabled: !c.previousElementSibling, onSelect: function () { var oi = Array.prototype.indexOf.call(c.parentNode.children, c); c.parentNode.insertBefore(c, c.previousElementSibling); movedCard(c, 'wentUp', c.parentNode, oi); h.focus(); } });
    items.push({ label: t('down'), icon: 'arrow-down', disabled: !c.nextElementSibling, onSelect: function () { var oi = Array.prototype.indexOf.call(c.parentNode.children, c); c.parentNode.insertBefore(c.nextElementSibling, c); movedCard(c, 'wentDown', c.parentNode, oi); h.focus(); } });
    var ttl = c.querySelector('.ttl');
    window.VmMenu(h, { title: itemName(c), subtitle: ttl ? ttl.textContent : '', items: items });
  });
  var VmSortable = { init: initSortable, refresh: refresh };

  /* ============ Archivos (.vm-dropzone) ============ */
  function kb(n) { return n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }
  function isImage(name, type) { return /^image\//.test(type || '') || /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(name); }
  function isPdf(name, type) { return type === 'application/pdf' || /\.pdf$/i.test(name); }
  function fileIcon(name) { return /\.(xlsx?|csv)$/i.test(name) ? 'file-spreadsheet' : (/\.(pdf|docx?|txt)$/i.test(name) ? 'file-text' : 'paperclip'); }
  // ¿El archivo cabe en accept? (".pdf", "image/*", "application/pdf")
  function accepts(accept, f) {
    if (!accept) return true;
    var name = f.name.toLowerCase(), type = (f.type || '').toLowerCase();
    return accept.split(',').map(function (a) { return a.trim().toLowerCase(); }).filter(Boolean).some(function (a) {
      if (a.charAt(0) === '.') return name.slice(-a.length) === a;
      if (/\/\*$/.test(a)) return type.indexOf(a.slice(0, -1)) === 0;
      return type === a;
    });
  }
  // Vista previa: imágenes y PDF en una ventana; lo demás se abre o descarga
  var previewDlg = null;
  function preview(name, url, type) {
    if (!isImage(name, type) && !isPdf(name, type)) { window.open(url, '_blank', 'noopener'); return; }
    if (!previewDlg) {
      previewDlg = make('dialog', { 'class': 'vm-modal vm-modal-lg vm-file-preview' });
      var head = make('div', { 'class': 'vm-modal-head' }), h = make('h3');
      var openA = make('a', { 'class': 'vm-btn vm-btn-ghost vm-btn-sm', target: '_blank', rel: 'noopener' }); openA.append(icon('external-link', 16), doc.createTextNode(t('open')));
      var x = make('button', { type: 'button', 'class': 'vm-btn vm-btn-ghost vm-btn-icon', 'aria-label': t('close') }); x.appendChild(icon('x', 18));
      x.addEventListener('click', function () { previewDlg.close(); });
      previewDlg.addEventListener('click', function (e) { if (e.target === previewDlg) previewDlg.close(); });
      head.append(h, openA, x);
      previewDlg.append(head, make('div', { 'class': 'vm-modal-body' }));
      previewDlg.__h = h; previewDlg.__open = openA;
      doc.body.appendChild(previewDlg);
    }
    previewDlg.__h.textContent = name; previewDlg.__open.href = url;
    previewDlg.setAttribute('aria-label', t('preview', { n: name }));
    var body = previewDlg.querySelector('.vm-modal-body');
    body.replaceChildren(isImage(name, type) ? make('img', { src: url, alt: t('preview', { n: name }) }) : make('iframe', { src: url, title: t('preview', { n: name }) }));
    previewDlg.showModal();
  }
  // Mientras se arrastra un archivo por la página, no dejar que el navegador lo abra si cae fuera de una zona (se perdería el formulario)
  var guarded = false;
  function guardPage() {
    if (guarded) return; guarded = true;
    function files(e) { return e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') > -1; }
    ['dragover', 'drop'].forEach(function (ev) {
      window.addEventListener(ev, function (e) {
        if (!files(e) || (e.target.closest && e.target.closest('.vm-dropzone'))) return;
        e.preventDefault(); if (e.dataTransfer) e.dataTransfer.dropEffect = 'none';
      });
    });
  }
  function initFiles(zone) {
    if (!zone || zone.__vmFiles) return zone && zone.__vmFiles;
    var input = zone.querySelector('input[type="file"]'); if (!input) return null;
    var list = zone.nextElementSibling && zone.nextElementSibling.classList.contains('vm-file-list') ? zone.nextElementSibling : null;
    if (!list) { list = make('ul', { 'class': 'vm-file-list' }); zone.parentNode.insertBefore(list, zone.nextSibling); }
    list.setAttribute('aria-live', 'polite');
    var over = make('span', { 'class': 'vm-dropzone-over', 'aria-hidden': 'true' }); over.append(icon('upload', 22), doc.createTextNode(t('dropHere'))); zone.appendChild(over);
    guardPage();
    var store = typeof DataTransfer === 'function' ? new DataTransfer() : null, items = [];
    var maxMb = parseFloat(zone.getAttribute('data-vm-max-mb')) || 0, uploadUrl = zone.getAttribute('data-vm-upload'), field = zone.getAttribute('data-vm-upload-field') || 'file';
    function fire(name, detail) { zone.dispatchEvent(new CustomEvent(name, { bubbles: true, detail: detail })); }
    function realFiles() { return items.filter(function (it) { return it.file && it.state !== 'invalid'; }).map(function (it) { return it.file; }); }
    function sync() {
      if (store) { store.items.clear(); realFiles().forEach(function (f) { store.items.add(f); }); try { input.files = store.files; } catch (e) { } }
      fire('vm:files', { files: realFiles() });
    }
    // Una fila de la lista: miniatura o ícono, nombre, tamaño · estado, Ver y Quitar
    function render(it) {
      var li = it.li || (it.li = make('li', { 'class': 'vm-file' }));
      li.className = 'vm-file is-' + it.state;
      var name = it.name, thumb = make('span', { 'class': 'vm-file-thumb', 'aria-hidden': 'true' });
      if (it.state !== 'invalid' && isImage(name, it.type) && it.url) thumb.appendChild(make('img', { src: it.url, alt: '' }));
      else thumb.appendChild(icon(it.state === 'invalid' ? 'circle-alert' : fileIcon(name), 18));
      var info = make('span', { 'class': 'vm-file-info' }), meta = make('span', { 'class': 'vm-file-meta' });
      info.appendChild(make('span', { 'class': 'vm-file-name', title: name }, name));
      if (it.size != null) meta.appendChild(make('span', null, kb(it.size)));
      var st = make('span', { 'class': 'vm-file-state' });
      if (it.state === 'done') { st.append(icon('circle-check', 14), doc.createTextNode(t('uploaded'))); }
      else if (it.state === 'uploading') st.textContent = t('uploading', { p: it.pct || 0 });
      else if (it.state === 'error') { st.append(icon('circle-alert', 14), doc.createTextNode(it.message || t('failed'))); }
      else if (it.state === 'invalid') st.textContent = it.message;
      else st.textContent = t('ready');
      if (meta.childNodes.length) meta.appendChild(make('span', { 'aria-hidden': 'true' }, '·'));
      meta.appendChild(st); info.appendChild(meta);
      if (it.state === 'uploading') { var pb = make('span', { 'class': 'vm-progress is-thin', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(it.pct || 0), 'aria-label': name }); var bar = make('span'); bar.style.width = (it.pct || 0) + '%'; pb.appendChild(bar); info.appendChild(pb); }
      var acts = make('span', { 'class': 'vm-file-acts' });
      if (it.state === 'error' && it.file && uploadUrl) {
        var rt = make('button', { type: 'button', 'class': 'vm-btn vm-btn-ghost vm-btn-sm' }); rt.append(icon('rotate-cw', 14), doc.createTextNode(t('retry')));
        rt.addEventListener('click', function () { upload(it); }); acts.appendChild(rt);
      }
      if (it.state !== 'invalid' && it.url) {
        var vw = make('button', { type: 'button', 'class': 'vm-input-btn', 'aria-label': t('view', { n: name }), title: t('view', { n: name }) }); vw.appendChild(icon('eye', 16));
        vw.addEventListener('click', function () { preview(name, it.url, it.type); }); acts.appendChild(vw);
      }
      var rm = make('button', { type: 'button', 'class': 'vm-input-btn', 'aria-label': t('removeFile', { n: name }), title: t('removeFile', { n: name }) }); rm.appendChild(icon('x', 14));
      rm.addEventListener('click', function () {
        var next = li.nextElementSibling || li.previousElementSibling;
        if (it.xhr) try { it.xhr.abort(); } catch (e) { }
        if (it.own && it.url) URL.revokeObjectURL(it.url);
        items = items.filter(function (x) { return x !== it; }); li.remove();
        if (it.state !== 'invalid') { sync(); fire('vm:file-removed', { file: it.file || null, name: name, response: it.response }); }
        var b = next && next.querySelector('.vm-input-btn:last-child'); (b || input).focus();
      });
      acts.appendChild(rm);
      li.replaceChildren(thumb, info, acts);
      if (!li.parentNode) list.appendChild(li);
    }
    // Subir con XMLHttpRequest para tener el progreso; manda el token antiforgery del formulario si lo hay
    function upload(it) {
      if (!uploadUrl || !it.file) return;
      var x = it.xhr = new XMLHttpRequest(), fd = new FormData(), form = zone.closest('form');
      fd.append(field, it.file, it.file.name);
      var tok = (form || doc).querySelector('input[name="__RequestVerificationToken"]');
      x.open('POST', uploadUrl);
      if (tok) x.setRequestHeader('RequestVerificationToken', tok.value);
      it.state = 'uploading'; it.pct = 0; render(it);
      x.upload.addEventListener('progress', function (e) { if (e.lengthComputable) { it.pct = Math.round(e.loaded / e.total * 100); render(it); } });
      x.addEventListener('load', function () {
        it.xhr = null;
        if (x.status >= 200 && x.status < 300) {
          try { it.response = JSON.parse(x.responseText); } catch (e) { it.response = x.responseText; }
          it.state = 'done'; if (it.response && it.response.url && !isImage(it.name, it.type)) it.url = it.response.url;
          render(it); fire('vm:file-uploaded', { file: it.file, response: it.response });
        } else fail(it, x.status);
      });
      x.addEventListener('error', function () { it.xhr = null; fail(it, 0); });
      x.send(fd);
    }
    function fail(it, status) { it.state = 'error'; it.message = t('failed') + (status ? ' (' + status + ')' : ''); render(it); fire('vm:file-error', { file: it.file, message: it.message }); }
    function add(list0) {
      if (input.disabled) return;
      Array.prototype.forEach.call(list0, function (f) {
        if (!input.multiple) { items.forEach(function (x) { if (x.own && x.url) URL.revokeObjectURL(x.url); }); items = []; list.replaceChildren(); }
        var it = { file: f, name: f.name, size: f.size, type: f.type, state: 'ready' };
        if (!accepts(input.getAttribute('accept'), f)) { it.state = 'invalid'; it.message = t('badType', { a: input.getAttribute('accept').split(',').map(function (x) { x = x.trim(); return x.charAt(0) === '.' ? x.slice(1).toUpperCase() : x; }).join(', ') }); }
        else if (maxMb && f.size > maxMb * 1048576) { it.state = 'invalid'; it.message = t('tooBig', { m: maxMb }); }
        else { it.url = URL.createObjectURL(f); it.own = true; }
        items.push(it); render(it);
        if (it.state === 'ready' && uploadUrl) upload(it);
      });
      sync();
    }
    var skip = false;
    input.addEventListener('change', function () { if (skip) return; var picked = Array.prototype.slice.call(input.files); skip = true; add(picked); skip = false; });
    // Resaltar mientras se arrastra encima (el contador evita el parpadeo al pasar sobre el texto de adentro)
    var depth = 0;
    zone.addEventListener('dragenter', function (e) { e.preventDefault(); depth++; zone.classList.add('is-over'); });
    zone.addEventListener('dragover', function (e) { e.preventDefault(); if (e.dataTransfer) e.dataTransfer.dropEffect = input.disabled ? 'none' : 'copy'; });
    zone.addEventListener('dragleave', function () { depth = Math.max(0, depth - 1); if (!depth) zone.classList.remove('is-over'); });
    zone.addEventListener('drop', function (e) { e.preventDefault(); depth = 0; zone.classList.remove('is-over'); if (e.dataTransfer) add(e.dataTransfer.files); });
    zone.__vmFiles = {
      files: realFiles, add: add,
      // Archivos que ya están guardados (al editar un registro): se ven como «Subido» y se pueden abrir
      existing: function (arr) { (arr || []).forEach(function (x) { var it = { name: x.name, size: x.size, type: x.type, url: x.url, state: 'done', response: x }; items.push(it); render(it); }); },
      status: function (f, state, pct, message) { var it = items.filter(function (x) { return x.file === f; })[0]; if (!it) return; it.state = state; it.pct = pct; if (message) it.message = message; render(it); }
    };
    return zone.__vmFiles;
  }
  var VmFiles = {
    init: initFiles,
    files: function (z) { var s = initFiles(get(z)); return s ? s.files() : []; },
    existing: function (z, arr) { var s = initFiles(get(z)); if (s) s.existing(arr); },
    status: function (z, f, state, pct, message) { var s = initFiles(get(z)); if (s) s.status(f, state, pct, message); }
  };

  /* ============ Inicio ============ */
  function init(ctx) {
    ctx = get(ctx) || doc;
    $$('[data-vm-select]', ctx).forEach(function (el) { VmSelect.init(el); });
    $$('[data-vm-signature]', ctx).forEach(sigInit);
    $$('[data-vm-sortable]', ctx).forEach(initSortable);
    $$('.vm-dropzone', ctx).forEach(initFiles);
  }
  function boot() {
    init(doc);
    if (window.MutationObserver) {
      var pending = [], raf = 0, SEL = '[data-vm-select], [data-vm-signature], [data-vm-sortable], .vm-dropzone';
      new MutationObserver(function (ms) {
        ms.forEach(function (m) { m.addedNodes.forEach(function (n) { if (n.nodeType === 1 && ((n.matches && n.matches(SEL)) || n.querySelector(SEL))) pending.push(n); }); });
        if (pending.length && !raf) raf = requestAnimationFrame(function () { raf = 0; var l = pending; pending = []; l.forEach(function (n) { if (n.isConnected) { if (n.matches(SEL)) init(n.parentNode); else init(n); } }); });
      }).observe(doc.body, { childList: true, subtree: true });
    }
  }
  window.VmSelect = VmSelect;
  window.VmSignature = VmSignature;
  window.VmSortable = VmSortable;
  window.VmFiles = VmFiles;
  window.VmPlugins = { init: init };
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot); else boot();
})();
