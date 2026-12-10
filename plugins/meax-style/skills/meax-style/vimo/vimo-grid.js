/*!
 * VIMO v1.0 · vimo-grid.js · tabla de consulta, pensada para usarse como Excel. Motor: Tabulator 6.7.1 (MIT); reemplaza a ApexGrid (licencia de pago).
 * Fuente de verdad: docs/vimo-guia-componentes.html, sección Datos. Necesita vimo-ui.js (VmIcon, VmMenu, VmConfirm).
 *
 *   <link rel="stylesheet" href="/vimo/lib/tabulator/6.7.1/tabulator.min.css">   (antes de vimo-template.css)
 *   <script src="/vimo/lib/tabulator/6.7.1/tabulator.min.js"></script>
 *   <script src="/vimo/vimo-grid.js"></script>
 *
 *   <div id="gridOrdenes" aria-label="Órdenes de venta"></div>
 *   const grid = VmGrid.create('#gridOrdenes', {
 *     columns: [
 *       { key:'folio', headerText:'Folio', pinned:'start', width:'140px', sort:true, filter:true },   // width = ancho preferido (ver abajo)
 *       { key:'estado', headerText:'Estado', type:'status' },                 // insignia; statusMap: { 'Pagada':'success', … }
 *       { key:'total', headerText:'Total (MXN)', type:'currency' },            // MXN; type:'number' para cantidades
 *       { key:'id', headerText:'Acciones', pinned:'end', actions:[
 *           { icon:'eye', label:'Ver', action:'view' },
 *           { icon:'trash-2', label:'Eliminar', action:'delete', variant:'danger', confirm:'¿Eliminar la orden {folio}?' },   // color: ver azul, editar ámbar,
 *                                                                       // aprobar verde, eliminar rojo; variant: primary | success | warning | danger | neutral
 *           { icon:'ellipsis-vertical', label:'Más acciones de', menu:[{ label:'Duplicar', icon:'copy', action:'duplicate' }] } ] }
 *     ],
 *     data: filas, pageSize: 10, pageSizes: [10, 25, 50], selection: true, search: true, export: true, fileName: 'ordenes',
 *     labelKey: 'folio',         // lo que se agrega al nombre de cada acción: "Eliminar OV-2026-0151"
 *     cells: true,               // celdas como en Excel (por omisión): arrastrar para seleccionar, flechas, Ctrl+C y barra de suma
 *     sheetName: 'Datos',        // nombre de la hoja al exportar a Excel
 *     viewKey: 'ordenes'         // recuerda la vista de cada persona (columnas, anchos, orden, filas por página); sin él usa el id
 *                                // del div si se escribió a mano. remember:false lo apaga · columnsMenu:false quita el botón Columnas
 *   });
 *   grid.el.addEventListener('vm:grid-action', e => { e.detail = { action, id, row } });
 *   grid.data = nuevasFilas (o VmGrid.setData(el, filas)) · grid.selected() · grid.exportXlsx() · grid.exportCsv() · grid.setExternalFilter(fn)
 *   Desde Blazor (por elemento): VmGrid.setData(el, filas) · VmGrid.selected(el) · VmGrid.exportXlsx(el, nombre) · VmGrid.exportCsv(el, nombre) · VmGrid.destroy(el)
 *   VmGrid.chips(grid, { … })   filtros como chips arriba de la tabla (ver abajo)
 *   cellTemplate: ({ value, row }) => VmGrid.badge(value) | VmGrid.money(value) | Node | texto
 *
 * Anchos: width es el ancho preferido; las columnas se reparten el espacio y, si falta, se encogen hasta el 70 % (importes,
 * números y estados nunca menos de 120 px; la columna fija con pinned:'start' no se encoge). La de acciones mide lo justo.
 * Menos de 640 px de ancho: solo queda fija la columna con pinned:'start' y las acciones de la fila se juntan en un menú ⋮.
 * Encabezado: el título ordena (asc → desc → sin orden); el embudo del filtro siempre se ve (gris; azul si el filtro está activo).
 * Filtro: lista de valores con casillas, como el de Excel (con buscador, «Seleccionar todo» y orden); «Filtro por condición» da contiene,
 * mayor que, etc. Exportar: Excel (.xlsx, lo arma esta librería sin dependencias: importes como número, encabezado fijo y autofiltro) o CSV.
 * Celdas (cells): seleccionar un rango, copiar con Ctrl+C (valores reales, se pegan en Excel) y barra con Suma, Promedio y Recuento.
 * Apágalas con cells:false en tablas que se vuelven a dibujar solas o donde un clic en la fila hace otra cosa.
 *
 * Las opciones son JSON puro salvo cellTemplate: Blazor las pasa con JS.InvokeVoidAsync("VmGrid.create", el, opciones, dotNetRef)
 * (Void: la tabla que devuelve no se puede convertir a JSON);
 * con dotNetRef, cada acción llama a [JSInvokable] OnGridAction(string action, JsonElement row).
 */
(function () {
  'use strict';
  var doc = document, root = doc.documentElement;
  var LOCALE = { es: 'es-MX', en: 'en-US', ja: 'ja-JP' };
  var STR = {
    es: { search: 'Buscar…', searchLabel: 'Buscar en la tabla', export: 'Exportar', csv: 'CSV', excel: 'Excel (.xlsx)', rows: 'Filas por página', info: '{a}–{b} de {n}', none: '0 de 0',
          first: 'Primera página', prev: 'Página anterior', next: 'Página siguiente', last: 'Última página', page: '{p} / {t}',
          sortNone: 'Ordenar por {c}', sortAsc: 'Orden ascendente por {c}. Activar para orden descendente.', sortDesc: 'Orden descendente por {c}. Activar para quitar el orden.',
          filter: 'Filtrar {c}', menu: 'Menú de la columna {c}', asc: 'Ordenar ascendente', desc: 'Ordenar descendente', clearSort: 'Quitar orden',
          value: 'Valor del filtro', valuePh: 'Escribe el valor', operator: 'Condición', reset: 'Restablecer', close: 'Cerrar',
          contains: 'Contiene', notContains: 'No contiene', starts: 'Empieza con', ends: 'Termina con', equals: 'Es igual a', notEquals: 'No es igual a', empty: 'Está vacío', notEmpty: 'No está vacío',
          eq: 'Igual a', ne: 'Distinto de', gt: 'Mayor que', ge: 'Mayor o igual que', lt: 'Menor que', le: 'Menor o igual que',
          selectAll: 'Seleccionar todas las filas', selectRow: 'Seleccionar {r}', noData: 'Aún no hay registros', noDataText: 'Cuando los haya, aparecerán aquí.',
          noResults: 'Sin resultados', noResultsFor: 'Sin resultados para “{q}”', noResultsText: 'Revisa la ortografía o quita algún filtro.', clearFilters: 'Quitar filtros',
          addFilter: 'Agregar filtro', clearAll: 'Limpiar filtros', removeChip: 'Quitar filtro {f}: {v}', showing: 'Mostrando {a} de {b} {noun}',
          columns: 'Columnas', showColumns: 'Columnas visibles', colLocked: 'Esta columna siempre se ve', resetView: 'Restablecer vista',
          colsHint: 'Arrastra un encabezado para moverlo. Doble clic en su borde derecho ajusta el ancho. Shift + clic en otro título ordena por varias columnas.',
          sortLevel: '{c}, orden {n}', selectAllValues: '(Seleccionar todo)', searchValues: 'Buscar valor', blanks: '(Vacías)', advanced: 'Filtro por condición', byValues: 'Filtrar por valores',
          clear: 'Limpiar', sortAZ: 'Ordenar de A a Z', sortZA: 'Ordenar de Z a A', sortLow: 'De menor a mayor', sortHigh: 'De mayor a menor',
          moreValues: 'Y {n} valores más: usa el buscador', sum: 'Suma', avg: 'Promedio', count: 'Recuento', copied: '{n} celdas copiadas: pégalas en Excel' },
    en: { search: 'Search…', searchLabel: 'Search the table', export: 'Export', csv: 'CSV', excel: 'Excel (.xlsx)', rows: 'Rows per page', info: '{a}–{b} of {n}', none: '0 of 0',
          first: 'First page', prev: 'Previous page', next: 'Next page', last: 'Last page', page: '{p} / {t}',
          sortNone: 'Sort by {c}', sortAsc: 'Sorted ascending by {c}. Activate for descending.', sortDesc: 'Sorted descending by {c}. Activate to clear.',
          filter: 'Filter {c}', menu: '{c} column menu', asc: 'Sort ascending', desc: 'Sort descending', clearSort: 'Clear sort',
          value: 'Filter value', valuePh: 'Type the value', operator: 'Condition', reset: 'Reset', close: 'Close',
          contains: 'Contains', notContains: 'Does not contain', starts: 'Starts with', ends: 'Ends with', equals: 'Equals', notEquals: 'Does not equal', empty: 'Is empty', notEmpty: 'Is not empty',
          eq: 'Equal to', ne: 'Not equal to', gt: 'Greater than', ge: 'Greater than or equal to', lt: 'Less than', le: 'Less than or equal to',
          selectAll: 'Select all rows', selectRow: 'Select {r}', noData: 'No records yet', noDataText: 'They will appear here.',
          noResults: 'No results', noResultsFor: 'No results for “{q}”', noResultsText: 'Check the spelling or remove a filter.', clearFilters: 'Clear filters',
          addFilter: 'Add filter', clearAll: 'Clear filters', removeChip: 'Remove filter {f}: {v}', showing: 'Showing {a} of {b} {noun}',
          columns: 'Columns', showColumns: 'Visible columns', colLocked: 'This column is always shown', resetView: 'Reset view',
          colsHint: 'Drag a header to move it. Double-click its right edge to fit the width. Shift + click another title to sort by several columns.',
          sortLevel: '{c}, sort {n}', selectAllValues: '(Select all)', searchValues: 'Search values', blanks: '(Blanks)', advanced: 'Condition filter', byValues: 'Filter by values',
          clear: 'Clear', sortAZ: 'Sort A to Z', sortZA: 'Sort Z to A', sortLow: 'Smallest to largest', sortHigh: 'Largest to smallest',
          moreValues: 'And {n} more values: use search', sum: 'Sum', avg: 'Average', count: 'Count', copied: '{n} cells copied: paste them in Excel' },
    ja: { search: '検索…', searchLabel: '表を検索', export: 'エクスポート', csv: 'CSV', excel: 'Excel (.xlsx)', rows: '1ページの行数', info: '{n}件中 {a}–{b}', none: '0件',
          first: '最初のページ', prev: '前のページ', next: '次のページ', last: '最後のページ', page: '{p} / {t}',
          sortNone: '{c}で並べ替え', sortAsc: '{c}の昇順。押すと降順。', sortDesc: '{c}の降順。押すと並べ替えを解除。',
          filter: '{c}を絞り込む', menu: '{c}列のメニュー', asc: '昇順で並べ替え', desc: '降順で並べ替え', clearSort: '並べ替えを解除',
          value: '絞り込みの値', valuePh: '値を入力', operator: '条件', reset: 'リセット', close: '閉じる',
          contains: '含む', notContains: '含まない', starts: 'で始まる', ends: 'で終わる', equals: '等しい', notEquals: '等しくない', empty: '空', notEmpty: '空ではない',
          eq: '等しい', ne: '等しくない', gt: 'より大きい', ge: '以上', lt: 'より小さい', le: '以下',
          selectAll: 'すべての行を選択', selectRow: '{r}を選択', noData: 'まだレコードはありません', noDataText: '登録されるとここに表示されます。',
          noResults: '結果がありません', noResultsFor: '「{q}」の結果はありません', noResultsText: 'つづりを確認するか、絞り込みを外してください。', clearFilters: '絞り込みを解除',
          addFilter: '絞り込みを追加', clearAll: '絞り込みをクリア', removeChip: '絞り込み {f}: {v} を外す', showing: '{b}{noun}中 {a}件を表示',
          columns: '列', showColumns: '表示する列', colLocked: 'この列は常に表示されます', resetView: '表示をリセット',
          colsHint: '見出しをドラッグして移動。右端をダブルクリックで幅を自動調整。Shift + クリックで複数の列で並べ替え。',
          sortLevel: '{c}、並べ替え {n}', selectAllValues: '(すべて選択)', searchValues: '値を検索', blanks: '(空白)', advanced: '条件でフィルター', byValues: '値でフィルター',
          clear: 'クリア', sortAZ: 'A→Zで並べ替え', sortZA: 'Z→Aで並べ替え', sortLow: '小さい順', sortHigh: '大きい順',
          moreValues: 'ほか {n} 件: 検索を使ってください', sum: '合計', avg: '平均', count: 'データの個数', copied: '{n} 個のセルをコピーしました: Excel に貼り付けできます' }
  };
  // Estados de la guía → color de la insignia
  var STATUS = { 'Borrador': 'neutral', 'Por aprobar': 'warning', 'Aprobada': 'info', 'Facturada': 'info', 'Pagada': 'success', 'Cancelada': 'danger',
                 'Activo': 'success', 'Pendiente': 'warning', 'Inactivo': 'neutral', 'Rechazada': 'danger', 'Cerrada': 'success', 'Abierta': 'info' };

  function lang() { var l = (root.getAttribute('lang') || 'es').slice(0, 2).toLowerCase(); return STR[l] ? l : 'es'; }
  function t(k, v) { var s = STR[lang()][k] || STR.es[k]; if (v) Object.keys(v).forEach(function (x) { s = s.split('{' + x + '}').join(v[x]); }); return s; }
  function get(x) { return typeof x === 'string' ? (doc.getElementById(x.replace(/^#/, '')) || doc.querySelector(x)) : x; }
  function make(tag, attrs, text) {
    var el = doc.createElement(tag);
    if (attrs) for (var k in attrs) { if (attrs[k] == null || attrs[k] === false) continue; if (k === 'class') el.className = attrs[k]; else el.setAttribute(k, attrs[k] === true ? '' : attrs[k]); }
    if (text != null) el.textContent = text;
    return el;
  }
  function icon(n, s, x) { return window.VmIcon ? window.VmIcon(n, s, x) : doc.createElement('span'); }
  function fill(tpl, row) { return String(tpl).replace(/\{(\w+)\}/g, function (m, k) { return row[k] == null ? '' : row[k]; }); }
  var BLANK = '\u0000vacio';
  function vkey(v) { return v == null || v === '' ? BLANK : String(v); }
  function fold(s) { return String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }

  /* ============ Ayudas para celdas ============ */
  function badge(value, map) {
    var v = (map && map[value]) || STATUS[value] || 'neutral';
    if (v === 'active') v = 'success'; if (v === 'trial') v = 'warning'; if (v === 'churn') v = 'danger';
    return make('span', { 'class': 'vm-badge is-' + v }, value);
  }
  function money(value, currency) {
    var f = new Intl.NumberFormat(LOCALE[lang()], { style: 'currency', currency: currency || 'MXN' });
    return make('span', { 'class': 'vm-dg-money' }, value == null || value === '' ? '' : f.format(value));
  }
  // Color de cada acción según lo que hace (variant lo cambia: primary, success, warning, danger o neutral)
  var ACT_COLOR = { view: 'primary', ver: 'primary', open: 'primary', detail: 'primary', detalle: 'primary',
                    edit: 'warning', editar: 'warning', approve: 'success', aprobar: 'success', delete: 'danger', eliminar: 'danger', remove: 'danger', borrar: 'danger' };
  function actionButtons(row, actions, inst) {
    var wrap = make('span', { 'class': 'vm-dg-row-acts' }), label = inst ? (row[inst.labelKey] != null ? row[inst.labelKey] : '') : (row.label || '');
    actions.forEach(function (a) {
      var name = (a.label + ' ' + label).trim();
      // title y no .vm-tip: la celda recorta lo que sobresale (igual que en la guía)
      var v = a.menu ? '' : (a.variant || ACT_COLOR[a.action] || '');
      var b = make(a.href ? 'a' : 'button', { 'class': 'vm-dg-row-act' + (v ? ' is-' + v : ''), 'aria-label': name, title: name });
      if (a.href) b.href = encodeURI(fill(a.href, row)); else b.type = 'button';
      b.appendChild(icon(a.icon || 'circle', 18));
      if (a.menu) b.setAttribute('aria-haspopup', 'menu');
      if (!a.href) b.addEventListener('click', function (e) {
        e.stopPropagation();
        if (!inst) { b.dispatchEvent(new CustomEvent('vm:grid-action', { bubbles: true, detail: { action: a.action, id: row.id, row: row } })); return; }
        if (a.menu && window.VmMenu) {
          b.__vmReturn = inst.el;
          window.VmMenu(b, { title: String(label), subtitle: a.menuSubtitle ? fill(a.menuSubtitle, row) : '', items: a.menu.map(function (m) {
            return m.group || m.sep ? m : { label: m.label, icon: m.icon, danger: m.variant === 'danger', disabled: m.disabled, reason: m.reason, onSelect: function () { inst.act(m, row); } };
          }) });
          return;
        }
        inst.act(a, row);
      });
      wrap.appendChild(b);
    });
    return wrap;
  }

  /* ============ Exportar a Excel (.xlsx) sin librerías ============ */
  // Arma el libro (Office Open XML) y lo empaca en un .zip sin compresión. Encabezado en negritas, fijo y con autofiltro;
  // importes con formato de moneda, números con separador de miles y anchos según el contenido.
  var CRC_T = null;
  function crc32(b) {
    if (!CRC_T) { CRC_T = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; CRC_T[n] = c >>> 0; } }
    var crc = -1; for (var i = 0; i < b.length; i++) crc = (crc >>> 8) ^ CRC_T[(crc ^ b[i]) & 0xFF];
    return (crc ^ -1) >>> 0;
  }
  function zipBlob(files, type) {
    var enc = new TextEncoder(), parts = [], central = [], off = 0, d = new Date();
    var time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    files.forEach(function (f) {
      var name = enc.encode(f.name), data = enc.encode(f.text), crc = crc32(data);
      var h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
      h.setUint16(10, time, true); h.setUint16(12, date, true); h.setUint32(14, crc, true);
      h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
      parts.push(new Uint8Array(h.buffer), name, data);
      var c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true);
      c.setUint16(12, time, true); c.setUint16(14, date, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true);
      c.setUint16(28, name.length, true); c.setUint32(42, off, true);
      central.push(new Uint8Array(c.buffer), name);
      off += 30 + name.length + data.length;
    });
    var size = central.reduce(function (t, p) { return t + p.length; }, 0), e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, size, true); e.setUint32(16, off, true);
    return new Blob(parts.concat(central, [new Uint8Array(e.buffer)]), { type: type });
  }
  function xmlEsc(v) { return String(v).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, ''); }
  function colName(i) { var r = ''; i++; while (i) { var m = (i - 1) % 26; r = String.fromCharCode(65 + m) + r; i = (i - m - 1) / 26; } return r; }
  // cols: [{ title, type: 'text' | 'number' | 'currency', int }] · rows: [[valor, …]]
  function xlsxBlob(cols, rows, sheet) {
    sheet = String(sheet || 'Datos').replace(/[\\\/?*\[\]:]/g, ' ').slice(0, 31) || 'Datos';
    var NS = 'http://schemas.openxmlformats.org/', HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
    var last = colName(Math.max(0, cols.length - 1)) + (rows.length + 1);
    var width = cols.map(function (c) { return Math.min(60, Math.max(9, String(c.title).length + 3)); });
    var out = ['<row r="1">' + cols.map(function (c, i) { return '<c r="' + colName(i) + '1" t="inlineStr" s="1"><is><t>' + xmlEsc(c.title) + '</t></is></c>'; }).join('') + '</row>'];
    rows.forEach(function (r, ri) {
      var n = ri + 2, cells = '';
      r.forEach(function (v, i) {
        if (v == null || v === '') return;
        var ref = colName(i) + n, c = cols[i];
        if ((c.type === 'number' || c.type === 'currency') && typeof v === 'number' && isFinite(v)) {
          cells += '<c r="' + ref + '" s="' + (c.type === 'currency' ? 2 : (c.int ? 3 : 4)) + '"><v>' + v + '</v></c>';
          width[i] = Math.max(width[i], Math.min(60, String(Math.round(Math.abs(v))).length + (c.type === 'currency' ? 8 : 5)));
        } else {
          var txt = String(v);
          cells += '<c r="' + ref + '" t="inlineStr"><is><t xml:space="preserve">' + xmlEsc(txt) + '</t></is></c>';
          width[i] = Math.max(width[i], Math.min(60, txt.length + 2));
        }
      });
      out.push('<row r="' + n + '">' + cells + '</row>');
    });
    var ws = HEAD + '<worksheet xmlns="' + NS + 'spreadsheetml/2006/main">' +
      '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' +
      '<cols>' + width.map(function (w, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>'; }).join('') + '</cols>' +
      '<sheetData>' + out.join('') + '</sheetData><autoFilter ref="A1:' + last + '"/></worksheet>';
    var styles = HEAD + '<styleSheet xmlns="' + NS + 'spreadsheetml/2006/main">' +
      '<numFmts count="1"><numFmt numFmtId="164" formatCode="&quot;$&quot;#,##0.00"/></numFmts>' +
      '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>' +
      '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
      '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
      '<cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
      '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
      '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
      '<xf numFmtId="3" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
      '<xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs>' +
      '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
    var wb = HEAD + '<workbook xmlns="' + NS + 'spreadsheetml/2006/main" xmlns:r="' + NS + 'officeDocument/2006/relationships">' +
      '<sheets><sheet name="' + xmlEsc(sheet) + '" sheetId="1" r:id="rId1"/></sheets>' +
      '<definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">\'' + xmlEsc(sheet.replace(/'/g, "''")) + '\'!$A$1:$' + last.replace(/(\d+)$/, '$$$1') + '</definedName></definedNames></workbook>';
    return zipBlob([
      { name: '[Content_Types].xml', text: HEAD + '<Types xmlns="' + NS + 'package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
        '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
        '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>' },
      { name: '_rels/.rels', text: HEAD + '<Relationships xmlns="' + NS + 'package/2006/relationships">' +
        '<Relationship Id="rId1" Type="' + NS + 'officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
      { name: 'xl/workbook.xml', text: wb },
      { name: 'xl/_rels/workbook.xml.rels', text: HEAD + '<Relationships xmlns="' + NS + 'package/2006/relationships">' +
        '<Relationship Id="rId1" Type="' + NS + 'officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
        '<Relationship Id="rId2" Type="' + NS + 'officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' },
      { name: 'xl/styles.xml', text: styles },
      { name: 'xl/worksheets/sheet1.xml', text: ws }
    ], 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  }
  function saveBlob(blob, name) {
    var a = make('a', { href: URL.createObjectURL(blob), download: name }); doc.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  /* ============ Tabla ============ */
  function Grid(el, o, dotNetRef) {
    var self = this;
    o = o || {};
    this.el = el; this.o = o; this.dotNetRef = dotNetRef || o.dotNetRef || null;
    this.labelKey = o.labelKey || (o.columns && o.columns[0] && o.columns[0].key) || 'id';
    var rowId = o.rowId || 'id';
    el.classList.add('vm-datagrid');
    if (o.height) el.style.height = typeof o.height === 'number' ? o.height + 'px' : o.height;
    var label = el.getAttribute('aria-label') || o.label || '';
    el.removeAttribute('aria-label');
    el.setAttribute('role', 'region'); if (label) el.setAttribute('aria-label', label);

    // Barra: búsqueda y exportar
    var bar = make('div', { 'class': 'vm-datagrid-bar' }), search = null, exportBtn = null;
    if (o.search !== false) {
      search = make('input', { type: 'search', placeholder: t('search'), 'aria-label': t('searchLabel') + (label ? ': ' + label : ''), autocomplete: 'off' });
      var sl = make('label', { 'class': 'vm-datagrid-search' }); sl.append(icon('search', 14), search); bar.appendChild(sl);
      var timer = null;
      search.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(function () { self.state().q = fold(search.value.trim()); self.applyFilters(); }, 150); });
    }
    if (o.columnsMenu !== false) {
      var colsBtn = make('button', { type: 'button', 'class': 'vm-datagrid-export vm-datagrid-cols', 'aria-haspopup': 'dialog', 'aria-expanded': 'false' });
      colsBtn.append(icon('eye-off', 16), make('span', null, t('columns')));
      colsBtn.addEventListener('click', function () { self.openColumns(colsBtn); });
      bar.appendChild(colsBtn);
    }
    if (o.export !== false) {
      exportBtn = make('button', { type: 'button', 'class': 'vm-datagrid-export', 'aria-label': t('export'), 'aria-haspopup': 'menu', 'aria-expanded': 'false' });
      exportBtn.append(icon('download', 16), icon('chevron-down', 14));
      exportBtn.addEventListener('click', function () {
        var items = [{ label: t('excel'), icon: 'file-spreadsheet', onSelect: function () { self.exportXlsx(); } },
                     { label: t('csv'), icon: 'sheet', onSelect: function () { self.exportCsv(); } }];
        window.VmMenu(exportBtn, { label: t('export'), items: items });
      });
      bar.appendChild(exportBtn);
    }
    var body = make('div', { 'class': 'vm-datagrid-body' });
    var foot = make('div', { 'class': 'vm-datagrid-foot' });
    el.replaceChildren();
    if (bar.children.length) el.appendChild(bar);
    el.append(body, foot);

    // Columnas (se arman otra vez cuando la tabla cruza 640 px: en angosto solo queda fija la primera columna
    // y las acciones se juntan en un menú ⋮)
    var selEnabled = o.selection === true || (o.selection && o.selection.enabled);
    this.sel = new Set(); this.selSingle = !!(o.selection && o.selection.mode === 'single'); this.rowKey = rowId;
    var NARROW = 640;
    this.narrow = el.clientWidth > 0 && el.clientWidth < NARROW;
    function buildCols(narrow) {
    var cols = [], colByKey = {};
    if (selEnabled) {
      cols.push({
        field: '__vmSel', width: 44, minWidth: 44, frozen: true, headerSort: false, resizable: false, download: false, cssClass: 'vm-dg-sel',
        titleFormatter: function () { var c = make('input', { type: 'checkbox', 'class': 'vm-dg-check', 'aria-label': t('selectAll') }); c.addEventListener('change', function () { self.toggleAll(c.checked); }); self.headCheck = c; return c; },
        formatter: function (cell) {
          var r = cell.getRow(), d = r.getData();
          var c = make('input', { type: 'checkbox', 'class': 'vm-dg-check', 'aria-label': t('selectRow', { r: d[self.labelKey] != null ? d[self.labelKey] : '' }) });
          c.checked = self.isSel(d);
          c.addEventListener('click', function (e) { e.stopPropagation(); });
          c.addEventListener('change', function () { self.setSel(d, c.checked); });
          return c;
        }
      });
    }
    (o.columns || []).forEach(function (c) {
      var k = c.key || c.field, def = { field: k, title: c.headerText || c.title || k, headerSort: false, resizable: c.resizable !== false };
      colByKey[k] = c;
      // width es el mínimo: las columnas se reparten el espacio y solo hay scroll lateral si de verdad no caben.
      // La de acciones sí tiene ancho fijo (lo justo para sus íconos).
      if (c.actions) { var na = narrow ? 1 : c.actions.length; def.width = def.minWidth = na * 34 + 22; def.resizable = false; def.headerHozAlign = 'right'; def.hozAlign = 'right'; }
      // width es el ancho preferido: con espacio crece en esa proporción y, si falta, se encoge hasta el 70 %
      // (importes y estados nunca menos de 120 px: no se cortan las cifras ni las insignias)
      else { var pw = c.width ? parseInt(c.width, 10) : 160; def.widthGrow = pw / 100; def.minWidth = Math.round(pw * 0.7);
        if (c.type === 'currency' || c.type === 'number' || c.type === 'status') def.minWidth = Math.max(def.minWidth, 120);
        if (c.pinned) def.minWidth = pw; }   // la columna fija (el folio) nunca se encoge: es la que identifica la fila
      if (c.pinned === 'start') def.frozen = true;
      if (c.pinned === 'end') def.frozen = !narrow;
      if (c.exportable === false || c.actions) def.download = false;
      if (c.type === 'number' || c.type === 'currency') { def.hozAlign = 'right'; def.headerHozAlign = 'right'; def.cssClass = 'vm-dg-num'; }
      def.formatter = function (cell) {
        var v = cell.getValue(), row = cell.getRow().getData(), out;
        if (c.actions) out = actionButtons(row, narrow ? compact(c.actions) : c.actions, self);
        else if (c.cellTemplate) out = c.cellTemplate({ value: v, row: { data: row }, column: c, data: row });
        else if (c.type === 'status') out = badge(v, c.statusMap);
        else if (c.type === 'currency') out = money(v, c.currency);
        else if (c.type === 'number') out = v == null ? '' : Number(v).toLocaleString(LOCALE[lang()]);
        else out = v == null ? '' : String(v);
        if (out == null) return '';
        if (typeof out === 'string') { var s = make('span', null, out); return s; }
        return out;
      };
      def.titleFormatter = function () { return self.headCell(c); };
      cols.push(def);
    });
    // Las columnas fijas al final van a la derecha
    var ends = cols.filter(function (d) { return colByKey[d.field] && colByKey[d.field].pinned === 'end'; });
    return cols.filter(function (d) { return ends.indexOf(d) < 0; }).concat(ends);
    }
    // En angosto: todas las acciones de la fila en un solo menú ⋮ (las que tenían ícono propio primero)
    function compact(actions) {
      var direct = actions.filter(function (a) { return !a.menu; }), more = actions.filter(function (a) { return a.menu; });
      var items = direct.map(function (a) { return { label: a.label, icon: a.icon, action: a.action, variant: a.variant, confirm: a.confirm, confirmText: a.confirmText, confirmOk: a.confirmOk }; });
      more.forEach(function (m) { if (items.length) items.push({ sep: true }); items = items.concat(m.menu); });
      return [{ icon: 'ellipsis-vertical', label: (more[0] && more[0].label) || 'Acciones de', menuSubtitle: more[0] && more[0].menuSubtitle, menu: items }];
    }
    var cols = buildCols(this.narrow);
    this.buildCols = buildCols;
    // Vista de cada persona (orden, columnas ocultas, anchos, orden de filas y filas por página): se guarda en este navegador
    // si la tabla tiene nombre propio (viewKey o un id escrito a mano). remember:false lo apaga.
    this.vkey = o.remember === false ? null : (o.viewKey || (el.id && !/^vm-grid/.test(el.id) ? el.id : null));
    this.userW = {};

    var pg = o.pagination || (o.pageSize ? { enabled: true, pageSize: o.pageSize, pageSizeOptions: o.pageSizes } : { enabled: false });
    this.pageSizes = pg.pageSizeOptions || [10, 25, 50, 100];
    var opts = {
      data: (o.data || []).slice(),
      index: rowId,
      columns: cols,
      layout: 'fitColumns',
      height: '100%',
      renderVertical: 'virtual',
      placeholder: function () { return self.placeholder(); },
      pagination: !!pg.enabled,
      paginationMode: 'local',
      paginationSize: pg.pageSize || 10,
      paginationCounter: false,
      // Las casillas de filas las lleva la tabla (this.sel): la selección de filas de Tabulator no se puede usar junto con la de celdas
      selectableRows: false,
      rowFormatter: function (row) { row.getElement().classList.toggle('tabulator-selected', self.isSel(row.getData())); },
      columnDefaults: { headerSort: false, vertAlign: 'middle' },
      movableColumns: o.movableColumns !== false
    };
    // Como en Excel: arrastrar para seleccionar celdas, moverse con las flechas y copiar con Ctrl+C (valores reales, sin formato)
    this.cells = o.cells !== false;
    if (this.cells) {
      opts.selectableRange = 1; opts.selectableRangeColumns = false; opts.selectableRangeRows = false; opts.selectableRangeClearCells = false;
      opts.clipboard = 'copy'; opts.clipboardCopyRowRange = 'range'; opts.clipboardCopyStyled = false;   // sin estilos de la web: en Excel queda con su formato normal
      opts.clipboardCopyConfig = { columnHeaders: false, columnGroups: false, rowHeaders: false, rowGroups: false, columnCalcs: false, dataTree: false, formatCells: false };
    }
    var table = this.table = new Tabulator(body, opts);
    table.on('tableBuilt', function () {
      self.built = true; self.restoreView(); self.applyFilters(); self.a11y(); self.renderFoot();
      // Sombra en el borde de las columnas fijas mientras hay contenido desplazado debajo de ellas
      var hold = el.querySelector('.tabulator-tableholder');
      self.edges = function () { if (!hold) return; var max = hold.scrollWidth - hold.clientWidth; el.classList.toggle('is-scroll-left', hold.scrollLeft > 1); el.classList.toggle('is-scroll-right', max > 1 && hold.scrollLeft < max - 1); };
      if (hold) hold.addEventListener('scroll', self.edges, { passive: true });
      self.edges();
    });
    // Celular / escritorio: al cruzar 640 px se rearman las columnas
    if (window.ResizeObserver) {
      this.ro = new ResizeObserver(function () {
        var n = el.clientWidth > 0 && el.clientWidth < NARROW;
        if (n !== self.narrow && self.built) { self.narrow = n; table.setColumns(buildCols(n)); setTimeout(function () { self.restoreView(true); self.syncSortUi(); self.a11y(); if (self.edges) self.edges(); }, 0); }
        else if (self.edges) self.edges();
      });
      this.ro.observe(el);
    }
    table.on('pageLoaded', function () { self.renderFoot(); self.syncHeadCheck(); });
    table.on('columnMoved', function () { self.saveView(); });
    table.on('columnResized', function (col) { if (!self.restoring) { self.userW[col.getField()] = col.getWidth(); self.saveView(); } });
    table.on('columnVisibilityChanged', function () { self.saveView(); });
    // Cuando Tabulator termina de dibujar (filtro, orden, datos nuevos): paginador, casilla de "todas" y conteo de los chips
    table.on('renderComplete', function () {
      self.a11y(); self.renderFoot(); self.syncHeadCheck(); if (self.edges) self.edges();
      var shown = table.getDataCount('active'), total = table.getDataCount(), key = shown + '/' + total;
      if (key !== self.lastCount) { self.lastCount = key; el.dispatchEvent(new CustomEvent('vm:grid-filtered', { bubbles: true, detail: { shown: shown, total: total } })); }
    });

    if (this.cells) {
      ['rangeAdded', 'rangeChanged', 'rangeRemoved'].forEach(function (ev) { table.on(ev, function () { self.renderStats(); }); });
      table.on('clipboardCopied', function (txt) {
        var n = String(txt || '').replace(/\n$/, '').split('\n').reduce(function (a, l) { return a + l.split('\t').length; }, 0);
        if (window.VmToast) window.VmToast.info(t('copied', { n: n }));
      });
    }
    // Modo planta: las filas crecen; Tabulator vuelve a medir
    this.onPlanta = function () { if (self.built) table.redraw(true); };
    doc.addEventListener('vm:planta', this.onPlanta);

    // Como en ApexGrid: grid.data = filas
    Object.defineProperty(el, 'data', { configurable: true, get: function () { return table.getData(); }, set: function (d) { self.setData(d); } });
    Object.defineProperty(this, 'data', { configurable: true, get: function () { return table.getData(); }, set: function (d) { self.setData(d); } });
    el.__vmGrid = this;
  }

  Grid.prototype.headCell = function (c) {
    var self = this, k = c.key || c.field, name = c.headerText || k;
    var head = make('span', { 'class': 'vm-dg-head' }), acts = make('span', { 'class': 'vm-dg-acts' });
    var title = make('span', { 'class': 'vm-dg-title' }, name);
    if (c.actions) { head.append(make('span', { 'class': 'vm-sr-only' }, name)); return head; }
    if (c.sort !== false) {
      // Todo el título ordena: un clic, otro para descendente, otro para quitar el orden
      var sb = make('button', { type: 'button', 'class': 'vm-dg-sortbtn', 'data-vm-sort': k, 'aria-label': t('sortNone', { c: name }) });
      var si = make('span', { 'class': 'vm-dg-sorticon' }); si.appendChild(icon('arrow-up-down', 14));
      sb.append(title, si);
      sb.addEventListener('click', function (e) { e.stopPropagation(); self.sortClick(k, e.shiftKey); });
      head.append(sb, acts);
    } else head.append(title, acts);
    if (c.filter !== false) {
      var fb = make('button', { type: 'button', 'class': 'vm-dg-act', 'data-vm-filter': k, 'aria-label': t('filter', { c: name }), 'aria-haspopup': 'dialog', 'aria-expanded': 'false' }); fb.appendChild(icon('funnel', 14));
      fb.addEventListener('click', function (e) { e.stopPropagation(); self.openFilter(c, fb); });
      acts.appendChild(fb);
    }
    if (false) {
      var mb = make('button', { type: 'button', 'class': 'vm-dg-act', 'aria-label': t('menu', { c: name }), 'aria-haspopup': 'menu' }); mb.appendChild(icon('ellipsis-vertical', 14));
      mb.addEventListener('click', function (e) {
        e.stopPropagation();
        var cur = self.sortState(k), items = [
          { label: t('asc'), icon: 'arrow-up', checked: cur === 'asc', onSelect: function () { self.sort(k, 'asc'); } },
          { label: t('desc'), icon: 'arrow-down', checked: cur === 'desc', onSelect: function () { self.sort(k, 'desc'); } }];
        if (cur) items.push({ sep: true }, { label: t('clearSort'), icon: 'x', onSelect: function () { self.sort(k, null); } });
        window.VmMenu(mb, { label: t('menu', { c: name }), items: items });
      });
      acts.appendChild(mb);
    }
    return head;
  };
  // Orden: [{ column, dir }], el primero manda (como en Excel: ordenar por A y luego por B)
  // Tabulator da prioridad al último de la lista: aquí se guarda al revés para que el primero sea el principal
  Grid.prototype.sorters = function () { return this.table.getSorters().map(function (x) { return { column: x.field, dir: x.dir }; }).reverse(); };
  Grid.prototype.sortState = function (k) { var x = this.sorters().filter(function (y) { return y.column === k; })[0]; return x ? x.dir : null; };
  Grid.prototype.setSorters = function (list) {
    if (list.length) this.table.setSort(list.slice().reverse()); else this.table.clearSort();
    var self = this;
    setTimeout(function () { self.syncSortUi(); self.saveView(); }, 0);
  };
  Grid.prototype.sort = function (k, dir) { this.setSorters(dir ? [{ column: k, dir: dir }] : []); };
  // Clic: asc → desc → sin orden. Shift + clic: agrega o cambia esa columna como un nivel más, sin quitar los demás
  Grid.prototype.sortClick = function (k, multi) {
    var cur = this.sortState(k), next = cur === 'asc' ? 'desc' : (cur === 'desc' ? null : 'asc');
    if (!multi) return this.sort(k, next);
    var list = this.sorters(), i = list.map(function (x) { return x.column; }).indexOf(k);
    if (i > -1) { if (next) list[i].dir = next; else list.splice(i, 1); } else if (next) list.push({ column: k, dir: next });
    this.setSorters(list);
  };
  Grid.prototype.syncSortUi = function () {
    var self = this, list = this.sorters();
    this.table.getColumns().forEach(function (col) {
      var k = col.getField(), c = self.colDef(k), h = col.getElement();
      if (!c) return;
      var pos = list.map(function (x) { return x.column; }).indexOf(k), dir = pos > -1 ? list[pos].dir : null, name = c.headerText || k;
      h.setAttribute('aria-sort', pos === 0 ? (dir === 'asc' ? 'ascending' : 'descending') : 'none');   // aria-sort solo en el primer nivel
      var b = h.querySelector('[data-vm-sort]'); if (!b) return;
      var lbl = list.length > 1 && pos > -1 ? t('sortLevel', { c: name, n: pos + 1 }) : name;
      b.setAttribute('aria-label', dir === 'asc' ? t('sortAsc', { c: lbl }) : (dir === 'desc' ? t('sortDesc', { c: lbl }) : t('sortNone', { c: name })));
      b.classList.toggle('is-on', !!dir);
      var si = b.querySelector('.vm-dg-sorticon'); if (si) si.replaceChildren(icon(dir === 'asc' ? 'arrow-up' : (dir === 'desc' ? 'arrow-down' : 'arrow-up-down'), 14));
      var sn = b.querySelector('.vm-dg-sortn');
      if (list.length > 1 && pos > -1) { if (!sn) { sn = make('span', { 'class': 'vm-dg-sortn', 'aria-hidden': 'true' }); b.appendChild(sn); } sn.textContent = pos + 1; }
      else if (sn) sn.remove();
    });
  };

  /* ============ Columnas: mostrar, ocultar y restablecer ============ */
  Grid.prototype.dataCols = function () { var self = this; return this.table.getColumns().filter(function (col) { var c = self.colDef(col.getField()); return c && !c.actions; }); };
  Grid.prototype.openColumns = function (btn) {
    var self = this;
    if (this.pop) { var same = this.pop.__k === '__cols'; this.closeFilter(); if (same) return; }
    var pop = make('div', { 'class': 'vm-datagrid-filter is-values', role: 'dialog', 'aria-label': t('columns') });
    var list = make('div', { 'class': 'vm-dgf-list', role: 'group', 'aria-label': t('showColumns') });
    this.dataCols().forEach(function (col) {
      var c = self.colDef(col.getField()), locked = c.pinned === 'start';
      var cb = make('input', { type: 'checkbox', 'class': 'vm-dg-check' }); cb.checked = col.isVisible(); cb.disabled = locked;
      var lb = make('label', { 'class': 'vm-dgf-item' + (locked ? ' is-locked' : ''), title: locked ? t('colLocked') : null });
      lb.append(cb, make('span', { 'class': 'vm-dgf-val' }, c.headerText || col.getField()));
      cb.addEventListener('change', function () {
        // Siempre queda al menos una columna con datos
        if (!cb.checked && self.dataCols().filter(function (x) { return x.isVisible(); }).length <= 1) { cb.checked = true; return; }
        if (cb.checked) col.show(); else col.hide();
        self.table.redraw(true); if (self.edges) self.edges();
      });
      list.appendChild(lb);
    });
    var hint = make('p', { 'class': 'vm-dgf-more' }, t('colsHint'));
    var ft = make('div', { 'class': 'vm-datagrid-filter-foot' });
    var reset = make('button', { type: 'button', 'class': 'vm-btn vm-btn-ghost vm-btn-sm' }); reset.append(icon('rotate-ccw', 16), doc.createTextNode(t('resetView')));
    var close = make('button', { type: 'button', 'class': 'vm-btn vm-btn-ghost vm-btn-sm' }); close.append(icon('x', 16), doc.createTextNode(t('close')));
    reset.addEventListener('click', function () { self.resetView(); self.closeFilter(true); });
    close.addEventListener('click', function () { self.closeFilter(true); });
    ft.append(reset, close);
    pop.append(list, hint, ft);
    this.placePop(pop, btn, '__cols');
    var first = list.querySelector('input:not([disabled])'); if (first) first.focus();
  };

  /* ============ Recordar la vista (por persona, en este navegador) ============ */
  Grid.prototype.storeKey = function () { return this.vkey ? 'vm.grid.' + location.pathname + '#' + this.vkey : null; };
  Grid.prototype.loadView = function () { var k = this.storeKey(); if (!k) return null; try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
  Grid.prototype.saveView = function () {
    var k = this.storeKey(); if (!k || !this.built || this.restoring) return;
    var self = this, cols = this.dataCols(), tb = this.table;
    var v = { order: cols.filter(function (col) { return !self.colDef(col.getField()).pinned; }).map(function (col) { return col.getField(); }),
              hidden: cols.filter(function (col) { return !col.isVisible(); }).map(function (col) { return col.getField(); }),
              widths: this.userW, sort: this.sorters(), size: tb.options.pagination ? tb.getPageSize() : null };
    try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sin almacenamiento: la vista no se recuerda */ }
  };
  Grid.prototype.restoreView = function (layoutOnly) {
    var v = this.loadView(); if (!v) return;
    var self = this, tb = this.table; this.restoring = true;
    try {
      var prev = null;
      (v.order || []).forEach(function (f) { if (!tb.getColumn(f)) return; if (prev) tb.moveColumn(f, prev, true); prev = f; });
      (v.hidden || []).forEach(function (f) { var col = tb.getColumn(f), c = self.colDef(f); if (col && c && !c.pinned) col.hide(); });
      Object.keys(v.widths || {}).forEach(function (f) { var col = tb.getColumn(f); if (col && v.widths[f] > 20) { col.setWidth(v.widths[f]); self.userW[f] = v.widths[f]; } });
      if (!layoutOnly) {
        var sort = (v.sort || []).filter(function (x) { return tb.getColumn(x.column); });
        if (sort.length) tb.setSort(sort.slice().reverse());
        if (v.size && tb.options.pagination) tb.setPageSize(v.size);
      }
    } catch (e) { /* una vista vieja que ya no cuadra con las columnas: se ignora */ }
    this.restoring = false;
    // Vuelve a repartir el ancho: con columnas ocultas o movidas, la tabla debe seguir llenando el espacio
    setTimeout(function () { tb.redraw(true); self.syncSortUi(); if (self.edges) self.edges(); }, 0);
  };
  Grid.prototype.resetView = function () {
    var k = this.storeKey(); try { if (k) localStorage.removeItem(k); } catch (e) { }
    this.userW = {}; this.restoring = true;
    this.table.setColumns(this.buildCols(this.narrow));
    this.table.clearSort();
    var pg = this.o.pageSize; if (pg && this.table.options.pagination) this.table.setPageSize(pg);
    this.restoring = false;
    var self = this; setTimeout(function () { self.syncSortUi(); self.a11y(); if (self.edges) self.edges(); }, 0);
  };

  // Filtro por columna: condición + valor, como en la tabla de la guía
  var TEXT_OPS = ['contains', 'notContains', 'starts', 'ends', 'equals', 'notEquals', 'empty', 'notEmpty'], NUM_OPS = ['eq', 'ne', 'gt', 'ge', 'lt', 'le', 'empty', 'notEmpty'];
  Grid.prototype.openFilter = function (c, btn) {
    var self = this, k = c.key || c.field;
    if (this.pop) { var same = this.pop.__k === k; this.closeFilter(); if (same) return; }
    var cur = this.state().col[k];
    if (cur && cur.op !== 'in') return this.openCondFilter(c, btn);
    var numeric = c.type === 'number' || c.type === 'currency', name = c.headerText || k;
    var pop = make('div', { 'class': 'vm-datagrid-filter is-values', role: 'dialog', 'aria-label': t('filter', { c: name }) });
    // Ordenar, como arriba del filtro de Excel
    var sorts = make('div', { 'class': 'vm-dgf-sorts' });
    [['asc', numeric ? 'sortLow' : 'sortAZ', 'arrow-up'], ['desc', numeric ? 'sortHigh' : 'sortZA', 'arrow-down']].forEach(function (x) {
      var b = make('button', { type: 'button', 'class': 'vm-dgf-sort', 'aria-pressed': self.sortState(k) === x[0] ? 'true' : 'false' });
      b.append(icon(x[2], 14), doc.createTextNode(t(x[1])));
      b.addEventListener('click', function () { self.sort(k, x[0]); self.closeFilter(true); });
      sorts.appendChild(b);
    });
    var q = make('input', { type: 'search', 'class': 'vm-dgf-q', placeholder: t('searchValues'), 'aria-label': t('searchValues') + ': ' + name, autocomplete: 'off' });
    // Valores de la columna entre las filas que pasan los demás filtros, con cuántas filas tiene cada uno
    var counts = {}, labels = {};
    this.table.getData().forEach(function (d) {
      if (!self.passes(d, k)) return;
      var raw = d[k], key = vkey(raw);
      counts[key] = (counts[key] || 0) + 1;
      if (!(key in labels)) labels[key] = key === BLANK ? t('blanks') : self.display(c, raw);
    });
    var keys = Object.keys(counts).sort(function (a, b) {
      if (a === BLANK) return 1; if (b === BLANK) return -1;
      if (numeric) return parseFloat(a) - parseFloat(b);
      return a.localeCompare(b, LOCALE[lang()], { numeric: true, sensitivity: 'base' });
    });
    var chosen = cur ? cur.vals.filter(function (x) { return x in counts; }) : keys.slice();
    var list = make('div', { 'class': 'vm-dgf-list', role: 'group', 'aria-label': t('byValues') });
    var allBox = make('input', { type: 'checkbox', 'class': 'vm-dg-check' }), allLbl = make('label', { 'class': 'vm-dgf-item is-all' });
    allLbl.append(allBox, make('span', { 'class': 'vm-dgf-val' }, t('selectAllValues')));
    var MAX = 300, boxes = [], shown = keys;
    function sync() {
      var on = shown.filter(function (x) { return chosen.indexOf(x) > -1; }).length;
      allBox.checked = shown.length > 0 && on === shown.length; allBox.indeterminate = on > 0 && on < shown.length;
    }
    function apply() {
      var all = keys.every(function (x) { return chosen.indexOf(x) > -1; });
      if (all) delete self.state().col[k]; else self.state().col[k] = { op: 'in', vals: chosen.slice() };
      self.applyFilters(); btn.classList.toggle('is-on', !!self.state().col[k]);
    }
    function render() {
      var f = fold(q.value.trim());
      shown = keys.filter(function (x) { return !f || fold(labels[x]).indexOf(f) > -1; });
      list.replaceChildren(allLbl); boxes = [];
      shown.slice(0, MAX).forEach(function (x) {
        var cb = make('input', { type: 'checkbox', 'class': 'vm-dg-check' }); cb.checked = chosen.indexOf(x) > -1; cb.__key = x;
        var lb = make('label', { 'class': 'vm-dgf-item' + (x === BLANK ? ' is-blank' : '') });
        lb.append(cb, make('span', { 'class': 'vm-dgf-val' }, labels[x]), make('span', { 'class': 'vm-dgf-n' }, counts[x].toLocaleString(LOCALE[lang()])));
        cb.addEventListener('change', function () { var i = chosen.indexOf(x); if (cb.checked && i < 0) chosen.push(x); if (!cb.checked && i > -1) chosen.splice(i, 1); sync(); apply(); });
        list.appendChild(lb); boxes.push(cb);
      });
      if (shown.length > MAX) list.appendChild(make('p', { 'class': 'vm-dgf-more' }, t('moreValues', { n: shown.length - MAX })));
      if (!shown.length) list.appendChild(make('p', { 'class': 'vm-dgf-more' }, t('noResults')));
      sync();
    }
    allBox.addEventListener('change', function () {
      shown.forEach(function (x) { var i = chosen.indexOf(x); if (allBox.checked && i < 0) chosen.push(x); if (!allBox.checked && i > -1) chosen.splice(i, 1); });
      boxes.forEach(function (cb) { cb.checked = chosen.indexOf(cb.__key) > -1; }); sync(); apply();
    });
    var timer = null; q.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(render, 80); });
    var adv = make('button', { type: 'button', 'class': 'vm-dgf-link' }); adv.append(icon('list-filter', 14), doc.createTextNode(t('advanced')));
    adv.addEventListener('click', function () { self.closeFilter(); self.openCondFilter(c, btn); });
    var ft = make('div', { 'class': 'vm-datagrid-filter-foot' });
    var clr = make('button', { type: 'button', 'class': 'vm-btn vm-btn-ghost vm-btn-sm' }); clr.append(icon('rotate-ccw', 16), doc.createTextNode(t('clear')));
    var close = make('button', { type: 'button', 'class': 'vm-btn vm-btn-ghost vm-btn-sm' }); close.append(icon('x', 16), doc.createTextNode(t('close')));
    clr.addEventListener('click', function () { chosen = keys.slice(); q.value = ''; render(); apply(); q.focus(); });
    close.addEventListener('click', function () { self.closeFilter(true); });
    ft.append(clr, close);
    pop.append(sorts, q, list, adv, ft);
    render();
    this.placePop(pop, btn, k);
    q.focus();
  };
  Grid.prototype.placePop = function (pop, btn, k) {
    var self = this;
    pop.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); self.closeFilter(true); } });
    doc.body.appendChild(pop);
    var r = btn.getBoundingClientRect();
    pop.style.top = Math.max(8, Math.min(window.innerHeight - pop.offsetHeight - 8, r.bottom + 6)) + 'px';
    pop.style.left = Math.max(8, Math.min(window.innerWidth - pop.offsetWidth - 8, r.left)) + 'px';
    pop.__k = k; pop.__btn = btn; this.pop = pop; btn.setAttribute('aria-expanded', 'true');
    this.outside = function (e) { if (!pop.contains(e.target) && e.target !== btn && !btn.contains(e.target)) self.closeFilter(); };
    setTimeout(function () { doc.addEventListener('mousedown', self.outside); }, 0);
  };
  // Filtro por condición (contiene, mayor que…): el de antes, ahora como opción avanzada
  Grid.prototype.openCondFilter = function (c, btn) {
    var self = this, k = c.key || c.field, numeric = c.type === 'number' || c.type === 'currency';
    if (this.pop) this.closeFilter();
    var cur0 = this.state().col[k], cur = cur0 && cur0.op !== 'in' ? cur0 : { op: numeric ? 'eq' : 'contains', v: '' };
    var pop = make('div', { 'class': 'vm-datagrid-filter', role: 'dialog', 'aria-label': t('filter', { c: c.headerText || k }) });
    var sel = make('select', { 'aria-label': t('operator') });
    (numeric ? NUM_OPS : TEXT_OPS).forEach(function (op) { var x = make('option', { value: op }, t(op)); if (op === cur.op) x.selected = true; sel.appendChild(x); });
    var inp = make('input', { type: numeric ? 'number' : 'text', placeholder: t('valuePh'), 'aria-label': t('value') }); inp.value = cur.v;
    var ft = make('div', { 'class': 'vm-datagrid-filter-foot' });
    var reset = make('button', { type: 'button', 'class': 'vm-btn vm-btn-ghost vm-btn-sm' }); reset.append(icon('rotate-ccw', 16), doc.createTextNode(t('reset')));
    var close = make('button', { type: 'button', 'class': 'vm-btn vm-btn-ghost vm-btn-sm' }); close.append(icon('x', 16), doc.createTextNode(t('close')));
    var back = make('button', { type: 'button', 'class': 'vm-dgf-link' }); back.append(icon('list-filter', 14), doc.createTextNode(t('byValues')));
    back.addEventListener('click', function () { delete self.state().col[k]; self.applyFilters(); btn.classList.remove('is-on'); self.closeFilter(); self.openFilter(c, btn); });
    ft.append(reset, close); pop.append(sel, inp, back, ft);
    function apply() {
      var op = sel.value, needs = op !== 'empty' && op !== 'notEmpty';
      inp.disabled = !needs;
      if (needs && inp.value === '') delete self.state().col[k]; else self.state().col[k] = { op: op, v: inp.value, num: numeric };
      self.applyFilters();
      btn.classList.toggle('is-on', !!self.state().col[k]);
    }
    sel.addEventListener('change', apply); inp.addEventListener('input', apply);
    reset.addEventListener('click', function () { inp.value = ''; sel.value = numeric ? 'eq' : 'contains'; apply(); inp.focus(); });
    close.addEventListener('click', function () { self.closeFilter(true); });
    this.placePop(pop, btn, k);
    inp.disabled = cur.op === 'empty' || cur.op === 'notEmpty';
    (inp.disabled ? sel : inp).focus();
  };
  Grid.prototype.closeFilter = function (back) {
    if (!this.pop) return;
    var b = this.pop.__btn; this.pop.remove(); this.pop = null; b.setAttribute('aria-expanded', 'false');
    doc.removeEventListener('mousedown', this.outside);
    if (back) b.focus();
  };
  Grid.prototype.state = function () { return this.__s || (this.__s = { q: '', col: {}, ext: null }); };
  function test(f, raw) {
    var op = f.op;
    if (op === 'in') return f.vals.indexOf(vkey(raw)) > -1;
    if (op === 'empty') return raw == null || raw === '';
    if (op === 'notEmpty') return !(raw == null || raw === '');
    if (f.num) {
      var a = parseFloat(raw), b = parseFloat(f.v); if (isNaN(a)) return false;
      return op === 'eq' ? a === b : op === 'ne' ? a !== b : op === 'gt' ? a > b : op === 'ge' ? a >= b : op === 'lt' ? a < b : a <= b;
    }
    var s = fold(raw), v = fold(f.v);
    return op === 'contains' ? s.indexOf(v) > -1 : op === 'notContains' ? s.indexOf(v) < 0 : op === 'starts' ? s.indexOf(v) === 0
      : op === 'ends' ? s.slice(-v.length) === v : op === 'equals' ? s === v : s !== v;
  }
  Grid.prototype.applyFilters = function () {
    if (!this.built) return;
    var self = this, st = this.state(), keys = (this.o.columns || []).filter(function (c) { return !c.actions; }).map(function (c) { return c.key || c.field; });
    var active = st.q || Object.keys(st.col).length || st.ext;
    if (!active) { this.table.clearFilter(); return; }
    this.table.setFilter(function (d) { return self.passes(d, null, keys); });
  };
  // ¿La fila pasa los filtros? except: columna que no se toma en cuenta (para armar la lista de valores de esa columna)
  Grid.prototype.passes = function (d, except, keys) {
    var self = this, st = this.state();
    keys = keys || (this.o.columns || []).filter(function (c) { return !c.actions; }).map(function (c) { return c.key || c.field; });
    if (st.ext && !st.ext(d)) return false;
    for (var k in st.col) if (k !== except && !test(st.col[k], d[k])) return false;
    if (st.q) {
      var hay = keys.map(function (k) {
        var c = self.o.columns.filter(function (x) { return (x.key || x.field) === k; })[0];
        return c && c.type === 'currency' ? d[k] + ' ' + money(d[k], c.currency).textContent : d[k];
      }).map(fold).join(' ');
      if (hay.indexOf(st.q) < 0) return false;
    }
    return true;
  };
  Grid.prototype.display = function (c, raw) {
    if (c.type === 'currency') return money(raw, c.currency).textContent;
    if (c.type === 'number') return Number(raw).toLocaleString(LOCALE[lang()]);
    return String(raw);
  };
  Grid.prototype.setExternalFilter = function (fn) { this.state().ext = fn || null; this.applyFilters(); };
  Grid.prototype.clearFilters = function () {
    var st = this.state(); st.q = ''; st.col = {}; if (this.search) this.search.value = '';
    var s = this.el.querySelector('.vm-datagrid-search input'); if (s) s.value = '';
    this.el.querySelectorAll('[data-vm-filter].is-on').forEach(function (b) { b.classList.remove('is-on'); });
    this.applyFilters();
    this.el.dispatchEvent(new CustomEvent('vm:grid-clear-filters', { bubbles: true }));
  };
  // Sin datos: estado vacío; sin resultados por filtros: estado vacío de búsqueda con "Quitar filtros"
  Grid.prototype.placeholder = function () {
    var self = this, st = this.state(), filtered = !!(st.q || Object.keys(st.col).length || st.ext) && this.table && this.table.getDataCount() > 0;
    var e = make('div', { 'class': 'vm-empty' + (filtered ? ' is-search' : '') });
    var ic = make('div', { 'class': 'vm-empty-icon' }); ic.appendChild(icon(filtered ? 'search-x' : 'inbox', 26)); e.appendChild(ic);
    var q = this.el.querySelector('.vm-datagrid-search input');
    var ttl = make('div', { 'class': 'vm-empty-title' }, filtered ? (q && q.value.trim() ? t('noResultsFor', { q: q.value.trim() }) : t('noResults')) : ((this.o.empty && this.o.empty.title) || t('noData')));
    e.append(ttl, make('p', { 'class': 'vm-empty-text' }, filtered ? t('noResultsText') : ((this.o.empty && this.o.empty.text) || t('noDataText'))));
    if (filtered) {
      var a = make('div', { 'class': 'vm-empty-actions' }), b = make('button', { type: 'button', 'class': 'vm-btn vm-btn-secondary' }, t('clearFilters'));
      b.addEventListener('click', function () { self.clearFilters(); var s = self.el.querySelector('.vm-datagrid-search input'); if (s) s.focus(); });
      a.appendChild(b); e.appendChild(a);
    }
    return e;
  };
  // Paginador: tamaño de página, "1–10 de 20" y primera / anterior / página / siguiente / última
  Grid.prototype.renderFoot = function () {
    var self = this, tb = this.table, foot = this.el.querySelector('.vm-datagrid-foot');
    if (!foot || !this.built) return;
    var n = tb.getDataCount('active');
    if (!tb.options.pagination) { foot.replaceChildren(make('span', { 'class': 'vm-datagrid-info' }, n ? t('info', { a: 1, b: n, n: n }) : t('none'))); if (this.cells) this.renderStats(); return; }
    var size = tb.getPageSize(), page = tb.getPage() || 1, max = Math.max(1, tb.getPageMax() || 1);
    if (!this.footBuilt) {
      this.footBuilt = true;
      var lb = make('label'); lb.appendChild(make('span', { 'class': 'vm-sr-only' }, t('rows')));
      var sel = make('select'); this.pageSizes.forEach(function (s) { sel.appendChild(make('option', { value: s }, s)); });
      sel.addEventListener('change', function () { tb.setPageSize(+sel.value); self.saveView(); });
      lb.appendChild(sel);
      var info = make('span', { 'class': 'vm-datagrid-info', 'aria-live': 'polite' });
      var ctr = make('div', { 'class': 'vm-datagrid-pages' });
      var mk = function (nm, ic, fn) { var b = make('button', { type: 'button', 'aria-label': t(nm) }); b.appendChild(icon(ic, 16)); b.addEventListener('click', fn); return b; };
      var first = mk('first', 'chevron-first', function () { tb.setPage(1); }), prev = mk('prev', 'chevron-left', function () { tb.previousPage(); });
      var pageEl = make('span', { 'class': 'vm-datagrid-page' });
      var next = mk('next', 'chevron-right', function () { tb.nextPage(); }), last = mk('last', 'chevron-last', function () { tb.setPage(tb.getPageMax()); });
      ctr.append(first, prev, pageEl, next, last);
      foot.replaceChildren(lb, info, ctr);
      if (this.cells) this.renderStats();
      this.f = { sel: sel, info: info, first: first, prev: prev, next: next, last: last, page: pageEl };
    }
    var f = this.f;
    f.sel.value = String(size);
    var a = n ? (page - 1) * size + 1 : 0, b = Math.min(n, page * size);
    f.info.textContent = n ? t('info', { a: a, b: b, n: n }) : t('none');
    f.page.textContent = t('page', { p: n ? page : 0, t: n ? max : 0 });
    f.first.disabled = f.prev.disabled = page <= 1 || !n;
    f.next.disabled = f.last.disabled = page >= max || !n;
    this.syncSortUi();
  };
  // Barra de suma (como la de Excel): con 2 o más celdas seleccionadas muestra Suma, Promedio y Recuento
  Grid.prototype.colDef = function (f) { return (this.o.columns || []).filter(function (x) { return (x.key || x.field) === f; })[0]; };
  Grid.prototype.renderStats = function () {
    var self = this, foot = this.el.querySelector('.vm-datagrid-foot'); if (!foot) return;
    var box = this.statsEl || (this.statsEl = make('span', { 'class': 'vm-datagrid-stats', 'aria-live': 'polite' }));
    if (box.parentNode !== foot) foot.insertBefore(box, foot.firstChild);
    var vals = [], n = 0, cur = true, any = false;
    (this.table.getRanges ? this.table.getRanges() : []).forEach(function (r) {
      [].concat.apply([], r.getStructuredCells()).forEach(function (cell) {
        var c = self.colDef(cell.getField()), v = cell.getValue();
        if (!c || c.actions || v == null || v === '') return;
        n++;
        if ((c.type === 'number' || c.type === 'currency') && !isNaN(+v)) { vals.push(+v); any = true; if (c.type !== 'currency') cur = false; }
      });
    });
    if (n < 2) { box.replaceChildren(); return; }
    var fmt = function (x) { return cur ? money(x).textContent : x.toLocaleString(LOCALE[lang()], { maximumFractionDigits: 2 }); };
    var parts = [];
    if (any) { var sum = vals.reduce(function (a, b) { return a + b; }, 0); parts.push([t('sum'), fmt(sum)], [t('avg'), fmt(sum / vals.length)]); }
    parts.push([t('count'), n.toLocaleString(LOCALE[lang()])]);
    box.replaceChildren();
    parts.forEach(function (p, i) { if (i) box.appendChild(doc.createTextNode(' · ')); box.append(p[0] + ': '); box.appendChild(make('b', null, p[1])); });
  };
  // Selección
  Grid.prototype.keyOf = function (d) { return String(d[this.rowKey]); };
  Grid.prototype.isSel = function (d) { return this.sel.has(this.keyOf(d)); };
  Grid.prototype.setSel = function (d, on) {
    if (on && this.selSingle) this.sel.clear();
    if (on) this.sel.add(this.keyOf(d)); else this.sel.delete(this.keyOf(d));
    this.syncChecks(); this.selChanged();
  };
  Grid.prototype.toggleAll = function (on) {
    var self = this;
    if (on && !this.selSingle) this.table.getData('active').forEach(function (d) { self.sel.add(self.keyOf(d)); });
    else this.sel.clear();
    this.syncChecks(); this.selChanged();
  };
  Grid.prototype.selChanged = function () {
    this.el.dispatchEvent(new CustomEvent('vm:grid-selection', { bubbles: true, detail: { count: this.sel.size } }));
  };
  // Pinta las filas dibujadas (casilla y fondo) según la selección
  Grid.prototype.syncChecks = function () {
    var self = this;
    this.table.getRows().forEach(function (r) {
      var e = r.getElement(); if (!e || !e.isConnected) return;
      var on = self.isSel(r.getData()); e.classList.toggle('tabulator-selected', on);
      var c = e.querySelector('.vm-dg-check'); if (c) c.checked = on;
    });
    this.syncHeadCheck();
  };
  Grid.prototype.syncHeadCheck = function () {
    var c = this.headCheck; if (!c) return;
    var self = this, act = this.table.getData('active'), sel = act.filter(function (d) { return self.isSel(d); }).length, all = act.length;
    c.checked = !!all && sel >= all; c.indeterminate = sel > 0 && sel < all;
  };
  Grid.prototype.selected = function () { var self = this; return this.table.getData().filter(function (d) { return self.isSel(d); }); };
  // Tabulator marca la tabla como role="grid", pero no tiene navegación con flechas: se anuncia como tabla
  Grid.prototype.a11y = function () {
    var r = this.el.querySelector('.tabulator'); if (!r) return;
    if (this.cells) {   // con selección de celdas es una cuadrícula de verdad: flechas, Shift+flechas y Ctrl+C
      // El contenedor que recibe el foco queda como grupo de filas (dentro de role=grid solo caben filas y grupos de filas)
      var hold = r.querySelector('.tabulator-tableholder'), tb = r.querySelector('.tabulator-table');
      if (hold) { hold.setAttribute('role', 'rowgroup'); if (!hold.getAttribute('aria-label')) hold.setAttribute('aria-label', this.el.getAttribute('aria-label') || ''); }
      if (tb) tb.setAttribute('role', 'presentation');
      return;
    }
    if (r.getAttribute('role') === 'grid') r.setAttribute('role', 'table');
    r.querySelectorAll('[role="gridcell"]').forEach(function (c) { c.setAttribute('role', 'cell'); });
    // El contenedor de scroll no recibe el foco (dentro de una tabla no se permite); las casillas y botones de las filas sí
    var th = r.querySelector('.tabulator-tableholder'); if (th) th.removeAttribute('tabindex');
    // Sin casillas ni botones en las filas, el grupo de filas recibe el foco para desplazarse con el teclado
    var body = r.querySelector('.tabulator-table');
    if (body && th) { if (!th.querySelector('button, input, a[href], select')) body.setAttribute('tabindex', '0'); else body.removeAttribute('tabindex'); }
  };
  Grid.prototype.act = function (a, row) {
    var self = this;
    function go() {
      var id = row[self.o.rowId || 'id'];
      self.el.dispatchEvent(new CustomEvent('vm:grid-action', { bubbles: true, detail: { action: a.action, id: id, row: row, label: row[self.labelKey] } }));
      if (self.o.onAction) self.o.onAction(a.action, row);
      if (self.dotNetRef) self.dotNetRef.invokeMethodAsync('OnGridAction', a.action, row);
    }
    if (a.confirm && window.VmConfirm) {
      window.VmConfirm({ title: fill(a.confirm, row), message: a.confirmText ? fill(a.confirmText, row) : '', confirmText: a.confirmOk || a.label, type: a.variant === 'danger' ? 'danger' : 'primary' })
        .then(function (ok) { if (ok) go(); });
    } else go();
  };
  Grid.prototype.setData = function (d) {
    var self = this, keep = new Set((d || []).map(function (x) { return self.keyOf(x); }));
    this.sel.forEach(function (k) { if (!keep.has(k)) self.sel.delete(k); });
    return this.table.replaceData((d || []).slice()).then(function () { self.applyFilters(); self.renderFoot(); self.syncChecks(); });
  };
  Grid.prototype.exportCsv = function (name) { this.table.download('csv', (name || this.o.fileName || 'tabla') + '.csv', { bom: true, delimiter: ',' }, 'active'); };
  // Excel: lo que se ve (filtros y orden), con los valores reales (importes como número, no como texto)
  Grid.prototype.exportXlsx = function (name) {
    var self = this, cols = this.table.getColumns().filter(function (col) { return col.isVisible(); })
      .map(function (col) { return self.colDef(col.getField()); }).filter(function (c) { return c && !c.actions && c.exportable !== false; });
    var data = this.table.getData('active');
    var defs = cols.map(function (c) {
      var k = c.key || c.field, type = c.type === 'currency' ? 'currency' : (c.type === 'number' ? 'number' : 'text');
      return { k: k, title: c.headerText || k, type: type, int: data.every(function (d) { var v = d[k]; return v == null || v === '' || Number.isInteger(+v); }) };
    });
    var rows = data.map(function (d) { return defs.map(function (c) { var v = d[c.k]; if (c.type !== 'text' && v !== '' && v != null && !isNaN(+v)) return +v; return v; }); });
    saveBlob(xlsxBlob(defs, rows, this.o.sheetName || 'Datos'), (name || this.o.fileName || 'tabla') + '.xlsx');
  };
  Grid.prototype.destroy = function () { if (this.ro) this.ro.disconnect(); doc.removeEventListener('vm:planta', this.onPlanta); this.closeFilter(); this.table.destroy(); this.el.__vmGrid = null; };

  /* ============ Filtros como chips ============ */
  // VmGrid.chips(grid, {
  //   bar: '#filtros',                    contenedor .vm-filterbar (se llena solo)
  //   noun: 'órdenes',                    "Mostrando 20 de 60 órdenes"
  //   fields: { estado: { label:'Estado', values:['Borrador', …] }, vendedor: { label:'Vendedor', values:[…], icon:'user' } },
  //   custom: { periodo: { label:'Fecha', options:[{ value:'Últimos 7 días', icon:'calendar', test: fila => … }] } },
  //   initial: [{ campo:'vendedor', valor:'Laura Méndez' }]
  // })
  // Varios valores del mismo campo se suman; campos distintos se combinan. Con dos o más, aparece "Limpiar filtros".
  function chips(inst, c) {
    inst = inst instanceof Grid ? inst : (get(inst) && get(inst).__vmGrid);
    var barEl = get(c.bar); if (!inst || !barEl) return null;
    barEl.classList.add('vm-filterbar'); barEl.setAttribute('role', 'group'); if (!barEl.getAttribute('aria-label')) barEl.setAttribute('aria-label', 'Filtros activos');
    var list = make('div', { 'class': 'vm-chips' });
    var add = make('button', { 'class': 'vm-btn vm-btn-secondary vm-btn-sm', type: 'button', 'aria-haspopup': 'menu', 'aria-expanded': 'false' }); add.append(icon('list-filter', 16, { 'stroke-width': 2 }), doc.createTextNode(t('addFilter')));
    var clear = make('button', { 'class': 'vm-btn vm-btn-ghost vm-btn-sm', type: 'button', hidden: true }, t('clearAll'));
    var count = make('span', { 'class': 'vm-filter-count', 'aria-live': 'polite' });
    barEl.replaceChildren(list, add, clear, count);
    var active = (c.initial || []).slice(), fields = c.fields || {}, custom = c.custom || {};
    function labelOf(k) { return (fields[k] || custom[k] || {}).label || k; }
    function apply() {
      var by = {};
      active.forEach(function (f) { (by[f.campo] = by[f.campo] || []).push(f.valor); });
      inst.setExternalFilter(active.length ? function (r) {
        return Object.keys(by).every(function (k) {
          if (custom[k]) return by[k].some(function (v) { var o = custom[k].options.filter(function (x) { return x.value === v; })[0]; return o && o.test ? o.test(r) : true; });
          return by[k].indexOf(r[k]) > -1;
        });
      } : null);
      var total = inst.table.getDataCount(), shown = inst.table.getDataCount('active');
      count.textContent = t('showing', { a: shown, b: total, noun: c.noun || '' }).trim();
      clear.hidden = active.length < 2;
      list.replaceChildren();
      active.forEach(function (f, i) {
        var chip = make('span', { 'class': 'vm-chip' });
        chip.append(labelOf(f.campo) + ': ');
        chip.appendChild(make('b', null, f.valor));
        var x = make('button', { type: 'button', 'aria-label': t('removeChip', { f: labelOf(f.campo), v: f.valor }) }); x.appendChild(icon('x', 14));
        x.addEventListener('click', function () { active.splice(i, 1); apply(); add.focus(); });
        chip.appendChild(x); list.appendChild(chip);
      });
    }
    function has(k, v) { return active.some(function (f) { return f.campo === k && f.valor === v; }); }
    function addOne(k, v) { if (!has(k, v)) active.push({ campo: k, valor: v }); apply(); }
    add.addEventListener('click', function () {
      var items = [];
      Object.keys(fields).forEach(function (k) {
        var f = fields[k], left = f.values.filter(function (v) { return !has(k, v); }); if (!left.length) return;
        items.push({ group: f.label });
        left.forEach(function (v) { items.push({ label: v, icon: f.icon, onSelect: function () { addOne(k, v); } }); });
      });
      Object.keys(custom).forEach(function (k) {
        var f = custom[k], left = f.options.filter(function (o) { return !has(k, o.value); }); if (!left.length) return;
        items.push({ group: f.label });
        left.forEach(function (o) { items.push({ label: o.value, icon: o.icon, onSelect: function () { addOne(k, o.value); } }); });
      });
      window.VmMenu(add, { label: t('addFilter'), items: items });
    });
    clear.addEventListener('click', function () { active = []; apply(); add.focus(); });
    inst.el.addEventListener('vm:grid-clear-filters', function () { active = []; apply(); });
    inst.el.addEventListener('vm:grid-filtered', function (e) { count.textContent = t('showing', { a: e.detail.shown, b: e.detail.total, noun: c.noun || '' }).trim(); });
    var go = function () { if (inst.built) apply(); else setTimeout(go, 30); };
    inst.table.on('dataLoaded', function () { if (inst.built) setTimeout(apply, 0); });
    go();
    return { apply: apply, add: addOne, clear: function () { active = []; apply(); }, active: function () { return active.slice(); } };
  }

  window.VmGrid = {
    create: function (el, o, dotNetRef) {
      el = get(el); if (!el) return null;
      if (!window.Tabulator) { console.warn('[VIMO] Carga /vimo/lib/tabulator/6.7.1/tabulator.min.js antes de vimo-grid.js.'); return null; }
      if (el.__vmGrid) el.__vmGrid.destroy();
      return new Grid(el, o, dotNetRef);
    },
    get: function (el) { el = get(el); return el ? el.__vmGrid : null; },
    setData: function (el, d) { var g = window.VmGrid.get(el); return g ? g.setData(d) : null; },
    exportCsv: function (el, name) { var g = window.VmGrid.get(el); if (g) g.exportCsv(name); },
    exportXlsx: function (el, name) { var g = window.VmGrid.get(el); if (g) g.exportXlsx(name); },
    selected: function (el) { var g = window.VmGrid.get(el); return g ? g.selected() : []; },
    destroy: function (el) { var g = window.VmGrid.get(el); if (g) g.destroy(); },
    chips: chips,
    badge: badge,
    money: money,
    // Igual que en la guía: cellTemplate: ({ value, row }) => VmGrid.actions(row.data, [{ icon, label, action, variant }])
    actions: function (row, actions) { return actionButtons(typeof row === 'object' ? row : { id: row }, actions, null); }
  };
})();
