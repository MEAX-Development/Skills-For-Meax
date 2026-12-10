---
name: meax-style
description: Le da a un sistema MEAX (Blazor Web App o MVC/Razor Pages, .NET 8+) la vista de VIMO, el estándar de diseño de MEAX. Lee el estilo que tiene hoy (MEAX ON v2 mo-*, Bootstrap, Font Awesome, CSS propio) y lo cambia por la librería VIMO (tokens --vm-*, clases vm-*, componentes Vm*, Inter, Lucide), copiada dentro del proyecto. Reacomoda cada pantalla a su patrón (lista, captura, detalle, tablero) sin tocar la lógica y sin salirse de VIMO, pregunta lo que no puede leer del código y entrega recomendaciones de diseño. Sólo diseño, no conexión. Úsala cuando el usuario diga "meax-style", "/meax-style", "dale la vista de VIMO", "ponle el estilo de VIMO", "intégralo con VIMO", "migra de MEAX ON a VIMO", "cambia el diseño al estándar", o pida actualizar la librería VIMO de un sistema que ya la usa.
---

# meax-style

Deja un sistema con la cara de VIMO: mismo marco, mismos componentes, mismos colores, misma letra.
**Sólo diseño.** El SSO, la sesión, el usuario, el hub y los idiomas son de `connect-meaxone` y
`translate-system`: si ya están, se mudan al marco nuevo sin cambiar su lógica; si no, no se agregan.

`SKILL_DIR` es la carpeta de este archivo (búscala con Glob `**/meax-style/SKILL.md` en `~/.claude`).

| En `SKILL_DIR` | Qué es |
|---|---|
| `vimo/` | La librería VIMO (versión en `vimo/VERSION.txt`). `vimo/guia/index.html` es **la fuente de verdad**; `vimo/guia/ejemplo-*.html`, las pantallas modelo |
| `reference/diseno.md` | Principios, fundamentos, patrones, rediseño, redacción, accesibilidad. **Léelo antes de empezar** |
| `reference/equivalencias.md` | MEAX ON v2, Bootstrap, Blazor de serie y Font Awesome → VIMO |
| `reference/mo-a-vm.json` · `blazor-api.md` · `departamentos.json` | Tabla oficial mo→vm, parámetros de cada `Vm*`, color e ícono de cada departamento |
| `scripts/` | `Get-EstiloActual.ps1` (inventario), `Install-Vimo.ps1` (copia la librería), `Test-Vimo.ps1` (revisión) |

Para el marcado de un componente, no adivines: `Grep '<section class="doc" id="<id>"'` en la guía y
lee esa sección (`botones`, `formularios`, `datos`, `modales`, `navegacion`, `retro`, `progreso`,
`graficas`, `carga`, `marco`, `patrones`…).

## Reglas

1. **Sólo VIMO.** Tokens `--vm-*`, clases `vm-*`, componentes `Vm*`, Inter y los 84 íconos de Lucide
   de `vimo/lib/lucide/iconos-vimo.txt`. Cero hex, cero fuentes, sets de íconos o librerías de UI
   ajenas. Lo que no exista en VIMO se pregunta; nunca se inventa un componente "parecido".
2. **La lógica no se toca.** Bindings, eventos, validaciones, rutas, consultas, nombres de campos y
   llaves de traducción (`L["…"]`) quedan iguales. Cambia marcado y estilos.
3. **No intuyas.** Lo que no se lee del código se pregunta, junto y una sola vez por paso (abajo).
4. **Relativo al PathBase.** Los sistemas viven en `meax.one/SISTEMA`: `vimo/…` en Blazor y `~/vimo/…`
   en MVC, nunca `/vimo/…`.
5. **Creativa dentro del estándar.** Cada pantalla debe quedar mejor, no sólo repintada
   (`diseno.md` → Rediseño). Lo que cambie la estructura o el flujo, se propone y se pregunta.
6. **Concisa.** Avisa en una línea al empezar cada paso. Nada de reportes largos a mitad del trabajo.

## Flujo

### 0. Revisión previa

- Tipo y framework: `Install-Vimo.ps1` y `Get-EstiloActual.ps1` lo dicen. Sólo Blazor y MVC/Razor
  Pages en net8.0+; otro tipo (WPF, WinForms, React…) → detente y dilo.
- Respaldo: si es repo git, avisa si hay cambios sin commit y trabaja en una rama
  `vimo-style`. Si **no** es git, copia la solución a `<carpeta>.respaldo-<yyyyMMdd-HHmm>` sin `bin`,
  `obj`, `.vs` ni `node_modules` (robocopy desde PowerShell; salida < 8 es éxito).
- **Modo actualización**: si existe `wwwroot/vimo/VERSION.txt`, sólo corre `Install-Vimo.ps1`,
  compara versiones, revisa con `Test-Vimo.ps1` y arregla lo que la versión nueva cambie.

### 1. Inventario (sin editar)

```powershell
& "SKILL_DIR\scripts\Get-EstiloActual.ps1" -Ruta <solución>
```

Con eso y leyendo `App.razor`/`_Layout.cshtml`, el layout, el CSS propio y 2 o 3 pantallas
representativas, arma el plan y **muéstralo antes de editar**:

- Estilo dominante y lo que se va (Bootstrap, Font Awesome, Montserrat/Google Fonts, plantilla
  MEAX ON, librería de componentes…).
- Tabla **pantalla → patrón → cambios de diseño que propones** (una línea por pantalla).
- Lo que el sistema ya trae de otras skills y cómo se muda al marco.
- Las preguntas del paso 2.

### 2. Preguntas (sólo las que apliquen, todas juntas)

- **Departamento** del sistema (de `departamentos.json`), si no se deduce del código o del nombre.
- **Nombre** que se mostrará en la barra superior, si el actual no es claro.
- **Uso en planta**: ¿alguna pantalla se usa de pie, en táctil o en kiosco?
- **Colores con significado** (estados, prioridades, tipos) cuyo equivalente en VIMO no sea obvio.
- **Funciones sin equivalente** (Excel con SheetJS, escáner, paneles propios, selector de íconos).
- **Cambios de estructura** que propones (fusionar pantallas, mover campos, cambiar la acción principal).
- **Idiomas**: si el sistema no usa translate-system, el menú del usuario de VIMO trae selector de
  idioma: pregunta si se deja o si el sistema no muestra menú de usuario.

### 3. Librería y marco

```powershell
& "SKILL_DIR\scripts\Install-Vimo.ps1" -Ruta <solución>
```

Copia `wwwroot/vimo/` y, en Blazor, deja el paquete `Vimo.Blazor` (fuente local `paquetes/`) y la
sección `Vimo` de `appsettings.json`: `Url` (la librería local), `Lang: "es"` si no hay
translate-system (sin eso los componentes hablan el idioma de Windows) y `HubUrl` sólo si
connect-meaxone ya dejó `Hub:BaseUrl` (es a donde lleva el logotipo). Después, a mano:

**Blazor.** `Program.cs`:
```csharp
using Vimo.Blazor;
// …
builder.Services.AddVimo();
// … después de builder.Build():
VmIcons.Register(System.Text.Json.JsonSerializer.Deserialize<Dictionary<string, string>>(
    File.ReadAllText(Path.Combine(app.Environment.WebRootPath, "vimo", "iconos-vimo.json")))!);
```
`App.razor`: conserva `<base href>`, `ImportMap`, `HeadOutlet`, rendermode y lo de otras skills; quita
Bootstrap, Font Awesome, Google Fonts y la plantilla vieja.
```razor
<meta name="theme-color" content="#0C1733" />
<link rel="icon" href="vimo/img/vimo-favicon.ico" sizes="32x32" />
<VmAssets Part="VmAssetsPart.Head" />
<link rel="stylesheet" href="@Assets["app.css"]" />          @* lo propio, después de VIMO *@
<link rel="stylesheet" href="@Assets["<Proyecto>.styles.css"]" />
…
<body class="vm-body">
    <Routes />
    <VmAssets Part="VmAssetsPart.Scripts" Grid Charts />  @* sólo lo que se use: Grid Charts Select Sortable Signature Files Agenda *@
    <script src="_framework/blazor.web.js"></script>
</body>
```
En **.NET 8** no existe `@Assets[...]`: usa `href="app.css"` normal. Si al final ya no queda ningún
`.razor.css`, quita el link a `<Proyecto>.styles.css` (da 404). `#blazor-error-ui` pierde su estilo al
quitar el CSS de la plantilla; en `app.css`:
```css
#blazor-error-ui{ display:none; position:fixed; bottom:0; left:0; right:0; z-index:var(--vm-z-toast); align-items:center; gap:var(--vm-space-3); padding:10px var(--vm-space-4); background:var(--vm-danger-bg); color:var(--vm-danger-text); font-weight:600; }
#blazor-error-ui .dismiss{ margin-left:auto; cursor:pointer; }
```
`_Imports.razor`: `@using Vimo.Blazor`. `MainLayout.razor` con el marco:
```razor
<VmShell SkipText="Saltar al contenido">
    <Nav>
        <VmNav Name="<Sistema>">
            <VmNavItem Href="" Match="NavLinkMatch.All" Icon="house" Text="Inicio" />
            <VmNavItem Href="<ruta>" Icon="<ícono>" Text="<Módulo>" />
        </VmNav>
    </Nav>
    <Top>
        <VmTopBar System="<Sistema>" Department="<nombre>" Icon="<d_xx>" Color="<color>">
            @* Lo que ya había en la barra (campana, usuario, idioma) se muda aquí sin cambiar su lógica *@
        </VmTopBar>
    </Top>
    <ChildContent>@Body</ChildContent>
</VmShell>
```
Usuario y sesión: si el layout viejo ya mostraba a la persona y "Cerrar sesión", usa `VmUserMenu`
con **los mismos datos** (`Name`, `Number`, `Initials`) y que `OnSignOut` navegue a la **misma
dirección** que usaba el enlace viejo (`forceLoad: true`). Si había selector de idioma de
translate-system, `OnLanguageChanged` llama a la misma dirección que él (`culture/set?culture=…`) y se
quita su menú viejo. El `<div id="blazor-error-ui">` y el modal de reconexión se quedan, con `vm-*`.

**MVC / Razor Pages.** En `_Layout.cshtml`: `~/vimo/fonts/vimo-fonts.css` y `~/vimo/vimo-template.css`
(con `asp-append-version`), `<body class="vm-body">`, el marco con el marcado de la sección `marco` de
la guía (y `vimo/guia/ejemplo-lista.html` completo como modelo), y al final
`~/vimo/lib/lucide/1.56.0/lucide.min.js` + `~/vimo/vimo-ui.js` y sólo los complementos que se usen
(orden en la sección `integracion`). Íconos con `<i data-lucide="…">`; el del departamento, `<svg>`
en línea con el `svg` de `departamentos.json`.

Compila y abre el sistema: el marco debe verse antes de tocar pantallas.

### 4. Pantallas, una por una

Por cada pantalla, en el orden del plan:

1. Abre su modelo (`vimo/guia/ejemplo-<patrón>.html`) y arma la pantalla con esa estructura.
2. Cambia lo mecánico con `equivalencias.md` y `mo-a-vm.json`; en Blazor prefiere los `Vm*`
   (`blazor-api.md`) sobre el marcado a mano.
3. Aplica el rediseño de `diseno.md` (jerarquía, encabezado, estados vacíos, carga, insignias,
   tablas, formularios, avisos). Si toca estructura o flujo, sólo lo que se aprobó en el paso 2.
4. CSS propio (`app.css`, `*.razor.css`): borra lo que VIMO ya resuelve y reescribe lo que quede con
   tokens. Lo que queda debe ser layout específico del sistema, no un tema paralelo.
5. Compila. Cada 3 o 4 pantallas, `Test-Vimo.ps1` para no acumular.

### 5. Quitar lo viejo

Cuando `Test-Vimo.ps1` ya no encuentre referencias: borra Bootstrap, Font Awesome, la plantilla
MEAX ON (`meaxone-template.css` y parecidos), jQuery si sólo lo usaba Bootstrap, y el paquete de la
librería de componentes ajena. Antes de borrar cada archivo, confirma con Grep que nadie lo
referencia. No borres lo que sea de otras skills (`mo-language.js` se va sólo si su menú ya se mudó).

### 6. Revisión

```powershell
& "SKILL_DIR\scripts\Test-Vimo.ps1" -Ruta <solución>
```

Debe terminar en **0 errores**; cada aviso que quede se arregla o se explica en la entrega. Luego
`dotnet build` y el sistema corriendo en el navegador (vista previa del proyecto o
`dotnet run`): recorre todas las pantallas en escritorio, **tema oscuro**, **Modo planta** y celular
(375 px); prueba Tab/Esc en un modal y un formulario con error. Consola del navegador sin errores de
VIMO (`VIMO: no existe el ícono` = ícono fuera de la lista). Toma capturas del antes y el después de
las pantallas principales.

### 7. Entrega (corta)

- Qué cambió: marco, pantallas por patrón, lo que se borró.
- **Recomendaciones de diseño**: hasta 5, concretas y accionables ("En Detalle del ticket, el
  historial va primero que los adjuntos: es lo que más se consulta"), incluyendo textos que conviene
  reescribir y lo que convendría proponer para la librería VIMO.
- Lo que queda pendiente o no se pudo verificar.
