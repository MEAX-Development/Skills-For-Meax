/*!
 * VIMO v1.0 · vimo-charts.js · gráficas con ApexCharts 4.7.0 (MIT). No actualizar a 5.x: cambia a licencia dual.
 * Fuente de verdad: docs/vimo-guia-componentes.html, sección Gráficas.
 *
 *   <script src="/vimo/lib/apexcharts/4.7.0/apexcharts.min.js"></script>
 *   <script src="/vimo/vimo-charts.js"></script>
 *
 *   VmChart.create(el, {
 *     type: 'line',            // line | area | column | bar | stacked | donut | radialBar
 *     categories: ['S37', …],  // eje X (en donut: nombres de las rebanadas)
 *     series: [{ name, data }],// en donut: arreglo de números
 *     unit: ' pzs/h',          // sufijo en tooltip y etiquetas
 *     status: true,            // verde / ámbar / rojo contra una meta: goal (90) y risk (goal − 10)
 *     total: 42,               // donut: número del centro (si no, la suma)
 *     height: 290,             // alto en px
 *     options: { … }           // cualquier opción nativa de ApexCharts, se mezcla al final
 *   })
 *   VmChart.update(el, series, categorias) · VmChart.destroy(el) · VmChart.sparkline(el, datos, { unit })
 *
 * Las opciones son JSON puro: Blazor las pasa por interop con JS.InvokeVoidAsync("VmChart.create", el, opciones).
 * Cada gráfica se dibuja al aparecer en pantalla y se actualiza sola con el tema oscuro y el Modo planta.
 */
(function () {
  'use strict';
  var doc = document, root = doc.documentElement;
  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var OTHERS = { es: 'Otros', en: 'Other', ja: 'その他' };
  var GOAL = { es: 'Meta {v}', en: 'Goal {v}', ja: '目標 {v}' };
  var TOTAL = { es: 'Total', en: 'Total', ja: '合計' };
  var NOLIB = { es: 'No se pudo cargar ApexCharts. Revisa la conexión o la ruta de la librería.', en: 'ApexCharts could not be loaded. Check the connection or the library path.', ja: 'ApexCharts を読み込めませんでした。接続またはライブラリのパスを確認してください。' };
  var LOCALE = { es: 'es-MX', en: 'en-US', ja: 'ja-JP' };

  function lang() { var l = (root.getAttribute('lang') || 'es').slice(0, 2).toLowerCase(); return LOCALE[l] ? l : 'es'; }
  function get(el) { return typeof el === 'string' ? (doc.getElementById(el.replace(/^#/, '')) || doc.querySelector(el)) : el; }
  function cssv(n) { return getComputedStyle(root).getPropertyValue(n).trim(); }
  function isObj(o) { return o && typeof o === 'object' && !Array.isArray(o); }
  function merge(a, b) {
    var out = {}, k;
    for (k in a) out[k] = a[k];
    for (k in b) out[k] = (isObj(a[k]) && isObj(b[k])) ? merge(a[k], b[k]) : b[k];
    return out;
  }
  function isDark() { var t = root.getAttribute('data-theme'); if (t) return t === 'dark'; return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches); }
  // Orden validado para daltonismo (skill de visualización, 2026-11-19): azul, verde, naranja, rosa, ámbar, turquesa.
  // Los tokens conservan su tono (--vm-chart-2 es el naranja); aquí solo cambia el orden en que se usan.
  var ORDEN = [1, 6, 2, 5, 4, 3];
  function palette() { return ORDEN.map(function (i) { return cssv('--vm-chart-' + i); }); }
  function isPlanta() { return doc.body.classList.contains('vm-planta'); }
  // Mezcla un color (#rgb, #rrggbb o rgb()) con blanco: t = 0 igual, 1 blanco
  function lighten(c, t) {
    var m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(c), v;
    if (m) { var h = m[1].length === 3 ? m[1].replace(/./g, '$&$&') : m[1]; v = [0, 2, 4].map(function (i) { return parseInt(h.substr(i, 2), 16); }); }
    else if ((m = /rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/i.exec(c))) v = [+m[1], +m[2], +m[3]];
    else return c;
    return '#' + v.map(function (x) { return Math.round(x + (255 - x) * t).toString(16).padStart(2, '0'); }).join('');
  }
  // Degradado de barras y columnas: de su color a uno más claro hacia la punta (la primera serie termina en --vm-fill-grad-end,
  // igual que las barras de progreso). En Modo planta, color sólido.
  function gradFill(dir, colors) {
    if (isPlanta()) return { type: 'solid', opacity: 1 };
    var t = isDark() ? 0.35 : 0.4, first = cssv('--vm-fill-grad-end');
    return { type: 'gradient', gradient: { type: dir, shadeIntensity: 0, inverseColors: dir === 'vertical', opacityFrom: 1, opacityTo: 1, stops: [0, 100],
             gradientToColors: colors.map(function (c, i) { return i === 0 && first && c === cssv('--vm-chart-1') ? first : lighten(c, t); }) } };
  }
  function num(v) { return Number(v).toLocaleString(LOCALE[lang()]); }

  // Tema de VIMO: fuente, colores y movimiento desde los tokens (igual que la guía)
  function baseOptions() {
    var fs = doc.body.classList.contains('vm-planta') ? '15px' : '13px';
    return {
      chart: { fontFamily: cssv('--vm-font'), foreColor: cssv('--vm-text-muted'), background: 'transparent',
               toolbar: { show: false }, zoom: { enabled: false }, parentHeightOffset: 0,
               animations: { enabled: !reduceMotion, speed: 900, animateGradually: { enabled: true, delay: 110 }, dynamicAnimation: { enabled: true, speed: 350 } } },
      theme: { mode: isDark() ? 'dark' : 'light' },
      colors: palette(),
      grid: { borderColor: cssv('--vm-border'), strokeDashArray: 4, padding: { left: 8, right: 8 } },
      dataLabels: { enabled: false },
      stroke: { show: false, width: 0 },
      fill: { opacity: 1 },
      legend: { fontSize: fs, labels: { colors: cssv('--vm-text-2') }, markers: { size: 6 }, itemMargin: { horizontal: 10 } },
      xaxis: { labels: { style: { fontSize: fs } }, axisBorder: { color: cssv('--vm-border') }, axisTicks: { color: cssv('--vm-border') } },
      yaxis: { labels: { style: { fontSize: fs } } },
      tooltip: { theme: isDark() ? 'dark' : 'light', style: { fontSize: fs } },
      states: { hover: { filter: { type: 'darken', value: 0.9 } } }
    };
  }
  var CAT_LABELS = { rotate: 0, trim: false, hideOverlappingLabels: false, style: { fontSize: '12px' } };

  // Opciones de cada tipo, con los mismos valores que las gráficas de la guía
  function typeOptions(o) {
    var type = o.type || 'line', unit = o.unit || '', single = Array.isArray(o.series) && o.series.length === 1 && isObj(o.series[0]);
    var withUnit = function (v) { return v + unit; };
    var c = { chart: { type: type, height: o.height || (type === 'line' || type === 'area' ? 290 : (type === 'donut' ? 280 : 270)) }, series: o.series || [] };
    if (o.categories && type !== 'donut' && type !== 'radialBar') c.xaxis = { categories: o.categories };
    if (type === 'line' || type === 'area') {
      c.yaxis = { labels: { formatter: num } };
      c.stroke = { show: true, width: 3, curve: 'smooth', lineCap: 'round' };
      c.markers = { size: 0, hover: { size: 5 } };
      c.tooltip = { y: { formatter: function (v) { return num(v) + unit; } } };
      c.legend = single ? { show: false } : { position: 'top', horizontalAlign: 'left' };
      // Área: relleno degradado del color de la serie, más fuerte junto a la línea y casi transparente abajo (2026-12-14)
      if (type === 'area') c.fill = { type: 'gradient', gradient: { shadeIntensity: 0, opacityFrom: isDark() ? 0.35 : 0.45, opacityTo: 0.03, stops: [0, 100] } };
    } else if (o.status) {
      // Gráfica de estado: cada barra verde, ámbar o roja según la meta
      var goal = o.goal != null ? +o.goal : 90, risk = o.risk != null ? +o.risk : goal - 10;
      var vals = (o.series[0] && o.series[0].data) || [];
      c.chart.type = 'bar';
      c.colors = vals.map(function (v) { return v >= goal ? cssv('--vm-success') : (v >= risk ? cssv('--vm-warning') : cssv('--vm-danger')); });
      c.xaxis = merge(c.xaxis || {}, { labels: CAT_LABELS });
      c.yaxis = { min: 0, max: o.max != null ? o.max : 100, tickAmount: 5, labels: { formatter: withUnit } };
      c.plotOptions = { bar: { distributed: true, columnWidth: '46%', borderRadius: 8, borderRadiusApplication: 'end', dataLabels: { position: 'top' } } };
      c.dataLabels = { enabled: true, offsetY: 10, formatter: withUnit, style: { colors: [cssv('--vm-on-fill')], fontWeight: 700 } };
      c.annotations = { yaxis: [{ y: goal, borderColor: cssv('--vm-text'), strokeDashArray: 5,
        label: { text: (GOAL[lang()] || GOAL.es).replace('{v}', goal + unit), position: 'right', textAnchor: 'end', offsetY: -4, borderWidth: 0,
                 style: { background: cssv('--vm-surface'), color: cssv('--vm-text'), fontWeight: 600 } } }] };
      c.tooltip = { y: { formatter: withUnit } };
      c.legend = { show: false };
    } else if (type === 'column' || type === 'stacked') {
      c.chart.type = 'bar';
      c.xaxis = merge(c.xaxis || {}, { labels: CAT_LABELS });
      c.yaxis = { tickAmount: 4, labels: { formatter: function (v) { return Math.round(v); } } };
      c.plotOptions = { bar: { columnWidth: '46%', borderRadius: 8, borderRadiusApplication: 'end' } };
      if (type === 'stacked') { c.chart.stacked = true; c.plotOptions.bar.borderRadiusWhenStacked = 'last'; }
      c.fill = gradFill('vertical', (o.options && o.options.colors) || palette());
      if (unit) c.tooltip = { y: { formatter: withUnit } };
      c.legend = single ? { show: false } : { position: 'top', horizontalAlign: 'left' };
    } else if (type === 'bar') {
      c.plotOptions = { bar: { horizontal: true, barHeight: '52%', borderRadius: 8, borderRadiusApplication: 'end', dataLabels: { position: 'top' } } };
      c.yaxis = { labels: { maxWidth: 170 } };
      c.xaxis = merge(c.xaxis || {}, { min: 0, tickAmount: 4 });
      c.dataLabels = { enabled: true, formatter: withUnit, offsetX: 34, style: { colors: [cssv('--vm-text')], fontWeight: 600 } };
      c.fill = gradFill('horizontal', (o.options && o.options.colors) || palette());
      c.tooltip = { y: { formatter: withUnit } };
      c.legend = { show: false };
    } else if (type === 'donut') {
      var labels = o.categories || o.labels || [], series = (o.series || []).slice();
      // Máximo 3 rebanadas + "Otros": lo demás se suma en "Otros"
      var max = o.maxSlices || 4, others = OTHERS[lang()] || OTHERS.es;
      if (labels.length > max) {
        var pairs = labels.map(function (l, i) { return { l: l, v: series[i] }; }), keep = pairs.slice(0, max - 1), rest = pairs.slice(max - 1);
        labels = keep.map(function (p) { return p.l; }).concat(others);
        series = keep.map(function (p) { return p.v; }).concat(rest.reduce(function (s, p) { return s + p.v; }, 0));
      }
      var cols = palette().slice(0, labels.length);
      if (labels.length && /^(otros|other|others|その他)$/i.test(labels[labels.length - 1])) cols[labels.length - 1] = cssv('--vm-border-strong');
      var total = o.total != null ? o.total : series.reduce(function (s, v) { return s + v; }, 0);
      c.series = series; c.labels = labels; c.colors = cols;
      c.stroke = { show: true, width: 2, colors: [cssv('--vm-surface')] };
      c.plotOptions = { pie: { donut: { size: '68%', labels: { show: true,
        value: { color: cssv('--vm-text'), fontSize: '22px', fontWeight: 700, formatter: function (v) { return v + unit; } },
        name: { color: cssv('--vm-text-muted') },
        total: { show: true, label: TOTAL[lang()] || TOTAL.es, color: cssv('--vm-text-muted'), formatter: function () { return typeof total === 'number' ? num(total) : String(total); } } } } } };
      c.legend = { position: 'bottom' };
      c.tooltip = { y: { formatter: withUnit } };
    } else if (type === 'radialBar') {
      c.labels = o.categories || o.labels || [];
      c.stroke = { lineCap: 'round' };
      c.plotOptions = { radialBar: { dataLabels: { value: { color: cssv('--vm-text'), fontWeight: 700, formatter: function (v) { return num(+v) + (unit || ' %'); } }, name: { color: cssv('--vm-text-muted') } } } };
    }
    return c;
  }

  var io = null;
  function draw(el) {
    var st = el.__vmChart; if (!st || st.chart) return;
    st.chart = new ApexCharts(el, st.build());
    st.chart.render();
  }
  function observe(el) {
    if (!('IntersectionObserver' in window)) { draw(el); return; }
    if (!io) io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); draw(e.target); } }); }, { threshold: 0.3 });
    io.observe(el);
  }
  var all = [];
  function refresh() { all.forEach(function (el) { var st = el.__vmChart; if (st && st.chart) st.chart.updateOptions(st.build(), false, false); }); }
  doc.addEventListener('vm:theme', refresh);
  doc.addEventListener('vm:planta', refresh);
  if (window.matchMedia) { var mq = window.matchMedia('(prefers-color-scheme: dark)'); if (mq.addEventListener) mq.addEventListener('change', refresh); }

  var VmChart = {
    create: function (el, o) {
      el = get(el); if (!el) return null;
      o = o || {};
      if (!window.ApexCharts) {
        var p = doc.createElement('p'); p.className = 'vm-hint'; p.style.padding = '24px 0'; p.textContent = NOLIB[lang()] || NOLIB.es;
        el.replaceChildren(p); return null;
      }
      VmChart.destroy(el);
      if (!el.classList.contains('vm-chart')) el.classList.add('vm-chart');
      el.__vmChart = { o: o, chart: null, build: function () { return merge(merge(baseOptions(), typeOptions(el.__vmChart.o)), el.__vmChart.o.options || {}); } };
      if (all.indexOf(el) < 0) all.push(el);
      observe(el);
      return el.__vmChart;
    },
    // Cambia los datos sin volver a crear la gráfica
    update: function (el, series, categories) {
      el = get(el); var st = el && el.__vmChart; if (!st) return;
      st.o = merge(st.o, {}); st.o.series = series; if (categories) st.o.categories = categories;
      if (!st.chart) return;
      st.chart.updateOptions(st.build(), false, true);
    },
    destroy: function (el) {
      el = get(el); var st = el && el.__vmChart; if (!st) return;
      if (io) io.unobserve(el);
      if (st.chart) st.chart.destroy();
      el.__vmChart = null; all = all.filter(function (x) { return x !== el; });
    },
    // Minigráfica para tarjetas KPI (por aprobar: la guía no la dibuja; viene de la versión anterior)
    sparkline: function (el, data, o) {
      o = o || {};
      return VmChart.create(el, { type: 'area', series: [{ name: o.name || '', data: data }], unit: o.unit, height: o.height || 44,
        options: merge({ chart: { sparkline: { enabled: true }, animations: { animateGradually: { enabled: false } } }, stroke: { width: 2, curve: 'straight' },
                         tooltip: { x: { show: false }, marker: { show: false } } }, o.options || {}) });
    },
    chart: function (el) { el = get(el); return el && el.__vmChart ? el.__vmChart.chart : null; },
    refresh: refresh,
    palette: palette,
    format: num
  };
  window.VmChart = VmChart;
})();
