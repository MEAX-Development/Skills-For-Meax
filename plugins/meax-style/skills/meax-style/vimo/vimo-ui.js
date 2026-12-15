/*!
 * VIMO v1.0 · vimo-ui.js
 * Fuente de verdad: docs/vimo-guia-componentes.html. Sin dependencias; usa Lucide si está cargado.
 *
 *   VmIcon(nombre, tamaño, attrs)           ícono Lucide como <svg>
 *   VmShell   .setNavMode('full'|'rail') .toggleNav() .openNav() .closeNav() .setTheme('light'|'dark'|'auto')
 *             .setPlanta(bool) .setLang('es'|'en'|'ja') .refrescar()   (Blazor: en OnAfterRenderAsync(firstRender) del layout)
 *             Eventos en document: vm:theme · vm:planta · vm:lang · vm:profile · vm:signout · vm:nav
 *   VmMenu(boton, { title, subtitle, label, items:[{ label, icon, kbd, href, onSelect, disabled, reason, danger, checked } | { group } | { sep }] })
 *   VmModal   .open(id, desde, detalle) .close(id, forzar)  ·  data-vm-modal-open="id" · data-vm-modal-close · data-vm-dirty-check · data-vm-static
 *   VmConfirm({ title, message, confirmText, cancelText, type:'danger'|'primary'|'success' }) → Promise<boolean>  ·  data-vm-confirm="mensaje"
 *   VmToast   .success(msg) .info(msg) .warning(msg) .danger(msg) .show({ type, message, action:{ label, onClick }, duration })
 *   VmCalendar(el, { selected, events, onSelect, onEscape })  ·  .vm-date[data-vm-datepicker]
 *   VmProgress.set(el, valor)  ·  data-vm-progress · data-vm-ring · data-vm-countup · data-vm-animate
 *   VmValidate .form(raíz) .field(el) .reset(raíz)  ·  data-vm-validate · data-vm-error-summary (resumen de errores arriba del formulario)
 *   VmKeypad  .init(el) .show(el, bool)  ·  .vm-keypad[data-vm-keypad="idCampo"] · data-vm-keypad-auto (solo en Modo planta) · [data-vm-keypad-toggle]
 *   VmPalette .open(texto) .close() .add([{ label, hint, icon, href, group, keywords, color, run, data }])  ·  Ctrl K · [data-vm-palette-open]
 *             · <script type="application/json" data-vm-palette>[…]</script> · evento vm:palette-select · VM_CONFIG.palette = false para no usarla
 *   VmDateRange .get(el) .set(el, desde, hasta)  ·  fieldset.vm-daterange[data-vm-daterange] › [data-vm-from] [data-vm-to] [data-vm-preset] · evento vm:daterange
 *   VmEvents  .listen(dotNetRef, ['vm:signout', …]) → id · .stop(id)   (Blazor: [JSInvokable] OnVimoEvent(nombre, detalleJson))
 *   Acordeón  details.vm-accordion dentro de .vm-accordion-group[data-vm-accordion="single"]  ·  evento vm:accordion
 *   VmLoading .show(el, texto) .hide(el) .full(título, { text, progress }) .bar.start() .bar.done() .wrap(promesa, opciones)
 *   VmNet     .queue({ url, method, body, headers }) .pending() .isOnline() .simulate(sinRed)  ·  data-vm-needs-net · data-vm-sync
 *             Eventos: vm:offline · vm:online · vm:net-sent · vm:net-failed
 *   VmSession .start(minutos) .stop() .reset() .warn() .expire()   ·  VM_CONFIG.sessionMinutes
 *             Eventos: vm:session-warn · vm:session-keep · vm:session-expired · vm:session-renewed
 *   VmUI.init(raíz)   vuelve a enlazar contenido agregado después (se hace solo con un MutationObserver)
 *
 * Campos: data-vm-clear · data-vm-reveal · data-vm-count · .vm-number [data-vm-step] · .vm-range › output · .vm-picker
 *         [data-vm-tabs] · .vm-segment · notificaciones [data-vm-ntf] › .vm-ntf-panel
 *         (.vm-ntf-panel[data-vm-ntf-external]: la lista la dibuja la aplicación; VIMO solo avisa con vm:ntf-dismiss y vm:ntf-read)
 *
 * Configuración (antes de cargar este archivo):
 *   window.VM_CONFIG = { hubUrl, user:{ name, no, initials }, profileUrl, logoutUrl, loginUrl, languages:['es','en','ja'], lang (gana al guardado),
 *                        sessionMinutes, keepAliveUrl, reauth: function(contraseña){ return Promise<boolean>; } }
 *   window.VM_I18N = { es:{ clave:'texto' }, en:{…}, ja:{…} }   para cambiar textos
 */
(function () {
  'use strict';
  var doc = document, root = doc.documentElement;

  /* ============ Utilidades ============ */
  // VM_CONFIG; MV_CONFIG (MOVIT 3.1) se sigue aceptando mientras los sistemas se cambian.
  function cfg() { return window.VM_CONFIG || window.MV_CONFIG || {}; }
  function $(sel, ctx) { return (ctx || doc).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || doc).querySelectorAll(sel)); }
  function get(x) { return typeof x === 'string' ? (doc.getElementById(x) || $(x)) : x; }
  function fire(el, name, detail) { el.dispatchEvent(new CustomEvent(name, { bubbles: true, detail: detail == null ? null : detail })); }
  // Preferencias (vm.theme, vm.planta, vm.navmode, vm.lang). En MOVIT 3.1 se llamaron mv.*: la primera vez se pasan a vm.*
  function store(k, v) {
    try {
      if (v === undefined) {
        var x = localStorage.getItem(k);
        if (x === null && k.indexOf('vm.') === 0) {
          var viejo = 'mv.' + k.slice(3); x = localStorage.getItem(viejo);
          if (x !== null) { localStorage.setItem(k, x); localStorage.removeItem(viejo); }
        }
        return x;
      }
      if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v);
      if (k.indexOf('vm.') === 0) localStorage.removeItem('mv.' + k.slice(3));   // la clave de MOVIT 3.1 ya no se usa
    } catch (e) { return null; }
  }
  function mq(q) { return !!(window.matchMedia && window.matchMedia(q).matches); }
  function reduceMotion() { return mq('(prefers-reduced-motion: reduce)'); }
  function pad2(n) { return String(n).padStart(2, '0'); }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function make(tag, attrs, text) {
    var el = doc.createElement(tag);
    if (attrs) for (var k in attrs) { if (attrs[k] == null || attrs[k] === false) continue; if (k === 'class') el.className = attrs[k]; else el.setAttribute(k, attrs[k] === true ? '' : attrs[k]); }
    if (text != null) el.textContent = text;
    return el;
  }
  var uid = 0;
  function newId(p) { uid++; return (p || 'vm') + '-' + Date.now().toString(36) + uid; }

  /* ============ Textos (es · en · ja) ============ */
  var STR = {
    es: {
      closeToast: 'Cerrar aviso', cancel: 'Cancelar', confirm: 'Confirmar', sure: '¿Estás seguro?', confirmTitle: '¿{v}?',
      discardTitle: '¿Descartar los cambios?', discardText: 'Lo que escribiste en esta ventana se perderá.', discardOk: 'Descartar cambios',
      prevMonth: 'Mes anterior', nextMonth: 'Mes siguiente', today: 'Hoy', withEvent: 'Con evento', hasEvent: ', con evento', pickDate: 'Elegir fecha',
      show: 'Mostrar contraseña', hide: 'Ocultar contraseña',
      req: 'Este campo es obligatorio.', pick: 'Elige una opción.', email: 'Escribe un correo válido, por ejemplo nombre@empresa.com.', url: 'Escribe una dirección web válida (https://…).',
      short: 'Escribe al menos {n} caracteres (llevas {c}).', long: 'Máximo {n} caracteres.', pattern: 'El formato no es válido.',
      min: 'El valor mínimo es {n}.', max: 'El valor máximo es {n}.', step: 'Usa múltiplos de {n}.', num: 'Escribe solo números.',
      loading: 'Cargando…', slow: 'Está tardando más de lo normal…', loadError: 'No se pudo cargar la información. Inténtalo de nuevo.', progress: 'Avance',
      toIcons: 'Mostrar solo íconos', expand: 'Mostrar el menú completo', openNav: 'Abrir menú', closeNav: 'Cerrar menú', more: 'Más', quick: 'Accesos rápidos',
      toLight: 'Cambiar a tema claro', toDark: 'Cambiar a tema oscuro', tipLight: 'Tema claro', tipDark: 'Tema oscuro',
      account: 'Cuenta de {n}', profile: 'Mi perfil', language: 'Idioma', signOut: 'Cerrar sesión', outTitle: '¿Cerrar sesión?', outText: 'Se cerrará tu sesión en este sistema y en VIMO en este equipo.',
      ntf: 'Notificaciones', ntfUnread: 'Notificaciones, {n} sin leer', ntfDismiss: 'Omitir notificación', ntfEmpty: 'Estás al día', ntfEmptySub: 'No tienes notificaciones.',
      palLabel: 'Paleta de comandos', palPh: 'Busca una pantalla, un sistema o una acción…', palGo: 'Ir a', palActions: 'Acciones', palEmpty: 'Sin resultados para «{q}»', palList: 'Resultados', palMove: 'para moverte', palOpen: 'para abrir', palClose: 'para cerrar', palSearchHere: 'Buscar en esta pantalla', plantOn: 'Activar Modo planta', plantOff: 'Desactivar Modo planta', navToggle: 'Mostrar u ocultar el menú lateral', rangeErr: 'La fecha final no puede ser anterior a la inicial.',
      esum1: 'Revisa 1 campo', esumN: 'Revisa {n} campos', keypad: 'Teclado numérico', kDel: 'Borrar', kNext: 'Siguiente',
      offTitle: 'Sin conexión.', offText: 'Puedes seguir capturando: se guarda en este equipo y se envía al reconectar.',
      onTitle: 'Conexión restablecida.', onSent1: 'Se envió 1 registro.', onSentN: 'Se enviaron {n} registros.', onNone: 'Todo está al día.',
      needsNet: 'Necesita conexión', pending1: '1 registro pendiente de enviar', pendingN: '{n} registros pendientes de enviar', synced: 'Todo enviado',
      sendFailed: 'No se pudieron enviar {n} registros. Se reintentarán al reconectar.',
      sessWarn: 'Tu sesión terminará en', sessWarnSr: '{n} minutos', sessKeep: 'Seguir conectado', sessOut: 'Cerrar sesión',
      sessTitle: 'Tu sesión terminó', sessText: 'Por seguridad cerramos tu sesión tras {n} minutos sin actividad. Lo que capturaste se guardó como borrador.',
      password: 'Contraseña', sessOther: 'Entrar con otro usuario', sessLogin: 'Volver a entrar', sessRenewed: 'Sesión renovada. Tu borrador sigue aquí',
      sessExtended: 'Sesión extendida {n} minutos', badPass: 'La contraseña no es correcta.'
    },
    en: {
      closeToast: 'Close notice', cancel: 'Cancel', confirm: 'Confirm', sure: 'Are you sure?', confirmTitle: '{v}?',
      discardTitle: 'Discard changes?', discardText: 'What you typed in this window will be lost.', discardOk: 'Discard changes',
      prevMonth: 'Previous month', nextMonth: 'Next month', today: 'Today', withEvent: 'Has event', hasEvent: ', has event', pickDate: 'Choose date',
      show: 'Show password', hide: 'Hide password',
      req: 'This field is required.', pick: 'Choose an option.', email: 'Enter a valid email, for example name@company.com.', url: 'Enter a valid web address (https://…).',
      short: 'Enter at least {n} characters (you have {c}).', long: 'Maximum {n} characters.', pattern: 'The format isn’t valid.',
      min: 'The minimum is {n}.', max: 'The maximum is {n}.', step: 'Use multiples of {n}.', num: 'Numbers only.',
      loading: 'Loading…', slow: 'This is taking longer than usual…', loadError: 'The information couldn’t be loaded. Please try again.', progress: 'Progress',
      toIcons: 'Show icons only', expand: 'Show full menu', openNav: 'Open menu', closeNav: 'Close menu', more: 'More', quick: 'Quick links',
      toLight: 'Switch to light theme', toDark: 'Switch to dark theme', tipLight: 'Light theme', tipDark: 'Dark theme',
      account: '{n}’s account', profile: 'My profile', language: 'Language', signOut: 'Sign out', outTitle: 'Sign out?', outText: 'You will be signed out of this system and VIMO on this device.',
      ntf: 'Notifications', ntfUnread: 'Notifications, {n} unread', ntfDismiss: 'Dismiss notification', ntfEmpty: 'You’re all caught up', ntfEmptySub: 'You have no notifications.',
      palLabel: 'Command palette', palPh: 'Search for a screen, a system or an action…', palGo: 'Go to', palActions: 'Actions', palEmpty: 'No results for “{q}”', palList: 'Results', palMove: 'to move', palOpen: 'to open', palClose: 'to close', palSearchHere: 'Search this screen', plantOn: 'Turn on Plant mode', plantOff: 'Turn off Plant mode', navToggle: 'Show or hide the side menu', rangeErr: 'The end date cannot be earlier than the start date.',
      esum1: 'Check 1 field', esumN: 'Check {n} fields', keypad: 'Numeric keypad', kDel: 'Delete', kNext: 'Next',
      offTitle: 'No connection.', offText: 'You can keep working: it’s saved on this device and sent when you reconnect.',
      onTitle: 'Connection restored.', onSent1: '1 record was sent.', onSentN: '{n} records were sent.', onNone: 'Everything is up to date.',
      needsNet: 'Needs a connection', pending1: '1 record waiting to be sent', pendingN: '{n} records waiting to be sent', synced: 'All sent',
      sendFailed: '{n} records couldn’t be sent. They will be retried when you reconnect.',
      sessWarn: 'Your session will end in', sessWarnSr: '{n} minutes', sessKeep: 'Stay signed in', sessOut: 'Sign out',
      sessTitle: 'Your session ended', sessText: 'For security we ended your session after {n} minutes of inactivity. What you entered was saved as a draft.',
      password: 'Password', sessOther: 'Sign in as another user', sessLogin: 'Sign in again', sessRenewed: 'Session renewed. Your draft is still here',
      sessExtended: 'Session extended {n} minutes', badPass: 'The password is incorrect.'
    },
    ja: {
      closeToast: '通知を閉じる', cancel: 'キャンセル', confirm: '確認', sure: 'よろしいですか？', confirmTitle: '{v}しますか？',
      discardTitle: '変更を破棄しますか？', discardText: 'このウィンドウで入力した内容は失われます。', discardOk: '変更を破棄',
      prevMonth: '前の月', nextMonth: '次の月', today: '今日', withEvent: '予定あり', hasEvent: '、予定あり', pickDate: '日付を選択',
      show: 'パスワードを表示', hide: 'パスワードを隠す',
      req: 'この項目は必須です。', pick: 'いずれかを選択してください。', email: '有効なメールアドレスを入力してください（例: name@company.com）。', url: '有効なURLを入力してください（https://…）。',
      short: '{n}文字以上入力してください（現在{c}文字）。', long: '最大{n}文字です。', pattern: '形式が正しくありません。',
      min: '最小値は{n}です。', max: '最大値は{n}です。', step: '{n}の倍数で入力してください。', num: '数字のみ入力してください。',
      loading: '読み込み中…', slow: '通常より時間がかかっています…', loadError: '情報を読み込めませんでした。もう一度お試しください。', progress: '進捗',
      toIcons: 'アイコンのみ表示', expand: 'メニューをすべて表示', openNav: 'メニューを開く', closeNav: 'メニューを閉じる', more: 'その他', quick: 'クイックアクセス',
      toLight: 'ライトテーマに切り替え', toDark: 'ダークテーマに切り替え', tipLight: 'ライトテーマ', tipDark: 'ダークテーマ',
      account: '{n}さんのアカウント', profile: 'マイプロフィール', language: '言語', signOut: 'サインアウト', outTitle: 'サインアウトしますか？', outText: 'この端末のこのシステムと VIMO からサインアウトします。',
      ntf: '通知', ntfUnread: '通知、未読{n}件', ntfDismiss: '通知を非表示', ntfEmpty: 'すべて確認済みです', ntfEmptySub: '通知はありません。',
      palLabel: 'コマンドパレット', palPh: '画面・システム・操作を検索…', palGo: '移動', palActions: '操作', palEmpty: '「{q}」の結果はありません', palList: '検索結果', palMove: '移動', palOpen: '開く', palClose: '閉じる', palSearchHere: 'この画面を検索', plantOn: '工場モードをオンにする', plantOff: '工場モードをオフにする', navToggle: 'サイドメニューの表示を切り替える', rangeErr: '終了日を開始日より前にすることはできません。',
      esum1: '1 件の入力を確認してください', esumN: '{n} 件の入力を確認してください', keypad: 'テンキー', kDel: '削除', kNext: '次へ',
      offTitle: 'オフラインです。', offText: '入力は続けられます。この端末に保存し、再接続時に送信します。',
      onTitle: '接続が回復しました。', onSent1: '1件のレコードを送信しました。', onSentN: '{n}件のレコードを送信しました。', onNone: 'すべて最新です。',
      needsNet: '接続が必要です', pending1: '未送信のレコード 1件', pendingN: '未送信のレコード {n}件', synced: 'すべて送信済み',
      sendFailed: '{n}件のレコードを送信できませんでした。再接続時に再試行します。',
      sessWarn: 'セッション終了まで', sessWarnSr: '{n}分', sessKeep: 'ログインを続ける', sessOut: 'サインアウト',
      sessTitle: 'セッションが終了しました', sessText: 'セキュリティのため、{n}分間操作がなかったのでセッションを終了しました。入力内容は下書きとして保存されています。',
      password: 'パスワード', sessOther: '別のユーザーでサインイン', sessLogin: '再度サインイン', sessRenewed: 'セッションを更新しました。下書きはそのままです',
      sessExtended: 'セッションを{n}分延長しました', badPass: 'パスワードが正しくありません。'
    }
  };
  var LANGS = { es: 'Español', en: 'English', ja: '日本語' };
  var LOCALE = { es: 'es-MX', en: 'en-US', ja: 'ja-JP' };
  function lang() { var l = (root.getAttribute('lang') || 'es').slice(0, 2).toLowerCase(); return STR[l] ? l : 'es'; }
  function t(k, v) {
    var custom = (window.VM_I18N && window.VM_I18N[lang()]) || {};
    var s = custom[k] != null ? custom[k] : (STR[lang()][k] != null ? STR[lang()][k] : STR.es[k]);
    if (v) Object.keys(v).forEach(function (x) { s = String(s).split('{' + x + '}').join(v[x]); });
    return s;
  }

  /* ============ Íconos (VmIcon) ============ */
  function pascal(n) { return n.split('-').map(function (p) { return p.charAt(0).toUpperCase() + p.slice(1); }).join(''); }
  function VmIcon(name, size, extra) {
    size = size || 18;
    var attrs = { width: size, height: size, 'stroke-width': size <= 16 ? 2 : 1.75, 'aria-hidden': 'true', 'class': 'lucide lucide-' + name };
    if (extra) for (var k in extra) attrs[k] = extra[k];
    if (!window.lucide || !lucide.icons || !lucide.icons[pascal(name)]) return doc.createElement('span');
    return lucide.createElement(lucide.icons[pascal(name)], attrs);
  }
  function icons(ctx) { if (window.lucide && lucide.createIcons) lucide.createIcons({ attrs: { 'stroke-width': 1.75 }, root: ctx || doc }); }

  /* ============ Tema ============ */
  function isDark() {
    var th = root.getAttribute('data-theme');
    if (th) return th === 'dark';
    return mq('(prefers-color-scheme: dark)');
  }
  function syncThemeButtons() {
    var dark = isDark();
    $$('[data-vm-theme]').forEach(function (b) {
      b.setAttribute('aria-label', dark ? t('toLight') : t('toDark'));
      b.setAttribute('data-vm-tip', dark ? t('tipLight') : t('tipDark'));
      b.replaceChildren(VmIcon(dark ? 'sun' : 'moon', 20));
    });
  }

  /* ============ Toast (VmToast) ============ */
  var TOAST_ICON = { success: 'circle-check', info: 'info', warning: 'triangle-alert', danger: 'circle-x' };
  function toastBox() {
    var b = $('.vm-toasts');
    if (!b) { b = make('div', { 'class': 'vm-toasts', role: 'status', 'aria-live': 'polite' }); doc.body.appendChild(b); }
    return b;
  }
  // Si la pantalla tiene barra de acciones fija abajo (Cancelar · Guardar · Enviar), el toast sale 12 px encima de ella.
  // Se mide en vivo porque la barra cambia de altura al llegar al final de la página o al partirse en dos renglones.
  function toastPlace() {
    var b = $('.vm-toasts'); if (!b) return;
    b.style.bottom = '';
    var bar = $('.vm-actionbar'); if (!bar || !b.firstChild || !bar.offsetParent) return;
    var r = bar.getBoundingClientRect(), vh = window.innerHeight;
    if (r.top < vh / 2 || r.top >= vh) return;   // la barra no está pegada abajo: posición normal
    var base = parseFloat(getComputedStyle(b).bottom) || 0;
    b.style.bottom = Math.max(base, Math.round(vh - r.top + 12)) + 'px';
  }
  doc.addEventListener('scroll', toastPlace, { passive: true, capture: true });   // capture: también cuando se desplaza un contenedor y no la ventana
  window.addEventListener('resize', toastPlace);
  function toastShow(o) {
    o = typeof o === 'string' ? { message: o } : (o || {});
    var type = TOAST_ICON[o.type] ? o.type : 'success';
    var el = make('div', { 'class': 'vm-toast' + (type === 'success' ? '' : ' is-' + type) });
    el.appendChild(VmIcon(TOAST_ICON[type], 18, { 'class': 'ico' }));
    el.appendChild(make('span', null, o.message || ''));
    var timer = null, left = o.duration != null ? o.duration : (o.action ? 0 : 5000), started = 0;
    // Barra de tiempo del toast: dura lo mismo que el aviso; sin tiempo (con acción) no hay barra
    if (left > 0) { el.classList.add('has-timer'); el.style.setProperty('--vm-toast-dur', left + 'ms'); }
    function close() { clearTimeout(timer); el.remove(); }
    function run() { if (left > 0) { started = Date.now(); timer = setTimeout(close, left); } }
    function pause() { if (timer) { clearTimeout(timer); timer = null; left = Math.max(1000, left - (Date.now() - started)); } }
    if (o.action) {
      var ab = make('button', { type: 'button', 'class': 'vm-toast-action' }, o.action.label);
      ab.addEventListener('click', function () { close(); if (o.action.onClick) o.action.onClick(); });
      el.appendChild(ab);
    }
    var xb = make('button', { type: 'button', 'aria-label': t('closeToast') });
    xb.appendChild(VmIcon('x', 16));
    xb.addEventListener('click', close);
    el.appendChild(xb);
    // Se detiene mientras el mouse o el foco están encima, para que dé tiempo de leerlo
    el.addEventListener('mouseenter', pause); el.addEventListener('focusin', pause);
    el.addEventListener('mouseleave', function () { if (!el.contains(doc.activeElement)) run(); });
    el.addEventListener('focusout', function (e) { if (!el.contains(e.relatedTarget)) run(); });
    toastBox().appendChild(el);
    toastPlace();
    run();
    return { close: close, el: el };
  }
  var VmToast = {
    show: toastShow,
    success: function (m, o) { return toastShow(Object.assign({}, o, { type: 'success', message: m })); },
    info: function (m, o) { return toastShow(Object.assign({}, o, { type: 'info', message: m })); },
    warning: function (m, o) { return toastShow(Object.assign({}, o, { type: 'warning', message: m })); },
    danger: function (m, o) { return toastShow(Object.assign({}, o, { type: 'danger', message: m })); }
  };

  /* ============ Ventanas modales (VmModal) ============ */
  function bindDialog(d) {
    if (d.__vmBound) return; d.__vmBound = true;
    if (!d.hasAttribute('data-vm-confirm-dialog')) {
      d.addEventListener('input', function () { d.dataset.dirty = '1'; });
      d.addEventListener('change', function () { d.dataset.dirty = '1'; });
    }
    d.addEventListener('cancel', function (e) { e.preventDefault(); if (!d.hasAttribute('data-vm-static')) VmModal.close(d); });
    d.addEventListener('close', function () { afterClose(d); });   // cierres nativos (form method="dialog")
    d.addEventListener('mousedown', function (e) { d.__down = (e.target === d); });
    d.addEventListener('click', function (e) { if (e.target === d && d.__down && !d.hasAttribute('data-vm-static')) VmModal.close(d); });
  }
  // Regresa el foco y avisa en el mismo momento del cierre (el evento close del navegador llega después)
  function afterClose(d) {
    if (!d.__vmOpen) return; d.__vmOpen = false;
    var o = d.__opener; d.__opener = null;
    if (o && o.isConnected && o.focus) o.focus({ preventScroll: true });
    fire(d, 'vm:close');
  }
  function shut(d) { if (d.open) d.close(); afterClose(d); }
  var VmModal = {
    open: function (id, from, detail) {
      var d = get(id); if (!d || d.open) return;
      bindDialog(d);
      d.__vmOpen = true;
      d.__opener = from || doc.activeElement; d.dataset.dirty = '';
      d.dispatchEvent(new CustomEvent('vm:open', { bubbles: true, detail: detail || null }));
      if (d.showModal) d.showModal(); else d.setAttribute('open', '');
      var f = d.querySelector('[autofocus], .vm-modal-body input:not([type="hidden"]), .vm-modal-body textarea, .vm-modal-body select');
      if (f) f.focus({ preventScroll: true });
    },
    close: function (id, force) {
      var d = get(id); if (!d || !d.open) return;
      if (!force && d.hasAttribute('data-vm-dirty-check') && d.dataset.dirty === '1') {
        VmConfirm({ title: t('discardTitle'), message: t('discardText'), confirmText: t('discardOk'), type: 'danger', from: d.querySelector('[data-vm-modal-close]') })
          .then(function (ok) { if (ok) { d.dataset.dirty = ''; shut(d); } });
        return;
      }
      shut(d);
    }
  };

  /* ============ Confirmación (VmConfirm) ============ */
  var BTN_TYPE = { danger: 'vm-btn-danger', success: 'vm-btn-success', primary: 'vm-btn-primary' };
  function VmConfirm(o) {
    o = typeof o === 'string' ? { message: o } : (o || {});
    return new Promise(function (resolve) {
      var id = newId('vm-confirm');
      var d = make('dialog', { 'class': 'vm-modal', role: 'alertdialog', 'aria-labelledby': id + '-t', 'aria-describedby': o.message ? id + '-d' : null, 'data-vm-confirm-dialog': true });
      var body = make('div', { 'class': 'vm-modal-body' });
      body.appendChild(make('h3', { id: id + '-t' }, o.title || t('sure')));
      if (o.message) body.appendChild(make('p', { id: id + '-d' }, o.message));
      var foot = make('div', { 'class': 'vm-modal-foot' });
      var no = make('button', { 'class': 'vm-btn vm-btn-secondary', type: 'button' }, o.cancelText || t('cancel'));
      var yes = make('button', { 'class': 'vm-btn ' + (BTN_TYPE[o.type || 'danger'] || 'vm-btn-primary'), type: 'button' }, o.confirmText || t('confirm'));
      foot.append(no, yes); d.append(body, foot);
      var result = false;
      no.addEventListener('click', function () { shut(d); });
      yes.addEventListener('click', function () { result = true; shut(d); });
      if (o.static) d.setAttribute('data-vm-static', '');
      d.addEventListener('vm:close', function () { d.remove(); resolve(result); });
      doc.body.appendChild(d);
      VmModal.open(d, o.from || doc.activeElement);
    });
  }
  // Declarativo: <button data-vm-confirm="Se eliminará la orden OV-0151">Eliminar</button>
  doc.addEventListener('click', function (e) {
    var el = e.target.closest && e.target.closest('[data-vm-confirm]');
    if (!el || el.disabled) return;
    if (el.__vmConfirmed) { el.__vmConfirmed = false; return; }
    e.preventDefault(); e.stopImmediatePropagation();
    var verb = el.getAttribute('data-vm-confirm-ok') || el.textContent.trim() || el.getAttribute('aria-label') || t('confirm');
    VmConfirm({
      title: el.getAttribute('data-vm-confirm-title') || t('confirmTitle', { v: verb }),
      message: el.getAttribute('data-vm-confirm'),
      confirmText: verb,
      type: el.getAttribute('data-vm-confirm-type') || 'danger',
      from: el
    }).then(function (ok) { if (ok) { el.__vmConfirmed = true; el.click(); } });
  }, true);

  /* ============ Menú de acciones (VmMenu) ============ */
  var menuEl = null, menuAnchor = null;
  function closeMenu(back) {
    if (!menuEl) return;
    menuEl.remove(); menuEl = null;
    if (menuAnchor) {
      menuAnchor.setAttribute('aria-expanded', 'false');
      if (back) { if (menuAnchor.isConnected) menuAnchor.focus(); else if (menuAnchor.__vmReturn) menuAnchor.__vmReturn.focus(); }
    }
    menuAnchor = null;
  }
  function VmMenu(anchor, c) {
    if (menuEl && menuAnchor === anchor) { closeMenu(true); return; }
    closeMenu(false);
    var m = make('div', { 'class': 'vm-menu', role: 'menu' });
    if (c.label) m.setAttribute('aria-label', c.label);
    if (c.title) {
      var h = make('div', { 'class': 'vm-menu-head' });
      h.appendChild(make('b', null, c.title));
      if (c.subtitle) h.appendChild(make('small', null, c.subtitle));
      m.appendChild(h);
      if (!c.label) m.setAttribute('aria-label', c.title);
    }
    c.items.forEach(function (it) {
      if (it.group) { m.appendChild(make('div', { 'class': 'vm-menu-label', role: 'presentation' }, it.group)); return; }
      if (it.sep) { m.appendChild(make('div', { 'class': 'vm-menu-sep', role: 'separator' })); return; }
      var radio = it.checked != null;
      var b = make(it.href && !it.disabled ? 'a' : 'button', { 'class': 'vm-menu-item' + (it.danger ? ' is-danger' : ''), role: radio ? 'menuitemradio' : 'menuitem', tabindex: '-1' });
      if (b.tagName === 'A') b.href = it.href; else b.type = 'button';
      if (radio) b.setAttribute('aria-checked', String(!!it.checked));
      if (it.lang) b.setAttribute('lang', it.lang);
      if (it.icon) b.appendChild(VmIcon(it.icon, 18));
      b.appendChild(make('span', null, it.label));
      if (it.disabled) {
        b.setAttribute('aria-disabled', 'true');
        if (it.reason) b.appendChild(make('span', { 'class': 'vm-menu-why' }, it.reason));
      } else if (it.kbd) b.appendChild(make('kbd', null, it.kbd));
      else if (radio && it.checked) b.appendChild(VmIcon('check', 16));
      b.addEventListener('click', function (e) { if (it.disabled) { e.preventDefault(); return; } closeMenu(true); if (it.onSelect) it.onSelect(); });
      m.appendChild(b);
    });
    doc.body.appendChild(m);
    var r = anchor.getBoundingClientRect();
    if (c.rect && (!anchor.isConnected || r.width === 0)) r = c.rect;
    var mw = m.offsetWidth, mh = m.offsetHeight;
    var left = r.left;
    if (left + mw > window.innerWidth - 8) { left = Math.max(8, r.right - mw); } else { m.style.transformOrigin = 'top left'; }
    var top = r.bottom + 6;
    if (top + mh > window.innerHeight - 8) { top = Math.max(8, r.top - mh - 6); m.style.transformOrigin = 'bottom right'; }
    m.style.left = left + 'px'; m.style.top = top + 'px';
    menuEl = m; menuAnchor = anchor; anchor.setAttribute('aria-expanded', 'true');
    var items = $$('.vm-menu-item', m);
    var first = items.filter(function (x) { return x.getAttribute('aria-disabled') !== 'true'; })[0] || items[0];
    if (first) first.focus({ preventScroll: true });
    m.addEventListener('keydown', function (e) {
      var i = items.indexOf(doc.activeElement), P = { preventScroll: true };
      if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length].focus(P); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(P); }
      else if (e.key === 'Home') { e.preventDefault(); items[0].focus(P); }
      else if (e.key === 'End') { e.preventDefault(); items[items.length - 1].focus(P); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeMenu(true); }
      else if (e.key === 'Tab') { closeMenu(false); }
    });
  }
  VmMenu.close = function () { closeMenu(false); };
  doc.addEventListener('mousedown', function (e) { if (menuEl && !menuEl.contains(e.target) && !(menuAnchor && menuAnchor.contains(e.target))) closeMenu(false); });
  window.addEventListener('resize', function () { closeMenu(false); });
  doc.addEventListener('scroll', function () { closeMenu(false); }, true);

  /* ============ Calendario (VmCalendar) y selector de fecha ============ */
  var MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  var DIAS = [['L', 'lunes'], ['M', 'martes'], ['M', 'miércoles'], ['J', 'jueves'], ['V', 'viernes'], ['S', 'sábado'], ['D', 'domingo']];
  function fmt(o, d) { return new Intl.DateTimeFormat(LOCALE[lang()], o).format(d); }
  function monthName(i) { return lang() === 'es' ? MESES[i] : fmt({ month: 'long' }, new Date(2026, i, 1)); }
  function dayCols() {
    if (lang() === 'es') return DIAS;
    var mon = new Date(2026, 9, 26); // lunes
    return [0, 1, 2, 3, 4, 5, 6].map(function (i) { var d = addDays(mon, i); return [fmt({ weekday: 'narrow' }, d), fmt({ weekday: 'long' }, d)]; });
  }
  function calTitle(d) { return lang() === 'es' ? cap(MESES[d.getMonth()]) + ' ' + d.getFullYear() : fmt({ month: 'long', year: 'numeric' }, d); }
  function dayLabel(d) {
    return lang() === 'es' ? DIAS[(d.getDay() + 6) % 7][1] + ' ' + d.getDate() + ' de ' + MESES[d.getMonth()] + ' de ' + d.getFullYear()
      : fmt({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }, d);
  }
  function iso(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function dmy(d) { return pad2(d.getDate()) + '/' + pad2(d.getMonth() + 1) + '/' + d.getFullYear(); }
  function parseDmy(s) {
    var m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec((s || '').trim()); if (!m) return null;
    var d = new Date(+m[3], +m[2] - 1, +m[1]);
    return (d.getMonth() === +m[2] - 1) ? d : null;
  }
  function parseIso(s) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; }
  function sameDay(a, b) { return a && b && iso(a) === iso(b); }
  function addDays(d, n) { var x = new Date(d); x.setDate(x.getDate() + n); return x; }

  function VmCalendar(host, opts) {
    host = get(host); opts = opts || {};
    var today = new Date(); today.setHours(0, 0, 0, 0);
    var selected = opts.selected ? (opts.selected instanceof Date ? opts.selected : parseIso(opts.selected)) : null;
    var focus = new Date(selected || today);
    var events = (opts.events || []).map(function (e) { return typeof e === 'string' ? e.slice(0, 10) : iso(e); });
    host.classList.add('vm-cal');
    function render(moveFocus) {
      host.replaceChildren();
      var cols = dayCols();
      var head = make('div', { 'class': 'vm-cal-head' });
      var prev = make('button', { type: 'button', 'class': 'vm-cal-nav', 'aria-label': t('prevMonth') }); prev.appendChild(VmIcon('chevron-left', 18));
      var next = make('button', { type: 'button', 'class': 'vm-cal-nav', 'aria-label': t('nextMonth') }); next.appendChild(VmIcon('chevron-right', 18));
      var title = make('div', { 'class': 'vm-cal-title', 'aria-live': 'polite' }, calTitle(focus));
      prev.addEventListener('click', function () { focus = new Date(focus.getFullYear(), focus.getMonth() - 1, 1); render(false); });
      next.addEventListener('click', function () { focus = new Date(focus.getFullYear(), focus.getMonth() + 1, 1); render(false); });
      head.append(prev, title, next);
      var table = make('table', { role: 'grid', 'aria-label': title.textContent });
      var thead = doc.createElement('thead'), hr = doc.createElement('tr');
      cols.forEach(function (d) { var th = make('th', { scope: 'col', abbr: d[1] }, d[0]); hr.appendChild(th); });
      thead.appendChild(hr); table.appendChild(thead);
      var tbody = doc.createElement('tbody');
      var first = new Date(focus.getFullYear(), focus.getMonth(), 1);
      var start = addDays(first, -((first.getDay() + 6) % 7));
      var focusBtn = null;
      for (var w = 0; w < 6; w++) {
        var tr = doc.createElement('tr');
        for (var i = 0; i < 7; i++) {
          var d = addDays(start, w * 7 + i);
          var td = doc.createElement('td');
          var b = make('button', { type: 'button', 'class': 'vm-cal-day' }, d.getDate());
          if (d.getMonth() !== focus.getMonth()) b.classList.add('is-out');
          if (sameDay(d, today)) { b.classList.add('is-today'); b.setAttribute('aria-current', 'date'); }
          if (sameDay(d, selected)) { b.classList.add('is-selected'); b.setAttribute('aria-pressed', 'true'); }
          var ev = events.indexOf(iso(d)) > -1;
          if (ev) b.classList.add('has-event');
          b.setAttribute('aria-label', dayLabel(d) + (ev ? t('hasEvent') : ''));
          b.tabIndex = sameDay(d, focus) ? 0 : -1;
          if (sameDay(d, focus)) focusBtn = b;
          (function (day) { b.addEventListener('click', function () { choose(day); }); })(d);
          td.appendChild(b); tr.appendChild(td);
        }
        tbody.appendChild(tr);
      }
      table.appendChild(tbody);
      table.addEventListener('keydown', function (e) {
        var k = e.key, n = null;
        if (k === 'ArrowLeft') n = addDays(focus, -1);
        else if (k === 'ArrowRight') n = addDays(focus, 1);
        else if (k === 'ArrowUp') n = addDays(focus, -7);
        else if (k === 'ArrowDown') n = addDays(focus, 7);
        else if (k === 'Home') n = addDays(focus, -((focus.getDay() + 6) % 7));
        else if (k === 'End') n = addDays(focus, 6 - ((focus.getDay() + 6) % 7));
        else if (k === 'PageUp') n = new Date(focus.getFullYear(), focus.getMonth() - 1, Math.min(focus.getDate(), 28));
        else if (k === 'PageDown') n = new Date(focus.getFullYear(), focus.getMonth() + 1, Math.min(focus.getDate(), 28));
        else if (k === 'Escape' && opts.onEscape) { e.preventDefault(); e.stopPropagation(); opts.onEscape(); return; }
        if (n) { e.preventDefault(); focus = n; render(true); }
      });
      var foot = make('div', { 'class': 'vm-cal-foot' });
      var leg = make('span', { 'class': 'vm-cal-legend' });
      if (events.length) { leg.appendChild(doc.createElement('i')); leg.appendChild(doc.createTextNode(t('withEvent'))); }
      var todayBtn = make('button', { type: 'button', 'class': 'vm-btn vm-btn-ghost vm-btn-sm' }, t('today'));
      todayBtn.addEventListener('click', function () { focus = new Date(today); render(true); });
      foot.append(leg, todayBtn);
      host.append(head, table, foot);
      if (moveFocus && focusBtn) focusBtn.focus();
    }
    function choose(d) { selected = d; focus = new Date(d); render(true); if (opts.onSelect) opts.onSelect(d); }
    render(false);
    return {
      focusDay: function () { var b = host.querySelector('.vm-cal-day[tabindex="0"]'); if (b) b.focus(); },
      set: function (d) { selected = d; if (d) focus = new Date(d); render(false); },
      setEvents: function (list) { events = (list || []).map(function (e) { return typeof e === 'string' ? e.slice(0, 10) : iso(e); }); render(false); }
    };
  }
  VmCalendar.format = dmy; VmCalendar.parse = parseDmy; VmCalendar.iso = iso;

  // Selector de fecha: .vm-date[data-vm-datepicker] › input[type=text] + button + input[type=hidden]
  // Campo que recibe aaaa-mm-dd: el oculto del grupo o el que indique data-vm-iso-target (id o name)
  function isoTarget(group) {
    var h = group.querySelector('input[type="hidden"]'); if (h) return h;
    var src = group.hasAttribute('data-vm-iso-target') ? group : group.querySelector('[data-vm-iso-target]');
    var k = src && src.getAttribute('data-vm-iso-target');
    return k ? (doc.getElementById(k) || doc.getElementsByName(k)[0] || null) : null;
  }
  var openPicker = null;
  function closePicker(back) {
    if (!openPicker) return;
    var p = openPicker; openPicker = null;
    p.pop.remove(); p.btn.setAttribute('aria-expanded', 'false');
    if (back) p.btn.focus();
  }
  function openDatepicker(group) {
    var input = group.querySelector('input[type="text"]'), hidden = isoTarget(group), btn = group.querySelector('button');
    closePicker(false);
    var pop = make('div', { 'class': 'vm-cal-pop', role: 'dialog', 'aria-label': t('pickDate') });
    group.appendChild(pop);
    openPicker = { group: group, pop: pop, btn: btn };
    var cal = VmCalendar(pop, {
      selected: parseDmy(input.value), onEscape: function () { closePicker(true); },
      onSelect: function (d) {
        input.value = dmy(d); if (hidden) hidden.value = iso(d);
        closePicker(false); input.focus();
        fire(input, 'input'); fire(input, 'change'); if (hidden) fire(hidden, 'change');
      }
    });
    btn.setAttribute('aria-expanded', 'true'); cal.focusDay();
  }
  doc.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-vm-datepicker] > button');
    if (!b) return;
    var g = b.closest('[data-vm-datepicker]');
    if (openPicker && openPicker.group === g) closePicker(true); else openDatepicker(g);
  });
  doc.addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowDown' || !e.altKey || !e.target.closest) return;
    var g = e.target.closest('[data-vm-datepicker]');
    if (g && e.target.matches('input[type="text"]')) { e.preventDefault(); openDatepicker(g); }
  });
  doc.addEventListener('focusout', function (e) {
    var el = e.target; if (!el.closest || !el.matches('[data-vm-datepicker] input[type="text"]')) return;
    var d = parseDmy(el.value), h = isoTarget(el.closest('[data-vm-datepicker]'));
    if (d && h && h.value !== iso(d)) { h.value = iso(d); fire(h, 'change'); }
  });
  doc.addEventListener('mousedown', function (e) { if (openPicker && !openPicker.group.contains(e.target)) closePicker(false); });

  /* ============ Campos ============ */
  function fieldInput(btn, attr) {
    var id = btn.getAttribute(attr);
    return (id && doc.getElementById(id)) || $('input, textarea', btn.closest('.vm-input-group') || btn.parentNode);
  }
  function syncClear(btn) { var inp = fieldInput(btn, 'data-vm-clear'); if (inp) btn.hidden = !inp.value; }
  function countUpd(c) {
    var ta = doc.getElementById(c.getAttribute('data-vm-count')); if (!ta) return;
    var max = parseInt(ta.getAttribute('maxlength'), 10), n = ta.value.length;
    c.textContent = max ? n + ' / ' + max : String(n);
    c.classList.toggle('is-warn', !!max && n >= max * 0.9 && n < max);
    c.classList.toggle('is-max', !!max && n >= max);
  }
  function rangeUpd(inp) {
    var out = inp.parentNode.querySelector('output'); if (!out) return;
    if (out.__vmUnit == null) out.__vmUnit = out.hasAttribute('data-vm-unit') ? out.getAttribute('data-vm-unit') : out.textContent.replace(inp.defaultValue, '');
    out.textContent = inp.value + out.__vmUnit;
  }
  doc.addEventListener('click', function (e) {
    var el = e.target.closest ? e.target : null; if (!el) return;
    var s = el.closest('.vm-number > button[data-vm-step]');
    if (s) {
      var q = $('input', s.parentNode); if (!q || q.disabled || q.readOnly) return;
      var v = (parseFloat(q.value) || 0) + (parseFloat(q.step) || 1) * parseFloat(s.getAttribute('data-vm-step'));
      var min = q.min !== '' ? +q.min : -Infinity, max = q.max !== '' ? +q.max : Infinity;
      q.value = Math.max(min, Math.min(max, v));
      fire(q, 'input'); fire(q, 'change');
      return;
    }
    var c = el.closest('[data-vm-clear]');
    if (c) { var i = fieldInput(c, 'data-vm-clear'); if (i) { i.value = ''; fire(i, 'input'); fire(i, 'change'); syncClear(c); i.focus(); } return; }
    var r = el.closest('[data-vm-reveal]');
    if (r) {
      var pw = fieldInput(r, 'data-vm-reveal'); if (!pw) return;
      var show = pw.type === 'password';
      pw.type = show ? 'text' : 'password';
      r.setAttribute('aria-pressed', String(show));
      r.setAttribute('aria-label', show ? t('hide') : t('show'));
      r.replaceChildren(VmIcon(show ? 'eye-off' : 'eye', 18));
      return;
    }
    var p = el.closest('.vm-picker > .vm-input-btn');
    if (p) { var pi = $('input', p.parentNode); if (pi) { try { pi.showPicker(); } catch (err) { pi.focus(); } } return; }
    var tab = el.closest('[data-vm-tabs] [role="tab"]');
    if (tab) { selectTab(tab, true); return; }
    var sg = el.closest('.vm-segment > button[aria-pressed]');
    if (sg && !sg.disabled) { $$('button[aria-pressed]', sg.parentNode).forEach(function (x) { x.setAttribute('aria-pressed', String(x === sg)); }); }
  });
  doc.addEventListener('input', function (e) {
    var el = e.target; if (!el.closest) return;
    if (el.id) {
      $$('[data-vm-clear="' + el.id + '"]').forEach(syncClear);
      $$('[data-vm-count="' + el.id + '"]').forEach(countUpd);
    }
    var g = el.closest('.vm-input-group'); if (g) $$('[data-vm-clear=""]', g).forEach(syncClear);
    if (el.type === 'range' && el.closest('.vm-range')) rangeUpd(el);
  });

  /* Pestañas: [data-vm-tabs] con role="tablist" */
  function selectTab(tab, focus) {
    var list = tab.closest('[data-vm-tabs]'), tabs = $$('[role="tab"]', list);
    tabs.forEach(function (x) {
      var on = x === tab;
      x.setAttribute('aria-selected', String(on)); x.tabIndex = on ? 0 : -1;
      var pn = doc.getElementById(x.getAttribute('aria-controls')); if (pn) pn.hidden = !on;
    });
    if (focus) tab.focus();
    fire(tab, 'vm:tab', { id: tab.id });
  }
  doc.addEventListener('keydown', function (e) {
    var tab = e.target.closest && e.target.closest('[data-vm-tabs] [role="tab"]'); if (!tab) return;
    var tabs = $$('[role="tab"]', tab.closest('[data-vm-tabs]')), i = tabs.indexOf(tab), n = null;
    if (e.key === 'ArrowRight') n = tabs[(i + 1) % tabs.length];
    else if (e.key === 'ArrowLeft') n = tabs[(i - 1 + tabs.length) % tabs.length];
    else if (e.key === 'Home') n = tabs[0];
    else if (e.key === 'End') n = tabs[tabs.length - 1];
    if (n) { e.preventDefault(); selectTab(n, true); }
  });

  /* ============ Validación (VmValidate) ============ */
  function isField(el) {
    return el && el.matches && el.matches('input, select, textarea') && !/^(hidden|radio|checkbox|submit|button|reset|file|image|range)$/.test(el.type)
      && !el.closest('.ts-control, .ts-dropdown');
  }
  function vMessage(el) {
    var v = el.validity;
    if (!v || v.valid) return '';
    if (v.valueMissing) return el.getAttribute('data-vm-msg-required') || t(el.tagName === 'SELECT' ? 'pick' : 'req');
    if (el.getAttribute('data-vm-msg')) return el.getAttribute('data-vm-msg');
    if (v.customError) return el.validationMessage;
    if (v.typeMismatch) return t(el.type === 'url' ? 'url' : 'email');
    if (v.tooShort) return t('short', { n: el.minLength, c: el.value.length });
    if (v.tooLong) return t('long', { n: el.maxLength });
    if (v.patternMismatch) return el.title || t('pattern');
    if (v.rangeUnderflow) return t('min', { n: el.min });
    if (v.rangeOverflow) return t('max', { n: el.max });
    if (v.stepMismatch) return t('step', { n: el.step });
    if (v.badInput) return t('num');
    return el.validationMessage;
  }
  // Busca el .vm-field-error del campo (por aria-describedby o dentro de su .vm-field) o lo crea
  function errorFor(el, create) {
    var ids = (el.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean), e = null;
    ids.some(function (id) { var x = doc.getElementById(id); if (x && x.classList.contains('vm-field-error')) { e = x; return true; } return false; });
    var anchor = el.tomselect ? el.tomselect.wrapper : (el.closest('.vm-input-group, .vm-number, .vm-select-wrap, [data-vm-field-wrap]') || el);
    var field = anchor.closest('.vm-field');
    if (!e && field) e = $(':scope > .vm-field-error', field);
    if (!e && create) {
      e = make('span', { 'class': 'vm-field-error', id: (el.id || newId('vm-f')) + '-e', 'data-vm-auto': true });
      e.appendChild(VmIcon('circle-alert', 14, { 'stroke-width': 2 })); e.appendChild(doc.createTextNode(''));
      anchor.parentNode.insertBefore(e, anchor.nextSibling);
    }
    if (e) {
      if (!e.id) e.id = newId('vm-f') + '-e';
      if (ids.indexOf(e.id) < 0) { ids.push(e.id); el.setAttribute('aria-describedby', ids.join(' ')); }
    }
    return e;
  }
  function setErrorText(e, msg) {
    if (!e.hasAttribute('data-vm-auto')) return;   // el texto escrito en el HTML manda
    var tn = e.lastChild && e.lastChild.nodeType === 3 ? e.lastChild : e.appendChild(doc.createTextNode(''));
    tn.textContent = msg;
  }
  function vCheck(el) {
    if (el.disabled || el.readOnly) return true;
    var msg = vMessage(el), ok = !msg;
    el.setAttribute('aria-invalid', String(!ok));
    if (el.tomselect) el.tomselect.wrapper.classList.toggle('is-invalid', !ok);
    var e = errorFor(el, !ok);
    if (e) { if (!ok) setErrorText(e, msg); e.hidden = ok; }
    return ok;
  }
  function vGroup(fs) {
    var req = fs.querySelector('input[required]'); if (!req) return true;
    var ok = !!fs.querySelector('input:checked');
    fs.setAttribute('aria-invalid', String(!ok));
    var e = fs.nextElementSibling && fs.nextElementSibling.classList.contains('vm-field-error') ? fs.nextElementSibling : null;
    if (!e && !ok) {
      e = make('span', { 'class': 'vm-field-error', id: newId('vm-f') + '-e', 'data-vm-auto': true });
      e.appendChild(VmIcon('circle-alert', 14, { 'stroke-width': 2 })); e.appendChild(doc.createTextNode(''));
      fs.parentNode.insertBefore(e, fs.nextSibling);
      fs.setAttribute('aria-describedby', ((fs.getAttribute('aria-describedby') || '') + ' ' + e.id).trim());
    }
    if (e) { if (!ok) setErrorText(e, fs.getAttribute('data-vm-msg') || t('pick')); e.hidden = ok; }
    return ok;
  }
  /* Resumen de errores (data-vm-error-summary en el formulario): lista de enlaces a los campos con error, arriba del formulario.
     El valor del atributo puede ser el id del contenedor; si no, usa el .vm-error-summary del formulario o lo crea al inicio. */
  function fieldLabel(el) {
    var l = el.id && doc.querySelector('label[for="' + el.id + '"]');
    if (!l) { var f = el.closest('.vm-field'); l = f && f.querySelector(':scope > label, :scope > .vm-label'); }
    if (!l && el.getAttribute('aria-labelledby')) l = doc.getElementById(el.getAttribute('aria-labelledby').split(/\s+/)[0]);
    var txt = l ? Array.prototype.filter.call(l.childNodes, function (n) { return !(n.nodeType === 1 && n.matches('.vm-optional, .vm-req')); }).map(function (n) { return n.textContent; }).join('') : (el.getAttribute('aria-label') || el.name || '');
    return txt.replace(/\s+/g, ' ').replace(/[*:]\s*$/, '').trim();
  }
  function summaryBox(form, create) {
    var k = form.getAttribute('data-vm-error-summary'), box = k ? doc.getElementById(k) : null;
    if (!box) box = $('.vm-error-summary', form);
    if (!box && create) { box = make('div', { 'class': 'vm-error-summary' }); form.insertBefore(box, form.firstChild); }
    if (box) { box.setAttribute('role', 'alert'); box.setAttribute('tabindex', '-1'); }
    return box;
  }
  function renderSummary(form, focus) {
    if (!form || !form.hasAttribute || !form.hasAttribute('data-vm-error-summary')) return false;
    var bad = [];
    $$('[aria-invalid="true"]', form).forEach(function (el) {
      var fs = el.matches('fieldset'), input = fs ? el.querySelector('input') : el; if (!input) return;
      var e = fs ? (el.nextElementSibling && el.nextElementSibling.classList.contains('vm-field-error') ? el.nextElementSibling : null) : errorFor(input, false);
      var msg = e ? e.textContent.trim() : vMessage(input);
      var name = fs ? ((el.querySelector('legend') || {}).textContent || '').trim() : fieldLabel(input);
      bad.push({ el: input, text: name ? name + ': ' + msg : msg });
    });
    var box = summaryBox(form, bad.length > 0);
    if (!box) return false;
    if (!bad.length) { box.hidden = true; return false; }
    var hid = box.id || (box.id = newId('vm-es'));
    var head = make('div', { 'class': 'vm-error-summary-head' });
    head.appendChild(VmIcon('circle-alert', 18, { 'stroke-width': 2 }));
    head.appendChild(make('span', { id: hid + '-t' }, bad.length === 1 ? t('esum1') : t('esumN', { n: bad.length })));
    var ul = make('ul');
    bad.forEach(function (b) {
      if (!b.el.id) b.el.id = newId('vm-f');
      var a = make('a', { href: '#' + b.el.id }, b.text);
      a.addEventListener('click', function (ev) {
        ev.preventDefault();
        var x = b.el.tomselect ? b.el.tomselect.wrapper : b.el;
        try { x.scrollIntoView({ block: 'center', behavior: reduceMotion() ? 'auto' : 'smooth' }); } catch (er) { }
        if (b.el.tomselect) b.el.tomselect.focus(); else b.el.focus({ preventScroll: true });
      });
      var li = make('li'); li.appendChild(a); ul.appendChild(li);
    });
    box.setAttribute('aria-labelledby', hid + '-t');
    box.replaceChildren(head, ul); box.hidden = false;
    if (focus) { try { box.scrollIntoView({ block: 'nearest', behavior: reduceMotion() ? 'auto' : 'smooth' }); } catch (er) { } box.focus({ preventScroll: true }); }
    return true;
  }
  function syncSummary(el) { var f = el.closest('[data-vm-error-summary]'), b = f && summaryBox(f, false); if (b && !b.hidden) renderSummary(f, false); }
  function vAll(ctx) {
    ctx = get(ctx) || doc;
    var first = null;
    $$('input, select, textarea', ctx).forEach(function (el) {
      if (!isField(el)) return;
      el.__vmTouched = true;
      if (!vCheck(el) && !first) first = el;
    });
    $$('fieldset.vm-choices, fieldset.vm-checks', ctx).forEach(function (fs) { if (!vGroup(fs) && !first) first = fs.querySelector('input'); });
    if (first && renderSummary(ctx, true)) return false;   // con resumen, el foco va al resumen (no al primer campo)
    if (!first) renderSummary(ctx, false);
    if (first) {
      var target = first.tomselect ? first.tomselect.wrapper : first;
      try { target.scrollIntoView({ block: 'center', behavior: reduceMotion() ? 'auto' : 'smooth' }); } catch (e) { target.scrollIntoView(); }
      if (first.tomselect) first.tomselect.focus(); else first.focus({ preventScroll: true });
    }
    return !first;
  }
  var VmValidate = {
    form: vAll,
    field: function (el) { el = get(el); el.__vmTouched = true; return vCheck(el); },
    reset: function (ctx) {
      ctx = get(ctx) || doc;
      $$('[aria-invalid]', ctx).forEach(function (el) { el.removeAttribute('aria-invalid'); el.__vmTouched = el.__vmDirty = false; });
      $$('.ts-wrapper.is-invalid', ctx).forEach(function (w) { w.classList.remove('is-invalid'); });
      $$('.vm-field-error', ctx).forEach(function (e) { e.hidden = true; });
      $$('.vm-error-summary', ctx).forEach(function (e) { e.hidden = true; });
    }
  };
  function inValidate(el) { return el.closest && el.closest('[data-vm-validate]'); }
  doc.addEventListener('input', function (e) {
    var el = e.target; if (!isField(el)) return;
    el.__vmDirty = true;
    if (el.__vmTouched && inValidate(el) && el.getAttribute('aria-invalid') === 'true') { vCheck(el); syncSummary(el); }
  });
  doc.addEventListener('focusout', function (e) {
    var el = e.target; if (!isField(el) || !inValidate(el)) return;
    if (el.__vmDirty || el.__vmTouched) { el.__vmTouched = true; vCheck(el); syncSummary(el); }   // no regaña a quien solo pasó con Tab
  });
  doc.addEventListener('change', function (e) {
    var el = e.target; if (!el.closest || !inValidate(el)) return;
    var fs = el.closest('fieldset.vm-choices, fieldset.vm-checks'); if (fs && fs.getAttribute('aria-invalid') === 'true') vGroup(fs);
    if (el.tagName === 'SELECT' && isField(el)) { el.__vmTouched = true; vCheck(el); }
  });
  doc.addEventListener('submit', function (e) {
    var f = e.target; if (!inValidate(f)) return;
    if (!vAll(f)) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);

  /* ============ Teclado numérico de planta (VmKeypad) ============ */
  // <div class="vm-keypad" data-vm-keypad="idDelCampo"></div>   vacío: VIMO pone las teclas 1–9, borrar, 0 y siguiente.
  // Sin id: escribe en el último campo que tuvo el foco dentro de su formulario. El campo no pierde el foco al tocar las teclas.
  // data-vm-keypad-auto: se muestra solo en Modo planta. <button data-vm-keypad-toggle="idDelTeclado" aria-expanded> lo muestra u oculta.
  // Evento: vm:keypad { key, field } en el campo.
  var lastKpField = null;
  function kpField(pad) {
    var k = pad.getAttribute('data-vm-keypad'); if (k) return doc.getElementById(k);
    var scope = pad.closest('form') || doc;
    if (lastKpField && lastKpField.isConnected && scope.contains(lastKpField)) return lastKpField;
    return $('input:not([type="hidden"]):not([disabled]):not([readonly])', scope);
  }
  function kpBuild(pad) {
    if (pad.__vmKp) return; pad.__vmKp = true;
    pad.setAttribute('role', 'group');
    if (!pad.getAttribute('aria-label') && !pad.getAttribute('aria-labelledby')) pad.setAttribute('aria-label', t('keypad'));
    if (pad.querySelector('button')) return;   // teclas escritas en el HTML
    '123456789'.split('').concat(['del', '0', 'next']).forEach(function (k) {
      var b = make('button', { type: 'button', 'data-vm-key': k, 'class': k === 'next' ? 'is-ok' : null });
      if (k === 'del') { b.setAttribute('aria-label', t('kDel')); b.appendChild(VmIcon('delete', 22)); }
      else if (k === 'next') { b.setAttribute('aria-label', t('kNext')); b.appendChild(VmIcon('arrow-right', 22)); }
      else b.textContent = k;
      pad.appendChild(b);
    });
  }
  function kpFields(f) {
    var scope = f.form || f.closest('form') || doc;
    return $$('input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([disabled]):not([readonly]), textarea:not([disabled])', scope)
      .filter(function (x) { return x.offsetParent !== null || x === f; });
  }
  function kpPress(b) {
    var pad = b.closest('.vm-keypad'), f = kpField(pad); if (!f) return;
    var k = b.getAttribute('data-vm-key') || b.textContent.trim();
    if (k === 'next') {
      var all = kpFields(f), i = all.indexOf(f);
      if (i >= 0 && i < all.length - 1) { all[i + 1].focus(); lastKpField = all[i + 1]; }
      else { var form = f.form || f.closest('form'); if (form) { if (form.requestSubmit) form.requestSubmit(); else form.submit(); } }
      fire(f, 'vm:keypad', { key: k, field: f });
      return;
    }
    if (k === 'del') f.value = f.value.slice(0, -1);
    else if (/^\d$/.test(k)) { var max = f.maxLength > 0 ? f.maxLength : Infinity; if (f.value.length < max) f.value += k; }
    f.dispatchEvent(new Event('input', { bubbles: true }));
    f.focus({ preventScroll: true });
    fire(f, 'vm:keypad', { key: k, field: f });
  }
  function kpShown(pad) { return getComputedStyle(pad).display !== 'none'; }
  function kpSync() {
    $$('[data-vm-keypad-toggle]').forEach(function (tg) { var pad = doc.getElementById(tg.getAttribute('data-vm-keypad-toggle')); if (pad) { tg.setAttribute('aria-expanded', String(kpShown(pad))); tg.setAttribute('aria-controls', pad.id); } });
  }
  doc.addEventListener('mousedown', function (e) { if (e.target.closest && e.target.closest('.vm-keypad button')) e.preventDefault(); });
  doc.addEventListener('focusin', function (e) { var el = e.target; if (el.matches && el.matches('input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]), textarea')) lastKpField = el; });
  doc.addEventListener('click', function (e) {
    if (!e.target.closest) return;
    var b = e.target.closest('.vm-keypad button'); if (b) { kpPress(b); return; }
    var tg = e.target.closest('[data-vm-keypad-toggle]');
    if (tg) {
      var pad = doc.getElementById(tg.getAttribute('data-vm-keypad-toggle')); if (!pad) return;
      var show = !kpShown(pad); pad.classList.toggle('is-open', show); pad.classList.toggle('is-closed', !show); kpSync();
      fire(tg, 'vm:keypad-toggle', { open: show });
    }
  });
  // Al cambiar el Modo planta, el teclado automático vuelve a seguirlo
  doc.addEventListener('vm:planta', function () { $$('.vm-keypad[data-vm-keypad-auto]').forEach(function (p) { p.classList.remove('is-open', 'is-closed'); }); kpSync(); });
  var VmKeypad = {
    init: function (el) { el = get(el); if (el) { kpBuild(el); kpSync(); } return el; },
    show: function (el, on) { el = get(el); if (!el) return; el.classList.toggle('is-open', on !== false); el.classList.toggle('is-closed', on === false); kpSync(); }
  };

  /* ============ Acordeón ============ */
  // <div class="vm-accordion-group" data-vm-accordion="single"> <details class="vm-accordion"><summary>…</summary><div class="vm-accordion-body">…</div></details> …
  // <details>/<summary> nativos (teclado y lector de pantalla sin JavaScript); "single" cierra los demás al abrir uno. Evento: vm:accordion { open }.
  doc.addEventListener('toggle', function (e) {
    var d = e.target; if (!d.matches || !d.matches('details.vm-accordion')) return;
    if (d.open) { var g = d.closest('[data-vm-accordion="single"]'); if (g) $$(':scope > details.vm-accordion[open]', g).forEach(function (x) { if (x !== d) x.open = false; }); }
    fire(d, 'vm:accordion', { open: d.open });
  }, true);

  /* ============ Progreso y animación al aparecer (VmProgress) ============ */
  function onView(el, fn) {
    if (reduceMotion() || !('IntersectionObserver' in window)) { fn(el); return; }
    var o = new IntersectionObserver(function (es) { es.forEach(function (x) { if (x.isIntersecting) { o.disconnect(); fn(el); } }); }, { threshold: 0.35 });
    o.observe(el);
  }
  function tween(dur, cb) {
    if (reduceMotion()) { cb(1); return; }
    var t0 = null;
    function f(ts) { if (!t0) t0 = ts; var k = Math.min(1, (ts - t0) / dur); cb(1 - Math.pow(1 - k, 3)); if (k < 1) requestAnimationFrame(f); }
    requestAnimationFrame(f);
  }
  var VmProgress = {
    set: function (el, v) {
      el = get(el);
      v = Math.max(0, Math.min(100, +v));
      var bar = el.querySelector('span') || el.appendChild(doc.createElement('span'));
      var warn = parseFloat(el.dataset.warn), danger = parseFloat(el.dataset.danger);
      el.classList.toggle('is-danger', !isNaN(danger) && v >= danger);
      el.classList.toggle('is-warning', !isNaN(warn) && v >= warn && !(v >= danger));
      bar.style.width = v + '%';
      el.setAttribute('aria-valuenow', v);
      var g = el.querySelector('.goal'); if (g && el.dataset.goal) g.style.left = el.dataset.goal + '%';
    }
  };

  /* ============ Carga (VmLoading) ============ */
  var LOAD_DELAY = 150, LOAD_MIN = 400, LOAD_SLOW = 4000;
  function loadText(x) { return x == null ? t('loading') : x; }
  var VmLoading = {
    // Capa sobre un bloque: aparece si tarda más de 150 ms, se queda al menos 0.4 s y a los 4 s avisa que sigue trabajando
    show: function (el, txt) {
      el = get(el); if (!el) return;
      clearTimeout(el.__vmHide);
      if (el.classList.contains('vm-is-busy')) { if (txt !== false) el.setAttribute('data-vm-busy', loadText(txt)); return; }
      clearTimeout(el.__vmShow);
      el.__vmShow = setTimeout(function () {
        el.__vmShow = null; el.__vmAt = Date.now();
        if (txt === false) el.removeAttribute('data-vm-busy'); else el.setAttribute('data-vm-busy', loadText(txt));
        el.classList.add('vm-is-busy'); el.setAttribute('aria-busy', 'true');
        el.__vmSlow = setTimeout(function () {
          if (!el.classList.contains('vm-is-busy')) return;
          var base = el.getAttribute('data-vm-busy');
          el.setAttribute('data-vm-busy', (base ? base + '\n' : '') + t('slow'));
        }, LOAD_SLOW);
      }, LOAD_DELAY);
    },
    hide: function (el) {
      el = get(el); if (!el) return;
      clearTimeout(el.__vmSlow);
      if (el.__vmShow) { clearTimeout(el.__vmShow); el.__vmShow = null; return; }
      var wait = Math.max(0, LOAD_MIN - (Date.now() - (el.__vmAt || 0)));
      el.__vmHide = setTimeout(function () { el.classList.remove('vm-is-busy'); el.removeAttribute('aria-busy'); el.removeAttribute('data-vm-busy'); }, wait);
    },
    // Pantalla bloqueante: devuelve { title(), text(), progress(), close() }
    full: function (title, o) {
      o = o || {};
      var box = make('div', { 'class': 'vm-full-loader' });
      var card = make('div', { 'class': 'vm-full-card', role: 'status', tabindex: '-1' });
      var tt = make('span', { 'class': 'vm-full-title' }, loadText(title)), tx = make('span', { 'class': 'vm-full-text' }, o.text || '');
      var pg = make('div', { 'class': 'vm-progress', role: 'progressbar', 'aria-label': t('progress'), 'aria-valuemin': '0', 'aria-valuemax': '100', hidden: true });
      pg.appendChild(doc.createElement('span'));
      card.append(make('span', { 'class': 'vm-spinner is-lg', 'aria-hidden': 'true' }), tt, tx, pg);
      box.appendChild(card);
      var before = doc.activeElement, others = Array.prototype.filter.call(doc.body.children, function (x) { return !x.inert; });
      others.forEach(function (x) { x.inert = true; });
      doc.body.appendChild(box); card.focus({ preventScroll: true });
      var api = {
        title: function (s) { tt.textContent = s; return api; },
        text: function (s) { tx.textContent = s; return api; },
        progress: function (p) { p = Math.max(0, Math.min(100, +p)); pg.hidden = false; pg.firstChild.style.width = p + '%'; pg.setAttribute('aria-valuenow', p); return api; },
        close: function () { box.remove(); others.forEach(function (x) { x.inert = false; }); if (before && before.isConnected && before.focus) before.focus({ preventScroll: true }); }
      };
      if (o.progress != null) api.progress(o.progress);
      return api;
    },
    // Barra delgada arriba de la pantalla, para cambios de pantalla
    bar: (function () {
      var el = null, n = 0, w = 0, timer = null;
      function node() { if (!el || !el.isConnected) { el = $('.vm-topbar') || doc.body.appendChild(make('div', { 'class': 'vm-topbar', 'aria-hidden': 'true' })); } return el; }
      function set(v) { w = v; node().style.width = v + '%'; }
      return {
        start: function () {
          n++; if (n > 1) return;
          clearInterval(timer); node().classList.add('is-on'); set(8);
          timer = setInterval(function () { if (w < 90) set(w + (90 - w) * 0.12); }, 250);
        },
        done: function () {
          n = Math.max(0, n - 1); if (n) return;
          clearInterval(timer); set(100);
          setTimeout(function () { node().classList.remove('is-on'); setTimeout(function () { if (!n) set(0); }, 260); }, 220);
        }
      };
    })(),
    // Muestra la carga mientras dura la promesa: { target, text, full, error }
    wrap: function (promise, o) {
      o = o || {};
      var full = o.full ? VmLoading.full(o.full === true ? o.text : o.full, { text: o.full === true ? '' : (o.text || '') }) : null;
      if (o.target) VmLoading.show(o.target, o.text); else if (!full) VmLoading.bar.start();
      var p = Promise.resolve(promise).finally(function () {
        if (full) full.close();
        if (o.target) VmLoading.hide(o.target); else if (!full) VmLoading.bar.done();
      });
      if (o.error) p.catch(function () { VmToast.danger(o.error === true ? t('loadError') : o.error); });
      return p;
    }
  };

  /* ============ Sin conexión (VmNet) ============ */
  // Guarda en IndexedDB lo que no se pudo enviar y lo reenvía en orden al volver la red
  var DB = (function () {
    var dbp = null;
    function open() {
      if (dbp) return dbp;
      dbp = new Promise(function (ok, ko) {
        if (!window.indexedDB) { ko(new Error('Sin IndexedDB')); return; }
        var r = indexedDB.open('vimo-net', 1);
        r.onupgradeneeded = function () { r.result.createObjectStore('queue', { keyPath: 'id', autoIncrement: true }); };
        r.onsuccess = function () { ok(r.result); };
        r.onerror = function () { ko(r.error); };
      });
      return dbp;
    }
    function tx(mode, fn) {
      return open().then(function (db) {
        return new Promise(function (ok, ko) {
          var x = db.transaction('queue', mode), s = x.objectStore('queue'), res = fn(s);
          x.oncomplete = function () { ok(res && res.result !== undefined ? res.result : res); };
          x.onerror = function () { ko(x.error); };
        });
      });
    }
    return {
      add: function (item) { return tx('readwrite', function (s) { return s.add(item); }); },
      all: function () { return tx('readonly', function (s) { return s.getAll(); }); },
      del: function (id) { return tx('readwrite', function (s) { return s.delete(id); }); }
    };
  })();
  var net = { offline: false, simulated: false, count: 0, timer: null };
  function netbar() {
    var b = $('.vm-netbar');
    if (!b) {
      var top = $('.vm-top'); if (!top) return null;
      b = make('div', { 'class': 'vm-netbar', role: 'status', 'aria-live': 'polite', hidden: true });
      top.appendChild(b);
    }
    return b;
  }
  function showNet(kind, title, text) {
    var b = netbar(); if (!b) return;
    clearTimeout(net.timer);
    b.className = 'vm-netbar ' + (kind === 'off' ? 'is-offline' : 'is-online');
    b.replaceChildren(VmIcon(kind === 'off' ? 'wifi-off' : 'wifi', 18));
    var s = doc.createElement('span'); s.appendChild(make('b', null, title)); s.appendChild(doc.createTextNode(' ' + text));
    b.appendChild(s);
    b.hidden = false;
    if (kind === 'on') net.timer = setTimeout(function () { b.hidden = true; }, 4000);
  }
  function syncChips() {
    $$('[data-vm-sync]').forEach(function (c) {
      c.replaceChildren();
      if (net.count > 0) {
        c.className = 'vm-sync is-pending';
        c.appendChild(VmIcon('cloud-upload', 16));
        c.appendChild(doc.createTextNode(net.count === 1 ? t('pending1') : t('pendingN', { n: net.count })));
      } else {
        c.className = 'vm-sync is-synced';
        c.appendChild(VmIcon('cloud-check', 16));
        c.appendChild(doc.createTextNode(t('synced')));
      }
    });
  }
  function syncNeedsNet() {
    $$('[data-vm-needs-net]').forEach(function (b) {
      if (net.offline) {
        if (b.__vmTip === undefined) b.__vmTip = b.getAttribute('data-vm-tip');
        b.setAttribute('aria-disabled', 'true'); b.setAttribute('data-vm-tip', t('needsNet')); b.classList.add('vm-tip');
      } else if (b.__vmTip !== undefined) {
        b.setAttribute('aria-disabled', 'false');
        if (b.__vmTip == null) b.removeAttribute('data-vm-tip'); else b.setAttribute('data-vm-tip', b.__vmTip);
        b.__vmTip = undefined;
      }
    });
  }
  // Un control con aria-disabled="true" por falta de red no hace nada
  doc.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-vm-needs-net][aria-disabled="true"]');
    if (b) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);
  function sendItem(it) {
    return fetch(it.url, { method: it.method || 'POST', headers: it.headers || { 'Content-Type': 'application/json' }, body: it.body == null ? undefined : (typeof it.body === 'string' ? it.body : JSON.stringify(it.body)), credentials: 'same-origin' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r; });
  }
  function refreshCount() {
    return DB.all().then(function (list) { net.count = list.length; syncChips(); return list; }, function () { syncChips(); return []; });
  }
  function flush() {
    return refreshCount().then(function (list) {
      var sent = 0, failed = 0;
      return list.reduce(function (p, it) {
        return p.then(function () {
          return sendItem(it).then(function () { sent++; fire(doc, 'vm:net-sent', { item: it }); return DB.del(it.id); },
            function (err) { failed++; fire(doc, 'vm:net-failed', { item: it, error: err }); });
        });
      }, Promise.resolve()).then(function () { return refreshCount().then(function () { return { sent: sent, failed: failed }; }); });
    });
  }
  function setOffline(off) {
    if (off === net.offline) return;
    net.offline = off;
    syncNeedsNet();
    if (off) {
      showNet('off', t('offTitle'), t('offText'));
      fire(doc, 'vm:offline');
    } else {
      fire(doc, 'vm:online');
      var n0 = net.count;
      if (net.simulated) { showNet('on', t('onTitle'), n0 ? (n0 === 1 ? t('onSent1') : t('onSentN', { n: n0 })) : t('onNone')); net.count = 0; syncChips(); return; }
      flush().then(function (r) {
        showNet('on', t('onTitle'), r.sent ? (r.sent === 1 ? t('onSent1') : t('onSentN', { n: r.sent })) : t('onNone'));
        if (r.failed) VmToast.danger(t('sendFailed', { n: r.failed }));
      });
    }
  }
  var VmNet = {
    isOnline: function () { return !net.offline; },
    pending: function () { return net.count; },
    // Envía ahora si hay red; si no, lo guarda en este equipo y lo envía al reconectar
    queue: function (req) {
      function keep() {
        if (net.simulated) { net.count++; syncChips(); return Promise.resolve({ queued: true }); }
        return DB.add({ url: req.url, method: req.method, body: req.body, headers: req.headers, at: Date.now() })
          .then(refreshCount).then(function () { return { queued: true }; });
      }
      if (net.offline) return keep();
      return sendItem(req).catch(function (err) { if (err instanceof TypeError) return keep(); throw err; });   // TypeError = la red falló
    },
    // Para demostraciones y pruebas: simula la caída de la red sin desconectar el equipo
    simulate: function (off) { net.simulated = !!off || net.simulated; setOffline(!!off); if (!off) net.simulated = false; },
    flush: flush
  };
  window.addEventListener('offline', function () { setOffline(true); });
  window.addEventListener('online', function () { setOffline(false); });

  /* ============ Sesión (VmSession) ============ */
  var sess = { minutes: 0, warnAt: 120, idle: null, tick: null, left: 0, warnEl: null, modal: null };
  function sessWarnEl() {
    if (sess.warnEl && sess.warnEl.isConnected) return sess.warnEl;
    var w = make('div', { 'class': 'vm-session-warn', role: 'alert', hidden: true });
    w.appendChild(VmIcon('timer', 20));
    var s = doc.createElement('span');
    s.appendChild(doc.createTextNode(t('sessWarn') + ' '));
    var b = make('b', { 'aria-hidden': 'true' }, '2:00'); s.appendChild(b);
    s.appendChild(make('span', { 'class': 'vm-sr-only' }, t('sessWarnSr', { n: 2 })));
    var out = make('button', { 'class': 'vm-btn vm-btn-ghost vm-btn-sm', type: 'button' }, t('sessOut'));
    var keep = make('button', { 'class': 'vm-btn vm-btn-primary vm-btn-sm', type: 'button' }, t('sessKeep'));
    out.addEventListener('click', function () { VmSession.stop(); signOut(false); });
    keep.addEventListener('click', function () { VmSession.keep(); });
    w.append(s, out, keep);
    doc.body.appendChild(w);
    sess.warnEl = w; w.__left = b; w.__keep = keep;
    return w;
  }
  function stopWarn() { clearInterval(sess.tick); if (sess.warnEl) sess.warnEl.hidden = true; }
  function sessModal() {
    if (sess.modal && sess.modal.isConnected) return sess.modal;
    var id = newId('vm-sess'), u = cfg().user || {};
    var d = make('dialog', { 'class': 'vm-modal', 'aria-labelledby': id + '-t', 'aria-describedby': id + '-d', 'data-vm-static': true, 'data-vm-confirm-dialog': true });
    var body = make('div', { 'class': 'vm-modal-body' });
    var ic = make('span', { 'class': 'vm-session-icon' }); ic.appendChild(VmIcon('lock', 24));
    body.append(ic, make('h3', { id: id + '-t' }, t('sessTitle')), make('p', { id: id + '-d' }, t('sessText', { n: sess.minutes || 30 })));
    var f = make('div', { 'class': 'vm-field', style: 'margin-top:6px' });
    if (u.name) f.appendChild(make('span', { 'class': 'vm-hint' }, u.name + (u.no ? ' · ' + u.no : '')));
    f.appendChild(make('label', { 'for': id + '-p' }, t('password')));
    var pw = make('input', { 'class': 'vm-input', type: 'password', id: id + '-p', autocomplete: 'current-password', 'aria-describedby': id + '-e' });
    var err = make('span', { 'class': 'vm-field-error', id: id + '-e', hidden: true });
    err.appendChild(VmIcon('circle-alert', 14, { 'stroke-width': 2 })); err.appendChild(doc.createTextNode(t('badPass')));
    f.append(pw, err); body.appendChild(f);
    var foot = make('div', { 'class': 'vm-modal-foot' });
    var other = make('button', { 'class': 'vm-btn vm-btn-ghost', type: 'button' }, t('sessOther'));
    var login = make('button', { 'class': 'vm-btn vm-btn-primary', type: 'button' });
    login.append(VmIcon('log-in', 18), doc.createTextNode(t('sessLogin')));
    foot.append(other, login); d.append(body, foot);
    function bad(msgShown) { pw.setAttribute('aria-invalid', 'true'); err.hidden = !msgShown; pw.focus(); }
    login.addEventListener('click', function () {
      if (!pw.value) { bad(false); return; }
      var fn = cfg().reauth;
      if (typeof fn !== 'function') { location.href = cfg().loginUrl || cfg().hubUrl || '/'; return; }
      login.classList.add('is-loading'); login.setAttribute('aria-busy', 'true');
      Promise.resolve(fn(pw.value)).then(function (ok) {
        login.classList.remove('is-loading'); login.removeAttribute('aria-busy');
        if (!ok) { bad(true); return; }
        pw.value = ''; pw.removeAttribute('aria-invalid'); err.hidden = true;
        shut(d); fire(doc, 'vm:session-renewed'); VmToast.success(t('sessRenewed')); VmSession.reset();
      }, function () { login.classList.remove('is-loading'); login.removeAttribute('aria-busy'); bad(true); });
    });
    pw.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); login.click(); } });
    other.addEventListener('click', function () { fire(doc, 'vm:session-switch'); location.href = cfg().loginUrl || cfg().hubUrl || '/'; });
    doc.body.appendChild(d);
    sess.modal = d; d.__pw = pw;
    return d;
  }
  function activity() { if (sess.minutes && !(sess.warnEl && !sess.warnEl.hidden) && !(sess.modal && sess.modal.open)) VmSession.reset(); }
  var VmSession = {
    start: function (minutes) {
      sess.minutes = +minutes || 30;
      ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(function (ev) { doc.addEventListener(ev, activity, { passive: true, capture: true }); });
      VmSession.reset();
    },
    stop: function () { clearTimeout(sess.idle); stopWarn(); },
    reset: function () {
      clearTimeout(sess.idle); stopWarn();
      if (!sess.minutes) return;
      sess.idle = setTimeout(VmSession.warn, Math.max(0, sess.minutes * 60 - sess.warnAt) * 1000);
    },
    // Aviso con cuenta regresiva: no interrumpe y el lector de pantalla lo anuncia una vez
    warn: function (seconds) {
      var w = sessWarnEl(); sess.left = seconds || sess.warnAt;
      function show() { w.__left.textContent = Math.floor(sess.left / 60) + ':' + pad2(sess.left % 60); }
      clearInterval(sess.tick); show(); w.hidden = false;
      fire(doc, 'vm:session-warn', { seconds: sess.left });
      sess.tick = setInterval(function () { sess.left--; show(); if (sess.left <= 0) VmSession.expire(); }, 1000);
    },
    keep: function () {
      stopWarn();
      if (cfg().keepAliveUrl) fetch(cfg().keepAliveUrl, { credentials: 'same-origin', cache: 'no-store' }).catch(function () { });
      fire(doc, 'vm:session-keep');
      VmToast.success(t('sessExtended', { n: sess.minutes || 30 }));
      VmSession.reset();
    },
    // Sesión vencida: ventana que no se cierra con Esc ni con clic afuera; la pantalla de atrás no se pierde
    expire: function () {
      clearTimeout(sess.idle); stopWarn();
      fire(doc, 'vm:session-expired');
      var d = sessModal();
      VmModal.open(d);
      d.__pw.focus();
    }
  };

  /* ============ Marco (VmShell) ============ */
  var PHONE = '(max-width:767px)', TABLET = '(min-width:768px) and (max-width:1099px)';
  function band() { return mq(PHONE) ? 'phone' : (mq(TABLET) ? 'tablet' : 'desktop'); }
  function navEl() { return doc.getElementById('vm-nav') || doc.querySelector('[data-vm-nav]'); }
  // Opción del menú lateral (el menú es #vm-nav o lleva data-vm-nav)
  function navItem(t) { var it = t && t.closest && t.closest('.vm-nav-item'), n = navEl(); return it && n && n.contains(it) ? it : null; }
  var lastToggle = null;
  var VmShell = {
    _mode: 'full',
    setNavMode: function (mode, save) {
      VmShell._mode = mode === 'rail' ? 'rail' : 'full';
      if (save !== false) store('vm.navmode', VmShell._mode);
      VmShell.applyNav();
    },
    applyNav: function () {
      var b = doc.body, nav = navEl(), bd = band(), open = b.classList.contains('vm-nav-open');
      if (bd === 'desktop' && open) { b.classList.remove('vm-nav-open'); open = false; }
      b.classList.toggle('vm-nav-rail', bd === 'desktop' && VmShell._mode === 'rail');
      if (nav) nav.inert = bd === 'phone' && !open;
      // Con el menú encima, lo de atrás no recibe el foco
      $$('.vm-shell, .vm-bottom').forEach(function (x) { x.inert = open; });
      $$('[data-vm-nav-toggle]').forEach(function (tg) {
        var k, exp;
        if (bd === 'desktop') { k = VmShell._mode === 'full' ? 'toIcons' : 'expand'; exp = VmShell._mode === 'full'; }
        else { k = open ? 'closeNav' : 'openNav'; exp = open; }
        tg.setAttribute('aria-controls', (nav && nav.id) || 'vm-nav');
        tg.setAttribute('aria-expanded', String(exp));
        if (!tg.closest('.vm-bottom')) tg.setAttribute('aria-label', t(k));
      });
      hideNavTip();
    },
    toggleNav: function (from) {
      if (band() === 'desktop') { VmShell.setNavMode(VmShell._mode === 'full' ? 'rail' : 'full'); fire(doc, 'vm:nav', { mode: VmShell._mode }); return; }
      if (doc.body.classList.contains('vm-nav-open')) VmShell.closeNav(); else VmShell.openNav(from);
    },
    openNav: function (from) {
      if (band() === 'desktop' || !navEl()) return;
      lastToggle = (from && from.nodeType === 1) ? from : doc.activeElement;
      doc.body.classList.add('vm-nav-open'); VmShell.applyNav();
      var f = $('.vm-nav-item[aria-current="page"], .vm-nav-item.active', navEl()) || $('.vm-nav-item', navEl());
      if (f) f.focus({ preventScroll: true });
      fire(doc, 'vm:nav', { open: true });
    },
    closeNav: function () {
      var b = doc.body; if (!b.classList.contains('vm-nav-open')) return;
      var inside = navEl() && navEl().contains(doc.activeElement);
      b.classList.remove('vm-nav-open'); VmShell.applyNav();
      if (inside && lastToggle && lastToggle.isConnected) lastToggle.focus({ preventScroll: true });
      fire(doc, 'vm:nav', { open: false });
    },
    setTheme: function (th) {
      if (th === 'auto') root.removeAttribute('data-theme'); else root.setAttribute('data-theme', th === 'dark' ? 'dark' : 'light');
      store('vm.theme', th === 'auto' ? null : th);
      syncThemeButtons();
      fire(doc, 'vm:theme', { theme: th, dark: isDark() });
    },
    toggleTheme: function () { VmShell.setTheme(isDark() ? 'light' : 'dark'); },
    setPlanta: function (on, save) {
      doc.body.classList.toggle('vm-planta', !!on);
      $$('[data-vm-planta]').forEach(function (s) { s.checked = !!on; });
      if (save !== false) store('vm.planta', on ? '1' : '0');
      fire(doc, 'vm:planta', { on: !!on });
    },
    setLang: function (k) {
      if (!LANGS[k]) return;
      root.setAttribute('lang', k);
      store('vm.lang', k);
      VmShell.refrescar();
      fire(doc, 'vm:lang', { lang: k });
    },
    openUser: function (btn) {
      var c = cfg(), u = c.user || {}, cur = lang();
      var nameEl = btn.querySelector('.vm-me-name');
      var name = u.name || (nameEl && nameEl.firstChild ? nameEl.firstChild.textContent.trim() : '');
      var no = u.no || (nameEl && nameEl.querySelector('small') ? nameEl.querySelector('small').textContent.trim() : '');
      var items = [];
      if (c.profileUrl) items.push({ label: t('profile'), icon: 'user', href: c.profileUrl });
      else items.push({ label: t('profile'), icon: 'user', onSelect: function () { fire(doc, 'vm:profile'); } });
      items.push({ group: t('language') });
      (c.languages || ['es', 'en', 'ja']).forEach(function (k) {
        if (LANGS[k]) items.push({ label: LANGS[k], lang: k, checked: k === cur, onSelect: function () { VmShell.setLang(k); } });
      });
      items.push({ sep: true });
      items.push({ label: t('signOut'), icon: 'log-out', danger: true, onSelect: function () { signOut(true); } });
      VmMenu(btn, { title: name, subtitle: no, label: t('account', { n: name }), items: items });
    },
    // Vuelve a conectar el marco cuando el sistema lo dibuja otra vez (Blazor al volverse interactivo)
    refrescar: function () {
      var hub = cfg().hubUrl; if (hub) $$('[data-vm-hub-link]').forEach(function (a) { a.href = hub; });
      syncThemeButtons();
      $$('[data-vm-planta]').forEach(function (s) { s.checked = doc.body.classList.contains('vm-planta'); });
      $$('.vm-me').forEach(function (b) { b.setAttribute('aria-haspopup', 'menu'); if (!b.hasAttribute('aria-expanded')) b.setAttribute('aria-expanded', 'false'); });
      buildBottom(); VmShell.applyNav(); ntfSync();
      syncNeedsNet(); syncChips();
    }
  };
  function signOut(ask) {
    function go() { fire(doc, 'vm:signout'); if (cfg().logoutUrl) location.href = cfg().logoutUrl; }
    if (!ask) { go(); return; }
    VmConfirm({ title: t('outTitle'), message: t('outText'), confirmText: t('signOut'), type: 'danger' }).then(function (ok) { if (ok) go(); });
  }

  // Nombre en un globito cuando el menú está en solo íconos
  var navTip = null;
  function railVisible() { var bd = band(); return (bd === 'desktop' && VmShell._mode === 'rail') || (bd === 'tablet' && !doc.body.classList.contains('vm-nav-open')); }
  function hideNavTip() { if (navTip) { navTip.remove(); navTip = null; } }
  function showNavTip(it) {
    hideNavTip(); if (!railVisible()) return;
    var x = it.querySelector('.vm-nav-txt'), label = (x && x.textContent.trim()) || it.getAttribute('aria-label') || '';
    if (!label) return;
    var n = it.querySelector('.vm-nav-cnt'); if (n && n.textContent.trim()) label += ' · ' + n.textContent.trim();   // el contador se oculta con el menú en íconos
    var r = it.getBoundingClientRect();
    navTip = make('div', { 'class': 'vm-nav-tip', role: 'tooltip' }, label);
    navTip.style.left = (r.right + 10) + 'px'; navTip.style.top = (r.top + r.height / 2) + 'px';
    doc.body.appendChild(navTip);
  }
  doc.addEventListener('mouseover', function (e) { var it = navItem(e.target); if (it) showNavTip(it); });
  doc.addEventListener('mouseout', function (e) { if (navItem(e.target) && !navItem(e.relatedTarget)) hideNavTip(); });
  doc.addEventListener('focusin', function (e) { var it = navItem(e.target); if (it) showNavTip(it); else hideNavTip(); });
  window.addEventListener('scroll', hideNavTip, { passive: true });

  // Celular: barra inferior con 4 opciones + Más (data-vm-bottom en las opciones; <body data-vm-bottom="off"> para usar el cajón)
  var bottomObs = null;
  function buildBottom() {
    var nav = navEl(), b = doc.body; if (!nav) return;
    var bar = $('.vm-bottom');
    if (bar && !bar.hasAttribute('data-vm-built')) { b.classList.add('vm-has-bottom'); return; }   // barra escrita a mano
    var all = $$('.vm-nav-list .vm-nav-item', nav), pick = all.filter(function (a) { return a.hasAttribute('data-vm-bottom'); });
    var items = (pick.length ? pick : all).slice(0, 4);
    if (b.getAttribute('data-vm-bottom') === 'off' || items.length < 2) { if (bar) bar.remove(); b.classList.remove('vm-has-bottom'); return; }
    if (!bar) { bar = make('nav', { 'class': 'vm-bottom', 'data-vm-built': true }); b.appendChild(bar); }
    bar.setAttribute('aria-label', t('quick'));
    var cur = all.filter(function (a) { return a.getAttribute('aria-current') === 'page' || a.classList.contains('active'); })[0];
    var frag = doc.createDocumentFragment();
    items.forEach(function (a) {
      var x = make(a.tagName === 'A' ? 'a' : 'button', a.tagName === 'A' ? { href: a.getAttribute('href') } : { type: 'button' });
      if (a === cur) x.setAttribute('aria-current', 'page');
      var dc = a.style.getPropertyValue('--dc'); if (dc) x.style.setProperty('--dc', dc);
      var ic = a.querySelector('svg'); if (ic) { ic = ic.cloneNode(true); ic.setAttribute('width', '22'); ic.setAttribute('height', '22'); x.appendChild(ic); }
      var tx = a.querySelector('.vm-nav-txt'); x.appendChild(make('span', null, tx ? tx.textContent.trim() : a.textContent.trim()));
      if (x.tagName === 'BUTTON') x.addEventListener('click', function () { a.click(); });
      frag.appendChild(x);
    });
    var more = make('button', { type: 'button', 'data-vm-nav-toggle': true });
    if (cur && items.indexOf(cur) < 0) more.setAttribute('aria-current', 'page');
    more.append(VmIcon('menu', 22), make('span', null, t('more')));
    frag.appendChild(more);
    bar.replaceChildren(frag);
    b.classList.add('vm-has-bottom');
    if (!bottomObs && window.MutationObserver) {
      bottomObs = new MutationObserver(function () { cancelAnimationFrame(bottomObs.raf); bottomObs.raf = requestAnimationFrame(function () { buildBottom(); VmShell.applyNav(); }); });
      bottomObs.observe(nav, { subtree: true, attributes: true, attributeFilter: ['aria-current', 'class', 'href'], childList: true });
    }
  }

  /* ============ Notificaciones ============ */
  // <button data-vm-ntf aria-controls="panel"> … <span class="vm-count"></span></button> + <div class="vm-ntf-panel" id="panel" hidden>
  function ntfBell(panel) { return panel && panel.id ? $('[data-vm-ntf][aria-controls="' + panel.id + '"]') : null; }
  // data-vm-ntf-external en el panel: la aplicación (Blazor) dibuja la lista, el contador y el aviso de vacío;
  // VIMO solo abre y cierra el panel y avisa con vm:ntf-dismiss { id } y vm:ntf-read, sin tocar el HTML.
  function ntfExternal(p) { return !!(p && p.hasAttribute('data-vm-ntf-external')); }
  function ntfSync(panel) {
    (panel ? [panel] : $$('.vm-ntf-panel')).forEach(function (p) {
      if (ntfExternal(p)) return;
      var n = $$('.vm-ntf.is-unread:not(.is-out)', p).length, bell = ntfBell(p);
      if (bell) {
        var c = $('.vm-count', bell); if (c) { c.textContent = n; c.hidden = !n; }
        bell.setAttribute('aria-label', n ? t('ntfUnread', { n: n }) : t('ntf'));
      }
      var list = $('.vm-ntf-list', p);
      if (list && !$('.vm-ntf', list) && !$('.vm-ntf-empty', list)) {
        var e = make('div', { 'class': 'vm-ntf-empty' });
        e.appendChild(VmIcon('bell', 28));
        e.append(make('b', null, t('ntfEmpty')), make('span', null, t('ntfEmptySub')));
        list.appendChild(e);
      }
    });
  }
  var ntfOpen = null;
  function ntfClose(back) {
    if (!ntfOpen) return;
    var p = ntfOpen, bell = ntfBell(p); ntfOpen = null;
    p.hidden = true; if (bell) { bell.setAttribute('aria-expanded', 'false'); if (back) bell.focus(); }
  }
  function ntfShow(bell) {
    var p = doc.getElementById(bell.getAttribute('aria-controls')); if (!p) return;
    closeMenu(false);
    var r = bell.getBoundingClientRect();
    p.style.top = (r.bottom + 6) + 'px'; p.style.right = Math.max(8, window.innerWidth - r.right) + 'px';
    p.hidden = false; bell.setAttribute('aria-expanded', 'true'); ntfOpen = p;
    var f = $('.vm-ntf, button', p); if (f) f.focus({ preventScroll: true });
  }
  doc.addEventListener('click', function (e) {
    if (!e.target.closest) return;
    var bell = e.target.closest('[data-vm-ntf]');
    if (bell) { if (ntfOpen && ntfBell(ntfOpen) === bell) ntfClose(true); else { ntfClose(false); ntfShow(bell); } return; }
    var x = e.target.closest('.vm-ntf-x');
    if (x) {
      e.preventDefault();   // no abre la notificación
      var n = x.closest('.vm-ntf'); if (!n || n.classList.contains('is-out')) return;
      var p = n.closest('.vm-ntf-panel');
      if (ntfExternal(p)) { fire(doc, 'vm:ntf-dismiss', { id: n.getAttribute('data-id'), el: n }); return; }
      e.stopPropagation();
      var next = n.nextElementSibling || n.previousElementSibling;
      n.classList.add('is-out'); ntfSync(p);
      setTimeout(function () {
        n.remove(); ntfSync(p);
        var f = next && next.isConnected ? next : (p && $('.vm-ntf-head button', p));
        if (f && p && (doc.activeElement === doc.body || !p.contains(doc.activeElement))) f.focus({ preventScroll: true });
        fire(doc, 'vm:ntf-dismiss', { id: n.getAttribute('data-id'), el: n });
      }, reduceMotion() ? 0 : 200);
      return;
    }
    var all = e.target.closest('[data-vm-ntf-read]');
    if (all) { var pp = all.closest('.vm-ntf-panel'); if (ntfExternal(pp)) { fire(doc, 'vm:ntf-read'); return; } $$('.vm-ntf.is-unread', pp).forEach(function (n) { n.classList.remove('is-unread'); }); ntfSync(pp); fire(doc, 'vm:ntf-read'); return; }
    if (ntfOpen && !ntfOpen.contains(e.target)) ntfClose(false);
  });

  /* ============ Clics y teclas del marco ============ */
  doc.addEventListener('click', function (e) {
    if (!e.target.closest) return;
    var tg = e.target.closest('[data-vm-nav-toggle]'); if (tg) { VmShell.toggleNav(tg); return; }
    if (e.target.closest('.vm-scrim')) { VmShell.closeNav(); return; }
    var th = e.target.closest('[data-vm-theme]'); if (th) { VmShell.toggleTheme(); return; }
    var me = e.target.closest('.vm-me'); if (me) { VmShell.openUser(me); return; }
    var op = e.target.closest('[data-vm-modal-open]'); if (op) { e.preventDefault(); VmModal.open(op.getAttribute('data-vm-modal-open'), op); return; }
    var cl = e.target.closest('[data-vm-modal-close]'); if (cl) { VmModal.close(cl.closest('dialog')); return; }
    if (band() !== 'desktop' && navItem(e.target)) VmShell.closeNav();
  });
  doc.addEventListener('change', function (e) { if (e.target.matches && e.target.matches('[data-vm-planta]')) VmShell.setPlanta(e.target.checked); });
  doc.addEventListener('keydown', function (e) {
    var k = (e.key || '').toLowerCase();
    if ((e.ctrlKey || e.metaKey) && k === 'k') {
      if (cfg().palette !== false) { e.preventDefault(); if (palDlg && palDlg.open) VmPalette.close(); else VmPalette.open(); }
      else { var q = $('[data-vm-search]') || $('.vm-top-search input'); if (q) { e.preventDefault(); q.focus(); } }
    }
    if ((e.ctrlKey || e.metaKey) && k === 'b' && navEl()) { e.preventDefault(); VmShell.toggleNav(); }
    if (e.key === 'Escape') {
      if (openPicker) { if (openPicker.group.contains(e.target)) closePicker(true); return; }
      if (ntfOpen) { ntfClose(true); return; }
      VmShell.closeNav();
    }
  });
  var lastBand = null;
  window.addEventListener('resize', function () { var bd = band(); if (bd !== lastBand) { lastBand = bd; VmShell.applyNav(); } ntfClose(false); });
  if (window.matchMedia) {
    var cs = window.matchMedia('(prefers-color-scheme: dark)');
    if (cs.addEventListener) cs.addEventListener('change', function () { syncThemeButtons(); fire(doc, 'vm:theme', { theme: 'auto', dark: isDark() }); });
  }

  /* ============ Inicio ============ */
  var seen = typeof WeakSet === 'function' ? new WeakSet() : null;
  function once(el) { if (!seen) { if (el.__vmInit) return false; el.__vmInit = true; return true; } if (seen.has(el)) return false; seen.add(el); return true; }
  var SEL = '[data-vm-animate], [data-vm-progress], [data-vm-ring], [data-vm-countup], [data-vm-count], [data-vm-clear], .vm-range input[type="range"], form[data-vm-validate], [data-vm-sync], [data-vm-needs-net], .vm-keypad, .vm-grid, [data-vm-daterange]';
  /* ============ Rango de fechas ============ */
  // <fieldset class="vm-daterange" data-vm-daterange> con input[data-vm-from], input[data-vm-to] (type="date")
  // y botones [data-vm-preset="today|7d|30d|month|prevMonth"]. «Al» no puede ser antes de «Del» (min / max y aviso);
  // el periodo rápido que coincide queda marcado (aria-pressed). Cada cambio dispara vm:daterange con { from, to }.
  function iso(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function drPreset(k, now) {
    var d = now || new Date(), y = d.getFullYear(), m = d.getMonth(), td = new Date(y, m, d.getDate());
    if (k === 'today') return [td, td];
    if (k === '7d') return [new Date(y, m, d.getDate() - 6), td];
    if (k === '30d') return [new Date(y, m, d.getDate() - 29), td];
    if (k === 'month') return [new Date(y, m, 1), td];
    if (k === 'prevMonth') return [new Date(y, m - 1, 1), new Date(y, m, 0)];
    return null;
  }
  function drSync(el) {
    var f = $('[data-vm-from]', el), to = $('[data-vm-to]', el); if (!f || !to) return;
    if (f.value) to.min = f.value; else to.removeAttribute('min');
    if (to.value) f.max = to.value; else f.removeAttribute('max');
    var bad = !!(f.value && to.value && to.value < f.value);
    var err = $('.vm-daterange-error', el);
    if (!err) { err = make('p', { 'class': 'vm-daterange-error', id: newId('drerr'), role: 'alert', hidden: true }); el.appendChild(err); }
    err.textContent = bad ? t('rangeErr') : ''; err.hidden = !bad;
    [f, to].forEach(function (i) { if (bad) { i.setAttribute('aria-invalid', 'true'); i.setAttribute('aria-describedby', err.id); } else if (i.getAttribute('aria-describedby') === err.id) { i.removeAttribute('aria-invalid'); i.removeAttribute('aria-describedby'); } });
    $$('[data-vm-preset]', el).forEach(function (b) { var r = drPreset(b.getAttribute('data-vm-preset')); b.setAttribute('aria-pressed', String(!!r && f.value === iso(r[0]) && to.value === iso(r[1]))); });
    return !bad;
  }
  function drInit(el) {
    var f = $('[data-vm-from]', el), to = $('[data-vm-to]', el); if (!f || !to) return;
    function changed() { var ok = drSync(el); fire(el, 'vm:daterange', { from: f.value, to: to.value, valid: ok }); }
    [f, to].forEach(function (i) { i.addEventListener('change', changed); i.addEventListener('input', function () { drSync(el); }); });
    $$('[data-vm-preset]', el).forEach(function (b) {
      b.type = 'button';
      b.addEventListener('click', function () {
        var r = drPreset(b.getAttribute('data-vm-preset')); if (!r) return;
        f.value = iso(r[0]); to.value = iso(r[1]); changed();
      });
    });
    drSync(el);
  }
  var VmDateRange = {
    get: function (el) { el = get(el); var f = $('[data-vm-from]', el), to = $('[data-vm-to]', el); return { from: f && f.value, to: to && to.value }; },
    set: function (el, from, to) { el = get(el); var f = $('[data-vm-from]', el), t2 = $('[data-vm-to]', el); if (f) f.value = from || ''; if (t2) t2.value = to || ''; var ok = drSync(el); fire(el, 'vm:daterange', { from: f && f.value, to: t2 && t2.value, valid: ok }); },
    preset: drPreset
  };

  /* ============ Paleta de comandos (Ctrl K) ============ */
  // Junta: las opciones del menú lateral (Ir a), lo que la página declare en <script type="application/json" data-vm-palette>
  // ([{ label, hint, icon, href, group, keywords, color, data }]), lo agregado con VmPalette.add(...) y las acciones de VIMO
  // (tema, Modo planta, menú, buscar en la pantalla). Elegir: href navega, run() se ejecuta y, si no, dispara vm:palette-select.
  var palDlg = null, palExtra = [], palItems = [], palSel = 0, palLast = null;
  function palFold(x) { return String(x == null ? '' : x).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
  function palCollect() {
    var list = [], nav = navEl();
    if (nav) $$('.vm-nav-list .vm-nav-item', nav).forEach(function (a) {
      var tx = $('.vm-nav-txt', a), label = tx ? tx.textContent.trim() : a.textContent.trim(); if (!label || (a.tagName === 'A' && !a.hasAttribute('href'))) return;   // href="" (Inicio en Blazor) sí cuenta
      var lbl = a.parentElement && $$('.vm-nav-lbl', a.parentElement).filter(function (x) { return x.compareDocumentPosition(a) & Node.DOCUMENT_POSITION_FOLLOWING; }).pop();
      var svg = a.querySelector('svg');
      list.push({ label: label, hint: lbl ? lbl.textContent.trim() : '', svg: svg ? svg.cloneNode(true) : null, color: a.style.getPropertyValue('--dc') || '', el: a, group: t('palGo') });
    });
    $$('script[type="application/json"][data-vm-palette]').forEach(function (sc) { try { (JSON.parse(sc.textContent) || []).forEach(function (x) { list.push(x); }); } catch (e) { } });
    palExtra.forEach(function (x) { list.push(x); });
    var A = t('palActions'), dark = isDark(), planta = doc.body.classList.contains('vm-planta');
    list.push({ label: t(dark ? 'toLight' : 'toDark'), icon: dark ? 'sun' : 'moon', group: A, keywords: 'tema theme oscuro claro dark light', run: function () { VmShell.toggleTheme(); } });
    list.push({ label: t(planta ? 'plantOff' : 'plantOn'), icon: 'monitor', group: A, keywords: 'planta plant tactil touch', run: function () { VmShell.setPlanta(!planta); } });
    if (nav) list.push({ label: t('navToggle'), icon: 'menu', group: A, keywords: 'menu lateral sidebar', run: function () { VmShell.toggleNav(); } });
    var q = $('[data-vm-search]') || $('.vm-top-search input');
    if (q) list.push({ label: t('palSearchHere'), icon: 'search', group: A, keywords: 'buscar search', run: function () { q.focus(); } });
    return list;
  }
  function palMark(text, q) {
    var frag = doc.createDocumentFragment(); if (!q) { frag.appendChild(doc.createTextNode(text)); return frag; }
    var i = palFold(text).indexOf(q); if (i < 0) { frag.appendChild(doc.createTextNode(text)); return frag; }
    frag.append(doc.createTextNode(text.slice(0, i)), make('mark', null, text.slice(i, i + q.length)), doc.createTextNode(text.slice(i + q.length)));
    return frag;
  }
  function palRender() {
    var input = $('input', palDlg), box = $('.vm-palette-list', palDlg), q = palFold(input.value.trim());
    var all = palCollect(), scored = [];
    all.forEach(function (x, i) {
      var l = palFold(x.label), h = palFold((x.hint || '') + ' ' + (x.keywords || '') + ' ' + (x.group || ''));
      var sc = !q ? 1 : (l.indexOf(q) === 0 ? 3 : (l.indexOf(q) > -1 ? 2 : (h.indexOf(q) > -1 ? 1 : 0)));
      if (sc) scored.push({ x: x, s: sc, i: i });
    });
    scored.sort(function (a, b) { return q ? (b.s - a.s) || (a.i - b.i) : a.i - b.i; });
    var groups = [], byG = {};
    scored.slice(0, 40).forEach(function (o) { var g = o.x.group || t('palGo'); if (!byG[g]) { byG[g] = []; groups.push(g); } byG[g].push(o.x); });
    palItems = []; box.replaceChildren();
    groups.forEach(function (g) {
      var gid = newId('palg'), wrap = make('div', { role: 'group', 'aria-labelledby': gid });
      wrap.appendChild(make('div', { 'class': 'vm-palette-group', id: gid }, g));
      byG[g].forEach(function (x) {
        var id = newId('palo'), it = make('div', { 'class': 'vm-palette-item', role: 'option', id: id, 'aria-selected': 'false' });
        if (x.color) it.style.setProperty('--dc', x.color);
        var ic = make('span', { 'class': 'ic', 'aria-hidden': 'true' }); ic.appendChild(x.svg ? x.svg.cloneNode(true) : VmIcon(x.icon || 'arrow-right', 18));
        var tx = make('span', { 'class': 'tx' }), b = make('b'); b.appendChild(palMark(x.label, q)); tx.appendChild(b);
        if (x.hint) tx.appendChild(make('small', null, x.hint));
        it.append(ic, tx, make('kbd', { 'aria-hidden': 'true' }, 'Enter'));
        it.addEventListener('mousemove', function () { palMove(palItems.indexOf(it), true); });
        it.addEventListener('click', function () { palChoose(x); });
        it.__vmItem = x; palItems.push(it); wrap.appendChild(it);
      });
      box.appendChild(wrap);
    });
    if (!palItems.length) box.appendChild(make('p', { 'class': 'vm-palette-empty', role: 'status' }, t('palEmpty', { q: input.value.trim() })));
    palMove(0);
  }
  function palMove(i, noScroll) {
    var input = $('input', palDlg);
    if (!palItems.length) { palSel = -1; input.removeAttribute('aria-activedescendant'); return; }
    palSel = (i + palItems.length) % palItems.length;
    palItems.forEach(function (it, k) { it.setAttribute('aria-selected', String(k === palSel)); });
    input.setAttribute('aria-activedescendant', palItems[palSel].id);
    if (!noScroll) palItems[palSel].scrollIntoView({ block: 'nearest' });
  }
  function palChoose(x) {
    VmPalette.close(true);
    if (x.run) { x.run(); return; }
    if (x.el) { x.el.click(); return; }
    if (x.href) { location.href = x.href; return; }
    fire(doc, 'vm:palette-select', { item: x });
  }
  function palBuild() {
    var lid = newId('pall');
    palDlg = make('dialog', { 'class': 'vm-palette', 'aria-label': t('palLabel') });
    var sr = make('div', { 'class': 'vm-palette-search' }); sr.appendChild(VmIcon('search', 18));
    var input = make('input', { type: 'text', role: 'combobox', 'aria-expanded': 'true', 'aria-controls': lid, 'aria-autocomplete': 'list', 'aria-label': t('palLabel'), placeholder: t('palPh'), autocomplete: 'off', spellcheck: 'false' });
    sr.append(input, make('kbd', { 'aria-hidden': 'true' }, 'Esc'));
    var list = make('div', { 'class': 'vm-palette-list', id: lid, role: 'listbox', 'aria-label': t('palList') });
    var foot = make('div', { 'class': 'vm-palette-foot', 'aria-hidden': 'true' });
    [['↑ ↓', 'palMove'], ['Enter', 'palOpen'], ['Esc', 'palClose']].forEach(function (k) { var sp = make('span'); sp.append(make('kbd', null, k[0]), doc.createTextNode(' ' + t(k[1]))); foot.appendChild(sp); });
    palDlg.append(sr, list, foot); doc.body.appendChild(palDlg);
    input.addEventListener('input', palRender);
    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); palMove(palSel + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); palMove(palSel - 1); }
      else if (e.key === 'Home' && e.ctrlKey) { e.preventDefault(); palMove(0); }
      else if (e.key === 'End' && e.ctrlKey) { e.preventDefault(); palMove(palItems.length - 1); }
      else if (e.key === 'Enter') { e.preventDefault(); if (palSel > -1 && palItems[palSel]) palChoose(palItems[palSel].__vmItem); }
    });
    palDlg.addEventListener('cancel', function (e) { e.preventDefault(); VmPalette.close(); });
    palDlg.addEventListener('mousedown', function (e) { if (e.target === palDlg) VmPalette.close(); });   // clic en el fondo
  }
  var VmPalette = {
    open: function (query) {
      if (!palDlg) palBuild();
      if (palDlg.open) return;
      palLast = doc.activeElement;
      var input = $('input', palDlg); input.value = query || '';
      palDlg.setAttribute('aria-label', t('palLabel')); input.placeholder = t('palPh');
      palRender(); palDlg.showModal(); input.focus();
      fire(doc, 'vm:palette', { open: true });
    },
    close: function (chosen) {
      if (!palDlg || !palDlg.open) return;
      palDlg.close();
      if (!chosen && palLast && palLast.isConnected) palLast.focus({ preventScroll: true });
      fire(doc, 'vm:palette', { open: false });
    },
    add: function (items) { (Array.isArray(items) ? items : [items]).forEach(function (x) { if (x && x.label) palExtra.push(x); }); },
    clear: function () { palExtra = []; },
    get isOpen() { return !!(palDlg && palDlg.open); }
  };
  doc.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-vm-palette-open]'); if (b) { e.preventDefault(); VmPalette.open(); } });

  // Tabla simple: si tiene scroll (lateral o con max-height) recibe el foco para desplazarse con el teclado
  function gridFocus(el) {
    var over = el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1;
    if (over && !el.hasAttribute('tabindex')) { el.setAttribute('tabindex', '0'); el.__vmTab = true; }
    else if (!over && el.__vmTab) { el.removeAttribute('tabindex'); el.__vmTab = false; }
  }
  var gridTimer = null;
  window.addEventListener('resize', function () { clearTimeout(gridTimer); gridTimer = setTimeout(function () { $$('.vm-grid').forEach(gridFocus); }, 200); });
  function init(ctx, quiet) {
    ctx = get(ctx) || doc;
    var list = $$(SEL, ctx); if (ctx.matches && ctx.matches(SEL)) list.unshift(ctx);
    list.forEach(function (el) {
      if (!once(el)) return;
      if (el.hasAttribute('data-vm-animate')) onView(el, function (x) { x.classList.add('is-in'); });
      if (el.hasAttribute('data-vm-progress')) {
        var g = el.querySelector('.goal'); if (g && el.dataset.goal) g.style.left = el.dataset.goal + '%';
        onView(el, function (x) { requestAnimationFrame(function () { VmProgress.set(x, x.dataset.vmProgress); }); });
      }
      if (el.hasAttribute('data-vm-ring')) onView(el, function (x) { var v = +x.dataset.vmRing; tween(900, function (k) { x.style.setProperty('--value', (v * k).toFixed(1)); }); });
      if (el.hasAttribute('data-vm-countup')) onView(el, function (x) { var v = +x.dataset.vmCountup; tween(900, function (k) { x.textContent = Math.round(v * k).toLocaleString(LOCALE[lang()]); }); });
      if (el.hasAttribute('data-vm-count')) countUpd(el);
      if (el.hasAttribute('data-vm-clear')) syncClear(el);
      if (el.type === 'range') rangeUpd(el);
      if (el.tagName === 'FORM') el.setAttribute('novalidate', '');
      if (el.classList.contains('vm-keypad')) kpBuild(el);
      if (el.classList.contains('vm-grid')) gridFocus(el);
      if (el.hasAttribute('data-vm-daterange')) drInit(el);
    });
    kpSync();
    if (ctx !== doc && !quiet) icons(ctx);
    syncChips(); syncNeedsNet();
  }

  function boot() {
    icons(doc);
    // El idioma que decide el sistema (sesión, JWT) gana sobre el guardado en el navegador
    var lg = cfg().lang || store('vm.lang'); if (lg && LANGS[lg]) { root.setAttribute('lang', lg); if (cfg().lang) store('vm.lang', lg); }
    var th = store('vm.theme'); if (th === 'light' || th === 'dark') root.setAttribute('data-theme', th);
    if (store('vm.planta') === '1') VmShell.setPlanta(true, false);
    var nm = store('vm.navmode'); VmShell._mode = nm === 'rail' ? 'rail' : 'full';
    lastBand = band();
    init(doc);
    VmShell.refrescar();
    if (cfg().sessionMinutes) VmSession.start(cfg().sessionMinutes);
    if (navigator.onLine === false) setOffline(true); else refreshCount();
    // Contenido que llega después (Blazor, fetch): se enlaza solo
    if (window.MutationObserver) {
      var pending = [], raf = 0;
      new MutationObserver(function (muts) {
        muts.forEach(function (m) { m.addedNodes.forEach(function (n) { if (n.nodeType === 1 && !n.closest('.tabulator, .vm-cal, .vm-menu')) pending.push(n); }); });
        if (pending.length && !raf) raf = requestAnimationFrame(function () { raf = 0; var l = pending; pending = []; l.forEach(function (n) { if (n.isConnected) initQuiet(n); }); });
      }).observe(doc.body, { childList: true, subtree: true });
    }
  }
  // Igual que init, pero sin redibujar íconos (Blazor controla su propio DOM)
  function initQuiet(n) {
    if ((n.matches && n.matches(SEL)) || n.querySelector(SEL)) init(n, true);
  }

  /* ============ Eventos hacia Blazor ============ */
  // VmEvents.listen(dotNetRef, ['vm:signout', 'vm:lang']) → id. Cada evento llama a [JSInvokable] OnVimoEvent(nombre, detalleJson).
  // Del detalle solo viajan los valores simples (texto, número, sí/no). VmEvents.stop(id) deja de escuchar.
  var evSubs = {}, evN = 0;
  var VmEvents = {
    listen: function (ref, names) {
      var id = ++evN, h = function (e) {
        var d = e.detail, out = null;
        if (d && typeof d === 'object') { out = {}; Object.keys(d).forEach(function (k) { var v = d[k]; if (v == null || /^(string|number|boolean)$/.test(typeof v)) out[k] = v; }); }
        var json = out ? JSON.stringify(out) : null;
        // Movit.Blazor 3.0.0 (MOVIT 3.1) llamaba al método OnMovitEvent: si el sistema todavía lo tiene, se usa ese.
        ref.invokeMethodAsync('OnVimoEvent', e.type, json).catch(function () { return ref.invokeMethodAsync('OnMovitEvent', e.type, json); });
      };
      (names || []).forEach(function (n) { doc.addEventListener(n, h); });
      evSubs[id] = { names: names || [], h: h };
      return id;
    },
    stop: function (id) { var s = evSubs[id]; if (!s) return; s.names.forEach(function (n) { doc.removeEventListener(n, s.h); }); delete evSubs[id]; }
  };

  window.VmIcon = VmIcon;
  window.VmEvents = VmEvents;
  window.VmShell = VmShell;
  window.VmPalette = VmPalette;
  window.VmDateRange = VmDateRange;
  window.VmMenu = VmMenu;
  window.VmModal = VmModal;
  window.VmConfirm = VmConfirm;
  window.VmToast = VmToast;
  window.VmCalendar = VmCalendar;
  window.VmProgress = VmProgress;
  window.VmValidate = VmValidate;
  window.VmKeypad = VmKeypad;
  window.VmLoading = VmLoading;
  window.VmNet = VmNet;
  window.VmSession = VmSession;
  window.VmUI = { init: init, t: t, lang: lang };

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot); else boot();
})();
