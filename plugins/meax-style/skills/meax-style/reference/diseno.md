# Diseño VIMO, en corto

La fuente de verdad es `SKILL_DIR/vimo/guia/index.html` (y sus 5 `ejemplo-*.html`). Esto es el
resumen para decidir rápido; para el marcado exacto de un componente, lee su sección de la guía.

## Principios (deciden cualquier duda)

1. **Consistencia antes que creatividad.** Se arma con lo que ya existe; si falta algo, se propone para todos.
2. **Claridad antes que decoración.** Sin degradados, brillos ni animaciones en bucle propios (los de la librería, como el menú y las gráficas de área, ya vienen). El color comunica estado o acción, nunca adorna.
3. **Hecho para la planta.** Funciona con guantes, en pantalla táctil y con luz difícil.
4. **Accesible por defecto.** Contraste, teclado y lector de pantalla no son extras.
5. **Una acción principal por pantalla.** Lo demás es secundario o va en un menú ⋮.

## Fundamentos

| Tema | Regla |
|---|---|
| Color | Sólo tokens `--vm-*`. Marca: `--vm-navy` (menú, texto), `--vm-action` (botones, enlaces, foco, opción elegida; `--vm-blue` es sólo para el degradado del menú y del login), `--vm-sky` (sólo acento, **nunca** texto sobre claro), `--vm-mist` (fondos suaves). Neutros: `--vm-text`, `--vm-text-2`, `--vm-text-muted`, `--vm-border*`, `--vm-bg`, `--vm-surface` |
| Estados | `success` (completado, aprobado), `warning` (pendiente, en riesgo), `danger` (error, vencido, rechazado), `info` (en proceso), `neutral` (borrador). Cada uno con `--vm-<estado>-bg` / `-text`. **Siempre con texto o ícono**, nunca sólo color |
| Gráficas | `--vm-chart-1` … `-6` en ese orden; el color sigue a la entidad; verde/ámbar/rojo sólo para estados; nunca dos ejes Y |
| Departamento | Color en `--dc` (de `reference/departamentos.json`). La librería lo pinta vivo en el ícono del menú y de la barra. Cualquier color de datos (departamento, área, tipo) debe dar al menos 3:1 con blanco (4.5:1 si lleva texto encima); si uno de la base no pasa, dilo y propón otro |
| Tipografía | Sólo Inter (local, en `vimo/fonts/`). Escala: display 36 · h1 28 · h2 20 · h3 16 · cuerpo 14 (16 en planta) · pequeño 13 · leyenda 12 (mínimo). Tokens `--vm-type-*`. Pesos 400–700. Números con `tabular-nums` (`.vm-data`). Tipo oración, **nunca** textos completos en mayúsculas |
| Espacio | Múltiplos de 4: `--vm-space-1` (4) · 2 (8) · 3 (12) · 4 (16) · 5 (20) · 6 (24) · 8 (32) · 12 (48) |
| Forma | `--vm-radius` 10 (botones, campos) · `-lg` 14 (tarjetas, paneles, modales, tablas) · `-sm` 8 (piezas internas) · `-pill` (insignias, chips). Tarjetas con `--vm-shadow-card` (ya trae un filo fino y sombra ligera: **no** les pongas `border` ni `box-shadow` propios). Una tabla dentro de una tarjeta va sin marco ni sombra propios (la librería se los quita: sin doble marco); desplegables `--vm-shadow-sm`; modales `--vm-shadow-lg` |
| Capas | menú 100 · desplegable 200 · cajón 300 · modal 400 · toast 500 · tooltip 600 (`--vm-z-*`) |
| Densidad | Oficina: control 36 px, fila 40. **Modo planta** (`body.vm-planta`, lo enciende la persona): control 44, fila 52, cuerpo 16. No se diseña aparte: se usan los tokens y crece solo |
| Movimiento | hover 120 ms · menú 200 · modal 300 · gráficas ≤ 800 (`--vm-dur-*`). Respeta reducir movimiento |
| Tamaños | celular < 768 · tableta 768–1099 · escritorio ≥ 1100. Contenido máx. 1440 px (`--vm-main-max`) |
| Íconos | Sólo los **84 de Lucide 1.56 que trae VIMO** (`vimo/lib/lucide/iconos-vimo.txt`; trazo 1.75, color del texto). Blazor: `<VmIcon Name="…"/>` o `Icon="…"` del componente. MVC: `<i data-lucide="…" width="18" height="18" aria-hidden="true"></i>`. Sin Font Awesome, Bootstrap Icons, Material ni emojis como ícono. Tabla de cambio en `equivalencias.md` |
| Oscuro | `<html data-theme="dark">` lo cambian los tokens; los componentes no cambian de clase. Lo que se escriba a mano también debe usar tokens o se verá mal en oscuro |

## Marco (igual en todos los sistemas)

Menú lateral azul marino (módulos del sistema) + barra superior blanca + área de trabajo.

| Nivel | Dónde | Ejemplo |
|---|---|---|
| Plataforma | Logotipo arriba del menú | VIMO |
| Departamento | Subtítulo de la barra superior, con su color | Calidad |
| Sistema | Texto más grande de la barra superior | Desviaciones |
| Pantalla | Título de la página con migas | Calidad › Desviaciones › Nueva |

El menú tiene los **módulos**, no acciones. Opción activa con `aria-current="page"`. Contadores
sólo si significan pendientes, y desaparecen en cero.

## Patrones de pantalla

Cada pantalla es uno de estos. Ábrelo antes de rediseñar: `vimo/guia/ejemplo-<patrón>.html`.

| Patrón | Para qué | Piezas |
|---|---|---|
| **Lista** | Consultar y filtrar | Migas, título, acción principal arriba a la derecha, pestañas con contador (vistas), fila de filtros, tabla. El folio es enlace al detalle; exportar exporta lo que se ve |
| **Captura** | Crear o editar | Insignia de estado, secciones numeradas, partidas, resumen fijo, barra de acciones abajo (`.vm-actionbar`) con "cambios sin guardar" (el toast se acomoda solo encima de ella). Una acción principal; Borrador y Cancelar secundarias; Cancelar con cambios pide confirmación |
| **Detalle** | Revisar y aprobar | Estado y acciones arriba, stepper del flujo, datos (`.vm-dl`), partidas, historial (`VmTimeline`) |
| **Tablero** | Indicadores | Periodo con `.vm-segment`, fila de KPI (`.vm-kpi`) con tendencia en `.vm-kpi-delta` (`is-good` / `is-bad`), gráficas (`VmChart`, `type: 'area'` para tendencias), tabla de excepciones. Sin cuadros de ícono en los KPI ni minigráficas |
| **Home** | Sólo el hub | No aplica a sistemas |

## Rediseño: lo que se le pide a la skill

Dentro de VIMO hay mucho margen. Por pantalla, busca y aplica (avisando qué hiciste):

- **Jerarquía**: una acción principal (`primary`); el resto `secondary`, `ghost` o al menú ⋮. Tres botones primarios juntos son una señal de diseño roto.
- **Encabezado**: título claro + subtítulo de una línea + migas. Las acciones de pantalla van ahí, no regadas.
- **Estados vacíos con salida**: "Aún no hay órdenes. Crea la primera" + botón. Nunca "No hay datos".
- **Carga honesta**: esqueleto en la primera carga de listas, botón cargando en acciones cortas, nunca un spinner a pantalla completa para algo de 1 s.
- **Estados con insignia**: el texto de estado ("Aprobada") se vuelve `VmBadge`/`.vm-badge is-*` con el color que le corresponde. Las insignias son de color sólido con texto blanco: no les cambies fondo, borde ni color.
- **Tablas que se usan**: columnas numéricas a la derecha y tabulares, moneda con MXN en el encabezado, acciones con el registro en su nombre ("Editar OV-0151"), acciones destructivas con confirmación.
- **Formularios que guían**: etiqueta visible arriba, ayuda debajo, "(opcional)" en vez de asteriscos, errores junto al campo y resumen arriba, campos agrupados en secciones con `.vm-form-grid`.
- **Avisos**: `alert()`, toastr, SweetAlert, notyf y mensajes en `<div>` → toast (`IVmToast` / `VmToast`) para confirmar lo que ya pasó, y `VmAlert` para lo que debe quedarse. El toast sale abajo a la derecha, en color sólido según el estado y con barra de tiempo; no le cambies lugar ni color. Para deshacer, usa su opción `action` (se queda fijo hasta que la persona decide). Pasar un mensaje a toast puede tocar una o dos líneas de C# (inyectar `IVmToast` y llamarlo donde se ponía el mensaje): es diseño, pero dilo. `confirm()` → `IVmConfirm` / `data-vm-confirm` con el verbo en el botón ("Eliminar orden").
- **Tablero**: si una pantalla muestra números sueltos, ármalos como KPI con su tendencia (`.vm-kpi-delta`) y una gráfica de área, no como texto.
- **Planta**: si la pantalla se usa de pie (captura en línea, escaneo, kiosco), revisa que funcione en Modo planta: botones grandes, sin hover como única pista, sin tablas anchas.

**Pregunta antes** de: quitar o fusionar pantallas, mover campos entre pasos, cambiar el orden de
un flujo, ocultar información, o cambiar qué es la acción principal. Eso es del dueño del sistema.

## Redacción

Claro, breve y de tú. Botones con verbo + objeto ("Guardar orden", no "OK"). Confirmaciones que
dicen qué se va a hacer ("¿Eliminar la orden OV-0151?" → "Eliminar orden"). Errores que dicen cómo
arreglarlo ("Escribe un RFC de 12 o 13 caracteres"). Etiquetas sin dos puntos ni mayúsculas.
Formatos es-MX: 28/10/2026 · 28 oct 2026 · 16:42 · $126,938.80 · 1,284 · 12.5 %.

Si el sistema ya está traducido (`L["..."]`), **no cambies las llaves**: los textos son de
translate-system. Sólo sugiere en la entrega los textos que conviene reescribir.

## Accesibilidad (WCAG 2.2 AA)

Contraste 4.5:1 en texto (3:1 en texto ≥ 24 px, casillas y bordes de interruptores) · el color
nunca es la única señal · todo funciona con teclado, Esc cierra capas · foco visible con
`:focus-visible`, nunca `outline:none` sin reemplazo · `<button>`, `<a href>`, `<input>` con
`<label>`, nunca `onclick` en un `<div>` · error con `aria-describedby` · modales atrapan y
regresan el foco · toasts `role="status"` · encabezados de tabla con `scope` · áreas táctiles de
24 px (44 en planta) · botón sólo con ícono lleva `aria-label`.

## Lo que VIMO no tiene

- **Excel con SheetJS y escáner QR (html5-qrcode)**: no vienen en la librería. Si el sistema los
  usa, se conserva su librería tal cual y se viste con `vm-*`; no se inventa un reemplazo.
- **Paneles laterales, popovers propios, selector de íconos**: VIMO tiene cajón (`.vm-drawer`),
  menú (`.vm-menu`) y modal. Si no encaja, **pregunta** y anótalo como propuesta para la librería.
