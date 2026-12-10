# Equivalencias: estilo viejo → VIMO

Lo mecánico sale de aquí. Si algo no está, **no lo adivines**: busca su sección en la guía y, si
tampoco está, pregunta. El marcado completo de cada pieza está en la guía (`#botones`,
`#formularios`, `#datos`, `#modales`, `#navegacion`, `#retro`, `#progreso`…).

## MEAX ON v2 (`mo-*`)

`reference/mo-a-vm.json` es la tabla oficial (sale del puente `vimo-legacy` de VIMO):

- `clases`: `mo-x` → `vm-x` con **el mismo marcado**. Se cambia la clase y listo.
- `atributos`: `data-mo-*` → `data-vm-*`.
- `objetosJs`: `MoToast` → `VmToast`, etc. `null` = sin equivalente (ver abajo).
- `sinEquivalenteDirecto`: las que cambian de marcado. Las más comunes:

| MEAX ON v2 | VIMO |
|---|---|
| `mo-btn-warning`, `mo-btn-*-outline` | No hay warning: `vm-btn-secondary` + confirmación. Outline de éxito/peligro → `vm-btn-tonal is-success` / `is-danger` |
| `mo-btn-lg`, `mo-btn-block`, `mo-btn-pill` | `vm-btn-lg`; ancho completo y píldora no existen (botón normal) |
| `mo-alert-{success,warning,danger,primary}` | `vm-alert is-{success,warning,danger,info}` (Blazor: `VmAlert Status=`) |
| `mo-badge-{…}` | `vm-badge is-{success,warning,danger,info,neutral}` (Blazor: `VmBadge Status=`) |
| `mo-toast*` | `VmToast` / `IVmToast` (no se escribe marcado) |
| `mo-modal`, `mo-modal-dialog`, `mo-modal-sm/lg` | `<dialog class="vm-modal vm-modal-md|lg">` con `vm-modal-head/body/foot` (Blazor: `VmModal Size=`) |
| `mo-drawer*`, `mo-panel`, `mo-pop` | `vm-drawer`; un popover propio → `vm-menu` o modal. Si no encaja, pregunta |
| `mo-form-group`, `mo-form-row` | `vm-field` dentro de `vm-form-grid` |
| `mo-form-select` | `<span class="vm-select-wrap"><select class="vm-select">…</select>` + ícono `chevron-down` |
| `mo-form-check` | `vm-check` (casilla) · `vm-switch` (encender/apagar) · `vm-choices`/`vm-choice` (opciones con descripción) |
| `mo-form-error`, `mo-req` | `vm-field-error` con `aria-describedby`; nada de asteriscos: `vm-optional` en los opcionales |
| `mo-input-group/addon/icon/action/btn` | `vm-input-group`, `vm-addon`, `vm-input-btn` |
| `mo-datepicker*` | `vm-date` (Blazor: `VmInputDate`); rangos `vm-daterange` / `VmDateRange` |
| `mo-number*` | `vm-number` (Blazor: `VmInputNumber`) |
| `mo-page-header`, `mo-page-meta`, `mo-page-wrap` | `vm-page-head` + `vm-page-title` + `vm-page-actions` (Blazor: `VmPageHeader`) |
| `mo-page-grid`, `mo-page-aside`, `mo-row`, `mo-stack`, `mo-spacer` | Grid/flex con tokens `--vm-space-*` en el CSS del sistema |
| `mo-section*` | Secciones numeradas de captura (ver `ejemplo-captura.html`) o `VmCard` |
| `mo-kpi-grid/head/icon/delta/spark` | `vm-kpi` + `vm-kpi-label/value/delta` (ver `ejemplo-tablero.html`) |
| `mo-chart*` | `vm-chart-card` + `vm-chart-title/sub` dentro de `vm-chart-grid` (Blazor: `VmChart`) |
| `mo-stepper` | `vm-stepper` |
| `mo-lines*`, `mo-summary*` | Partidas y resumen fijo de `ejemplo-captura.html` |
| `mo-skeleton-*`, `mo-spinner-sm/lg`, `mo-loader-*`, `mo-preload` | `vm-skeleton`, `vm-sk-row`, `vm-spinner`, `vm-loading-inline`; pantalla completa `VmLoading.full()` |
| `mo-sys-card`, `mo-cards-grid`, `mo-card-*` | `VmCard` / `vm-card` (`vm-card-head/body/foot/actions`) |
| `mo-dept-*`, `mo-dept-badge*`, `mo-app-dept` | Color del departamento en `--dc` (ver `departamentos.json`) |
| `mo-topbar`, `mo-top-btn`, `mo-umenu`, `mo-um-*`, `mo-dd-*`, `mo-lang-*` | Lo da el marco (`VmTopBar`, `VmUserMenu`). Lo que ya funcionaba ahí (idioma, cerrar sesión) se **mueve tal cual**, ver SKILL.md |
| `mo-sb-*` (menú lateral viejo) | `VmNav` / `vm-nav-*` |
| `mo-segment` | `vm-segment` |
| `mo-signature*` | `vm-signature*` (`VmAssets Signature`) |
| `mo-ts-*` (Tom Select) | `data-vm-select` (`VmAssets Select`) |
| `mo-muted`, `mo-link`, `mo-dots`, `mo-dotbadge`, `mo-banner-orb*` | Texto `--vm-text-muted`; enlace normal; menú ⋮ `vm-menu`; `VmCount`; los adornos se quitan |
| `mo-no-print` | `@media print` del sistema (la librería ya imprime limpio) |

Objetos sin equivalente: `MoExcel` (SheetJS) y `MoScanner` (html5-qrcode) se conservan con su
librería; `MoDropzone` → `.vm-dropzone` (`VmAssets Files`); `MoLoader` → `VmLoading`;
`MoNotifs` → lo da el marco.

## Bootstrap

| Bootstrap | VIMO |
|---|---|
| `btn btn-primary` | `vm-btn vm-btn-primary` (Blazor: `VmButton Variant="VmVariant.Primary"`) |
| `btn-secondary`, `btn-light`, `btn-outline-secondary` | `vm-btn-secondary` |
| `btn-outline-primary` | `vm-btn-tonal` |
| `btn-link` | `vm-btn-ghost` |
| `btn-success` / `btn-danger` | `vm-btn-success` / `vm-btn-danger` (+ confirmación) |
| `btn-warning`, `btn-info` | No existen: decide si es secundaria o tonal |
| `btn-sm` / `btn-lg` | `vm-btn-sm` / `vm-btn-lg` |
| `form-control` | `vm-input` dentro de `vm-field` (Blazor: `VmInputText`, `VmTextArea`) |
| `form-select` | `vm-select-wrap` + `vm-select` (Blazor: `VmSelect`) |
| `form-label` | `<label>` dentro de `vm-field` |
| `form-text` | `vm-hint` |
| `invalid-feedback`, `is-invalid` | `vm-field-error` + `aria-invalid="true"` |
| `form-check` / `form-switch` | `vm-check` / `vm-switch` (Blazor: `VmCheck`) |
| `input-group` | `vm-input-group` |
| `alert alert-*` | `vm-alert is-*` (`VmAlert`) |
| `badge bg-*` | `vm-badge is-*` (`VmBadge`) |
| `card`, `card-header/body/footer` | `vm-card`, `vm-card-head/body/foot` (`VmCard`) |
| `table` | Consulta → `VmGrid` / `vm-grid`; tabla corta de detalle → `<table>` dentro de `vm-card` con `scope` |
| `modal` | `vm-modal` (`VmModal`) |
| `nav-tabs` | `vm-tabs` + `vm-tab` + `vm-tab-panel` |
| `breadcrumb` | `vm-breadcrumb` (Blazor: `Breadcrumbs` de `VmPageHeader`) |
| `dropdown-menu` | `vm-menu` + `vm-menu-item` |
| `spinner-border` | `vm-spinner` |
| `placeholder` | `vm-skeleton` |
| `progress` | `vm-progress` |
| `toast` | `VmToast` |
| `list-group` | `vm-dl` (datos) o lista con `vm-card` |
| `container`, `row`, `col-*`, `d-flex`, `gap-*`, `m-*`, `p-*`, `text-*`, `fw-*` | Grid/flex en el CSS del sistema con tokens `--vm-space-*`, `--vm-type-*`. `vm-form-grid` ya acomoda campos |
| `text-muted` | `color: var(--vm-text-muted)` |
| `navbar`, `sidebar` | El marco |

## Blazor de serie → Vimo.Blazor

| Antes | Ahora |
|---|---|
| `InputText`, `InputTextArea` | `VmInputText`, `VmTextArea` (con `Label`, `Hint`, `Optional`) |
| `InputNumber`, `InputDate`, `InputSelect`, `InputCheckbox` | `VmInputNumber`, `VmInputDate`, `VmSelect`, `VmCheck` |
| `ValidationSummary` / `ValidationMessage` | `VmErrorSummary` / lo pinta cada `Vm*` |
| `<button class="btn …" @onclick>` | `<VmButton Variant=… Icon=… Loading=… OnClick=…>` |
| `QuickGrid`, `<table>` de consulta | `VmGrid` (columnas `VmGridColumn`, acciones `VmGridAction`, `OnAction`) |
| JS `alert/confirm` por `IJSRuntime` | `IVmToast` / `IVmConfirm` |

## Íconos (Font Awesome / Bootstrap Icons → Lucide de VIMO)

VIMO **no trae Lucide completo**: trae 84 íconos (`SKILL_DIR/vimo/lib/lucide/iconos-vimo.txt`).
Sólo esos se dibujan en MVC (`data-lucide`) y son los que la skill registra en Blazor. Los más
comunes:

| Antes | Lucide |
|---|---|
| `fa-plus` / `fa-minus` | `plus` / `minus` |
| `fa-pen`, `fa-edit`, `fa-pencil` | `pencil` (o `pen-line` para "firmar / escribir") |
| `fa-trash` | `trash-2` |
| `fa-eye` / `fa-eye-slash` | `eye` / `eye-off` |
| `fa-search` / sin resultados | `search` / `search-x` |
| `fa-filter` | `funnel` (o `list-filter`) |
| `fa-download` / `fa-upload` | `download` / `upload` |
| `fa-file-excel` / `fa-file-pdf` | `file-spreadsheet` / `file-text` (o `file-down` para descargar) |
| `fa-print` | `printer` |
| `fa-copy` | `copy` |
| `fa-check` / `fa-times`, `fa-xmark` | `check` / `x` |
| `fa-check-circle` / `fa-times-circle` | `circle-check` / `circle-x` |
| `fa-exclamation-circle` / `fa-exclamation-triangle` | `circle-alert` / `triangle-alert` |
| `fa-info-circle` | `info` |
| `fa-save`, `fa-floppy-disk` | `save` |
| `fa-paper-plane` | `send` |
| `fa-chevron-*`, `fa-angle-*` | `chevron-left/right/down`, `chevron-first/last` |
| `fa-arrow-*` | `arrow-right`, `arrow-up`, `arrow-down`, `arrow-up-down` (no hay `arrow-left`: usa `chevron-left`) |
| `fa-ellipsis-v` | `ellipsis-vertical` |
| `fa-bars` | `menu` |
| `fa-user` / `fa-users` / `fa-user-edit` | `user` / `users` / `user-pen` |
| `fa-calendar` / `-plus` / rango / con hora | `calendar` / `calendar-plus` / `calendar-range` / `calendar-clock` |
| `fa-clock` / cronómetro | `clock` / `timer` |
| `fa-cog`, `fa-gear` | `settings` |
| `fa-home` | `house` |
| `fa-bell` / `fa-bullhorn` | `bell` / `megaphone` |
| `fa-sync`, `fa-rotate` / deshacer | `refresh-cw`, `rotate-cw`, `rotate-ccw` / `undo-2` |
| `fa-barcode`, `fa-qrcode` | `scan-barcode` |
| `fa-paperclip` | `paperclip` |
| `fa-chart-*` | `trending-up` (no hay íconos de gráfica) |
| `fa-sign-in` / `fa-sign-out` | `log-in` / `log-out` |
| `fa-lock` / `fa-key` / `fa-shield` | `lock` / `key-round` / `shield-check` |
| `fa-box` / `fa-industry` | `package` / `factory` |
| `fa-map-marker` | `map-pin` |
| `fa-external-link` | `external-link` |
| `fa-inbox` | `inbox` |
| `fa-grip-vertical` | `grip-vertical` |
| `fa-language` | `languages` |
| `fa-desktop` | `monitor` |
| `fa-wifi` | `wifi` / `wifi-off` |

**Si ninguno de los 84 sirve**, no uses otro set ni dibujes uno a mano: elige el más cercano de
la lista y, si de verdad no hay, **pregunta**. La respuesta típica es agregarlo a VIMO
(`iconos-vimo.txt` en el repo de VIMO); mientras, en Blazor se puede registrar con
`VmIcons.Register("nombre", "<path …/>")` usando el SVG de lucide.dev versión 1.56, y en MVC
como `<svg>` en línea con los mismos atributos que dibuja Lucide.