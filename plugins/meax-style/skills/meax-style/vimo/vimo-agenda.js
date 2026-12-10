/*!
 * VIMO v1.0 · vimo-agenda.js · calendario tipo Outlook (día, semana y mes). Necesita vimo-ui.js (VmCalendar, VmIcon).
 * Fuente de verdad: docs/vimo-guia-componentes.html, sección Calendario tipo Outlook.
 *
 *   const agenda = VmAgenda.init('#agenda', {
 *     view: 'week', hourStart: 6, hourEnd: 21,
 *     types: { reunion: 'Reuniones', auditoria: 'Auditorías', mantto: 'Mantenimiento', paro: 'Paros programados', capac: 'Capacitación' },
 *     events: [{ id, title, start: '2026-10-26T10:00', end: '2026-10-26T11:30', type: 'reunion', place, people, allDay }],
 *     onCreate: (inicio, fin, boton) => …,      // clic en un espacio vacío o en "Nuevo evento"
 *     onEventClick: (evento, boton) => …
 *   });
 *   agenda.on('range', r => agenda.setEvents(await api.eventos(r.desde, r.hasta)));   // pide solo lo visible
 *   agenda.add(evento, irAlEvento) · agenda.remove(id) · agenda.setView('day'|'week'|'month') · agenda.go(fecha) · agenda.events()
 *   VmAgenda.typeName('reunion') → 'Reunión'
 * El contenedor puede venir vacío: la agenda arma su barra lateral, la barra de navegación y el cuerpo.
 */
(function () {
  'use strict';
  var doc = document, root = doc.documentElement;
  var LOCALE = { es: 'es-MX', en: 'en-US', ja: 'ja-JP' };
  var STR = {
    es: { create: 'Nuevo evento', cals: 'Calendarios', today: 'Hoy', prev: 'Anterior', next: 'Siguiente', view: 'Vista', day: 'Día', week: 'Semana', month: 'Mes',
          calendar: 'Calendario', allDay: 'Todo el día', allDayLc: 'todo el día', more: '+{n} más', from: 'de {a} a {b}', of: ' de ' },
    en: { create: 'New event', cals: 'Calendars', today: 'Today', prev: 'Previous', next: 'Next', view: 'View', day: 'Day', week: 'Week', month: 'Month',
          calendar: 'Calendar', allDay: 'All day', allDayLc: 'all day', more: '+{n} more', from: 'from {a} to {b}', of: ' ' },
    ja: { create: '新しい予定', cals: 'カレンダー', today: '今日', prev: '前へ', next: '次へ', view: '表示', day: '日', week: '週', month: '月',
          calendar: 'カレンダー', allDay: '終日', allDayLc: '終日', more: '他{n}件', from: '{a}〜{b}', of: ' ' }
  };
  var TYPES = {
    es: { reunion: ['Reuniones', 'Reunión'], auditoria: ['Auditorías', 'Auditoría'], mantto: ['Mantenimiento', 'Mantenimiento'], paro: ['Paros programados', 'Paro programado'], capac: ['Capacitación', 'Capacitación'] },
    en: { reunion: ['Meetings', 'Meeting'], auditoria: ['Audits', 'Audit'], mantto: ['Maintenance', 'Maintenance'], paro: ['Planned stops', 'Planned stop'], capac: ['Training', 'Training'] },
    ja: { reunion: ['会議', '会議'], auditoria: ['監査', '監査'], mantto: ['保全', '保全'], paro: ['計画停止', '計画停止'], capac: ['研修', '研修'] }
  };
  var COLOR = { reunion: '--vm-action', auditoria: '--vm-success', mantto: '--vm-warning', paro: '--vm-danger', capac: '--vm-event-capac' };
  var MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  var DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
  var SHORT = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];

  function lang() { var l = (root.getAttribute('lang') || 'es').slice(0, 2).toLowerCase(); return STR[l] ? l : 'es'; }
  function t(k, v) { var s = (STR[lang()] || STR.es)[k]; if (v) Object.keys(v).forEach(function (x) { s = s.split('{' + x + '}').join(v[x]); }); return s; }
  function fmt(o, d) { return new Intl.DateTimeFormat(LOCALE[lang()], o).format(d); }
  function get(x) { return typeof x === 'string' ? (doc.getElementById(x.replace(/^#/, '')) || doc.querySelector(x)) : x; }
  function make(tag, attrs, text) {
    var el = doc.createElement(tag);
    if (attrs) for (var k in attrs) { if (attrs[k] == null || attrs[k] === false) continue; if (k === 'class') el.className = attrs[k]; else el.setAttribute(k, attrs[k] === true ? '' : attrs[k]); }
    if (text != null) el.textContent = text;
    return el;
  }
  function icon(n, s) { return window.VmIcon ? window.VmIcon(n, s) : doc.createElement('span'); }
  function pad2(n) { return String(n).padStart(2, '0'); }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function addDays(d, n) { var x = new Date(d); x.setDate(x.getDate() + n); return x; }
  function iso(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function sameDay(a, b) { return a && b && iso(a) === iso(b); }
  function mon(d) { var x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; }
  function toDate(v) {
    if (v instanceof Date) return new Date(v);
    var m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(v || '');
    return m ? new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0)) : new Date(v);
  }
  function tm(d) { return pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
  function monthName(d) { return lang() === 'es' ? MESES[d.getMonth()] : fmt({ month: 'long' }, d); }
  function shortMonth(d) { return lang() === 'es' ? MESES[d.getMonth()].slice(0, 3) : fmt({ month: 'short' }, d); }
  function dayName(d) { return lang() === 'es' ? DIAS[(d.getDay() + 6) % 7] : fmt({ weekday: 'long' }, d); }
  function shortDay(d) { return lang() === 'es' ? SHORT[(d.getDay() + 6) % 7] + '.' : fmt({ weekday: 'short' }, d); }
  function longDay(d) { return lang() === 'es' ? dayName(d) + ' ' + d.getDate() + ' de ' + monthName(d) : fmt({ weekday: 'long', day: 'numeric', month: 'long' }, d); }
  function typeName(type, plural) { var x = (TYPES[lang()] || TYPES.es)[type]; return x ? x[plural ? 0 : 1] : type; }

  function Agenda(host, o) {
    var self = this, handlers = {};
    o = o || {};
    var H0 = o.hourStart != null ? o.hourStart : 6, H1 = o.hourEnd != null ? o.hourEnd : 21;
    var types = o.types || { reunion: typeName('reunion', true), auditoria: typeName('auditoria', true), mantto: typeName('mantto', true), paro: typeName('paro', true), capac: typeName('capac', true) };
    var on = {}; Object.keys(types).forEach(function (k) { on[k] = true; });
    var today = new Date(); today.setHours(0, 0, 0, 0);
    var cur = o.date ? toDate(o.date) : new Date(today); cur.setHours(0, 0, 0, 0);
    var view = o.view || 'week', events = [], nid = 1;
    function norm(e) {
      var x = {}; for (var k in e) x[k] = e[k];
      x.start = toDate(e.start); x.end = toDate(e.end || e.start);
      if (x.id == null) x.id = 'vm-ev-' + (nid++);
      if (!x.type || !types[x.type]) x.type = x.type || Object.keys(types)[0];
      return x;
    }
    (o.events || []).forEach(function (e) { events.push(norm(e)); });

    // Estructura (la misma que en la guía)
    host = get(host); host.classList.add('vm-agenda');
    var side = make('aside', { 'class': 'vm-agenda-side' });
    var newBtn = make('button', { 'class': 'vm-btn vm-btn-primary', type: 'button' }); newBtn.append(icon('plus', 18), doc.createTextNode(t('create')));
    var miniHost = make('div');
    var cals = make('fieldset', { 'class': 'vm-agenda-cals' }); cals.appendChild(make('legend', null, t('cals')));
    Object.keys(types).forEach(function (k) {
      var lb = make('label', { 'class': 'vm-check', style: '--c:var(' + (COLOR[k] || '--vm-action') + ')' });
      var cb = make('input', { type: 'checkbox', value: k }); cb.checked = true;
      cb.addEventListener('change', function () { on[k] = cb.checked; render(); });
      lb.append(cb, doc.createTextNode(types[k])); cals.appendChild(lb);
    });
    side.append(newBtn, miniHost, cals);
    var main = make('div', { 'class': 'vm-agenda-main', role: 'region', 'aria-label': t('calendar') });
    var bar = make('div', { 'class': 'vm-agenda-bar' });
    var todayBtn = make('button', { 'class': 'vm-btn vm-btn-secondary vm-btn-sm', type: 'button' }, t('today'));
    var prev = make('button', { 'class': 'vm-btn vm-btn-ghost vm-btn-icon vm-btn-sm', type: 'button', 'aria-label': t('prev') }); prev.appendChild(icon('chevron-left', 18));
    var next = make('button', { 'class': 'vm-btn vm-btn-ghost vm-btn-icon vm-btn-sm', type: 'button', 'aria-label': t('next') }); next.appendChild(icon('chevron-right', 18));
    var titleEl = make('span', { 'class': 'vm-agenda-title', 'aria-live': 'polite' });
    var seg = make('div', { 'class': 'vm-segment', role: 'group', 'aria-label': t('view') });
    [['day', t('day')], ['week', t('week')], ['month', t('month')]].forEach(function (v) {
      var b = make('button', { type: 'button', 'aria-pressed': String(v[0] === view), 'data-view': v[0] }, v[1]);
      b.addEventListener('click', function () { setView(v[0]); });
      seg.appendChild(b);
    });
    bar.append(todayBtn, prev, next, titleEl, seg);
    var body = make('div');
    main.append(bar, body);
    host.replaceChildren(side, main);

    function hhPx() { return doc.body.classList.contains('vm-planta') ? 64 : 48; }
    function vis(e) { return on[e.type] !== false; }
    function onDay(e, d) { var a = new Date(d), b = addDays(d, 1); return e.start < b && e.end > a; }
    // Nombre accesible: primero lo que se ve en el botón, luego el resto del detalle (WCAG 2.5.3)
    function label(btn, e) {
      // Espacios reales entre título, hora y lugar: no cambian lo que se ve y el texto visible queda legible ("semanal 10:00", no "semanal10:00")
      Array.prototype.slice.call(btn.children, 1).forEach(function (x) { btn.insertBefore(doc.createTextNode(' '), x); });
      var seen = Array.prototype.map.call(btn.children, function (x) { return x.textContent.trim(); }).filter(Boolean);
      var rest = [longDay(e.start)];
      if (e.allDay) rest.push(t('allDayLc')); else if (seen.join(' ').indexOf(tm(e.start)) < 0 || seen.join(' ').indexOf(tm(e.end)) < 0) rest.push(t('from', { a: tm(e.start), b: tm(e.end) }));
      if (e.place && seen.indexOf(e.place) < 0) rest.push(e.place);
      btn.setAttribute('aria-label', seen.join(' ') + ', ' + rest.join(', '));
    }
    function mkEv(e, cls) {
      var b = make('button', { type: 'button', 'class': 'vm-ev vm-ev-' + e.type + (cls ? ' ' + cls : '') });
      b.addEventListener('click', function (x) { x.stopPropagation(); emit('eventclick', e, b); if (o.onEventClick) o.onEventClick(e, b); });
      return b;
    }
    function setTitle() {
      var s;
      if (view === 'month') s = lang() === 'es' ? cap(monthName(cur)) + ' ' + cur.getFullYear() : fmt({ month: 'long', year: 'numeric' }, cur);
      else if (view === 'day') s = lang() === 'es' ? cap(longDay(cur)) + ' de ' + cur.getFullYear() : fmt({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }, cur);
      else {
        var a = mon(cur), b = addDays(a, 6);
        s = a.getMonth() === b.getMonth() ? a.getDate() + ' – ' + b.getDate() + ' ' + shortMonth(b) + ' ' + b.getFullYear()
          : a.getDate() + ' ' + shortMonth(a) + ' – ' + b.getDate() + ' ' + shortMonth(b) + ' ' + b.getFullYear();
      }
      titleEl.textContent = s;
    }
    function create(day, startMin, endMin, from) {
      var a = new Date(day); a.setHours(0, 0, 0, 0); a.setMinutes(startMin);
      var b = new Date(day); b.setHours(0, 0, 0, 0); b.setMinutes(endMin);
      emit('create', { start: a, end: b, date: day, startMin: startMin, endMin: endMin });
      if (o.onCreate) o.onCreate(a, b, from, { date: day, start: startMin, end: endMin });
    }
    function renderDays(n) {
      var start = n === 7 ? mon(cur) : new Date(cur), hh = hhPx();
      var wrap = make('div'); wrap.style.setProperty('--days', n); wrap.style.setProperty('--hh', hh + 'px');
      var head = make('div', { 'class': 'vm-week-head' }); head.appendChild(make('div'));
      var all = make('div', { 'class': 'vm-allday' }); all.appendChild(make('div', null, t('allDay')));
      var scroll = make('div', { 'class': 'vm-week-scroll' });
      var grid = make('div', { 'class': 'vm-week-grid' });
      var hours = make('div', { 'class': 'vm-hours' });
      for (var h = H0; h < H1; h++) { var r = make('div'); r.appendChild(make('span', null, pad2(h) + ':00')); hours.appendChild(r); }
      grid.appendChild(hours);
      for (var i = 0; i < n; i++) {
        var d = addDays(start, i), isT = sameDay(d, today);
        var hd = make('div', isT ? { 'class': 'is-today' } : null);
        hd.append(make('span', null, shortDay(d)), make('br'), make('b', null, d.getDate()));
        if (n === 7) { hd.style.cursor = 'pointer'; (function (day) { hd.addEventListener('click', function () { cur = day; setView('day'); }); })(d); }
        head.appendChild(hd);
        var ac = make('div');
        events.filter(function (e) { return e.allDay && vis(e) && onDay(e, d); }).forEach(function (e) {
          var p = mkEv(e, 'vm-ev-pill'); p.appendChild(make('b', null, e.title)); ac.appendChild(p); label(p, e);
        });
        all.appendChild(ac);
        var col = make('div', { 'class': 'vm-daycol' + (isT ? ' is-today' : '') }); col.style.height = ((H1 - H0) * hh) + 'px';
        var list = events.filter(function (e) { return !e.allDay && vis(e) && onDay(e, d); }).sort(function (a, b) { return a.start - b.start || (b.end - b.start) - (a.end - a.start); });
        // Los que se enciman se acomodan lado a lado
        var cols = [], cluster = [], cEnd = 0, laid = [];
        var flush = function () { cluster.forEach(function (w) { w.n = cols.length; }); cluster = []; cols = []; };
        list.forEach(function (e) {
          if (cluster.length && e.start >= cEnd) { flush(); cEnd = 0; }
          var w = { e: e, col: -1 };
          for (var k = 0; k < cols.length; k++) { if (cols[k] <= e.start) { cols[k] = e.end; w.col = k; break; } }
          if (w.col < 0) { w.col = cols.length; cols.push(e.end); }
          cluster.push(w); laid.push(w); cEnd = Math.max(cEnd, +e.end);
        });
        flush();
        laid.forEach(function (w) {
          var e = w.e, sm = e.start.getHours() * 60 + e.start.getMinutes(), em = e.end.getHours() * 60 + e.end.getMinutes(), dur = em - sm;
          var b = mkEv(e, dur <= 30 ? ('is-short' + (n === 7 ? ' is-narrow' : '')) : '');
          b.style.top = ((sm - H0 * 60) / 60 * hh + 1) + 'px';
          b.style.height = Math.max(dur / 60 * hh - 3, 20) + 'px';
          b.style.left = 'calc(' + (w.col / w.n * 100) + '% + 2px)';
          b.style.width = 'calc(' + (100 / w.n) + '% - 5px)';
          b.appendChild(make('b', null, e.title));
          b.appendChild(make('small', null, tm(e.start) + ' – ' + tm(e.end)));
          if (e.place && dur >= 60) b.appendChild(make('small', null, e.place));
          col.appendChild(b); label(b, e);
        });
        if (isT) {
          var now = new Date(), nm = now.getHours() * 60 + now.getMinutes();
          if (nm >= H0 * 60 && nm <= H1 * 60) { var ln = make('div', { 'class': 'vm-now' }); ln.style.top = ((nm - H0 * 60) / 60 * hh) + 'px'; col.appendChild(ln); }
        }
        (function (day, c) {
          c.addEventListener('click', function (x) {
            var y = x.clientY - c.getBoundingClientRect().top, mins = H0 * 60 + Math.floor(y / hh * 2) * 30;
            create(day, mins, mins + 60, newBtn);
          });
        })(d, col);
        grid.appendChild(col);
      }
      scroll.appendChild(grid);
      wrap.append(head, all, scroll);
      body.appendChild(wrap);
      scroll.scrollTop = (7 - H0) * hh - 6;   // al abrir se ve desde las 7:00
    }
    function renderMonth() {
      var g = make('div', { 'class': 'vm-month' });
      var m0 = mon(new Date(2026, 9, 26));
      for (var i = 0; i < 7; i++) g.appendChild(make('div', { 'class': 'vm-month-h' }, shortDay(addDays(m0, i)).replace(/\.$/, '')));
      var first = new Date(cur.getFullYear(), cur.getMonth(), 1), st = mon(first);
      for (var j = 0; j < 42; j++) {
        var d = addDays(st, j);
        var c = make('div', { 'class': 'vm-month-c' + (d.getMonth() !== cur.getMonth() ? ' is-out' : '') + (sameDay(d, today) ? ' is-today' : '') });
        c.appendChild(make('span', { 'class': 'd' }, d.getDate()));
        var list = events.filter(function (e) { return vis(e) && onDay(e, d); }).sort(function (a, b) { return (b.allDay ? 1 : 0) - (a.allDay ? 1 : 0) || a.start - b.start; });
        list.slice(0, 3).forEach(function (e) {
          var p = mkEv(e, 'vm-ev-pill');
          if (!e.allDay) p.appendChild(make('small', null, tm(e.start)));
          var bt = make('b', null, e.title); bt.style.overflow = 'hidden'; bt.style.textOverflow = 'ellipsis'; p.appendChild(bt);
          c.appendChild(p); label(p, e);
        });
        if (list.length > 3) c.appendChild(make('span', { 'class': 'vm-month-more' }, t('more', { n: list.length - 3 })));
        (function (day) { c.addEventListener('click', function () { cur = day; setView('day'); }); })(d);
        g.appendChild(c);
      }
      body.appendChild(g);
    }
    var mini = window.VmCalendar ? window.VmCalendar(miniHost, { selected: cur, events: events.map(function (e) { return iso(e.start); }), onSelect: function (d) { cur = d; render(); } }) : null;
    var lastRange = '';
    function range() {
      var a, b;
      if (view === 'month') { a = mon(new Date(cur.getFullYear(), cur.getMonth(), 1)); b = addDays(a, 42); }
      else if (view === 'week') { a = mon(cur); b = addDays(a, 7); }
      else { a = new Date(cur); b = addDays(a, 1); }
      return { desde: a, hasta: b, view: view };
    }
    function render() {
      body.replaceChildren(); setTitle();
      Array.prototype.forEach.call(seg.children, function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-view') === view)); });
      if (view === 'month') renderMonth(); else renderDays(view === 'week' ? 7 : 1);
      var r = range(), key = iso(r.desde) + view;
      if (key !== lastRange) { lastRange = key; emit('range', r); }
    }
    function syncMini() { if (mini) { mini.setEvents(events.map(function (e) { return iso(e.start); })); mini.set(cur); } }
    function setView(v) { view = v; render(); if (mini) mini.set(cur); }
    function emit(name, a, b) {
      (handlers[name] || []).forEach(function (fn) { fn(a, b); });
      host.dispatchEvent(new CustomEvent('vm:agenda-' + name, { bubbles: true, detail: { data: a, el: b } }));
    }
    prev.addEventListener('click', function () { cur = view === 'month' ? new Date(cur.getFullYear(), cur.getMonth() - 1, 1) : addDays(cur, view === 'week' ? -7 : -1); render(); if (mini) mini.set(cur); });
    next.addEventListener('click', function () { cur = view === 'month' ? new Date(cur.getFullYear(), cur.getMonth() + 1, 1) : addDays(cur, view === 'week' ? 7 : 1); render(); if (mini) mini.set(cur); });
    todayBtn.addEventListener('click', function () { cur = new Date(today); render(); if (mini) mini.set(cur); });
    newBtn.addEventListener('click', function () {
      var now = new Date(), base = view === 'month' ? today : cur, s = Math.min(20 * 60, (now.getHours() + 1) * 60);
      create(base, s, s + 60, newBtn);
    });
    var rerender = function () { if (host.isConnected) render(); };
    doc.addEventListener('vm:planta', rerender);   // en Modo planta las horas son más altas

    this.on = function (name, fn) { (handlers[name] = handlers[name] || []).push(fn); if (name === 'range') fn(range()); return self; };
    this.add = function (e, go) { var x = norm(e); events.push(x); if (go) { cur = new Date(x.start); cur.setHours(0, 0, 0, 0); if (view === 'month') view = 'week'; } render(); syncMini(); return x; };
    this.remove = function (id) { events = events.filter(function (e) { return e.id !== id && e !== id; }); render(); syncMini(); };
    this.setEvents = function (list) { events = (list || []).map(norm); render(); syncMini(); };
    this.events = function () { return events.slice(); };
    this.setView = setView;
    this.go = function (d) { cur = toDate(d); cur.setHours(0, 0, 0, 0); render(); if (mini) mini.set(cur); };
    this.refresh = render;
    this.el = host;
    render();
  }

  window.VmAgenda = {
    init: function (el, o) { var a = new Agenda(el, o); get(el).__vmAgenda = a; return a; },
    get: function (el) { el = get(el); return el ? el.__vmAgenda : null; },
    typeName: typeName
  };
})();
