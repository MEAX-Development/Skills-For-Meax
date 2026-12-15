# translate-system: español, inglés y japonés

Tu sistema queda en tres idiomas, con un selector de banderas en el menú de usuario.

[← Todas las guías](README.md) · [Instrucciones completas de la skill](../plugins/translate-system/skills/translate-system/SKILL.md)

## Qué necesitas

- Un sistema **Blazor Web App** en .NET 8 o superior. MVC y Razor Pages no están cubiertos.
- Python 3.

## Cómo se usa

```
/translate-system
```

Recorre todas las pantallas, cambia los textos fijos y genera las traducciones con los términos
aprobados de MEAX. No cambia el diseño ni la lógica.

Vuelve a correrla cuando agregues pantallas: solo traduce lo que falte.

## Cómo se elige el idioma

1. El que la persona escogió en el menú.
2. El que tiene en MEAX One.
3. Español.

Si cambia su idioma en MEAX One, ese vuelve a mandar. Las fechas, los números y la moneda **no
cambian** con el idioma.

## Qué queda en tu proyecto

| Archivo | Para qué |
|---|---|
| `Resources/es.json`, `en.json`, `ja.json` | Las traducciones |
| `Localization/` | El motor de idiomas |
| `Components/Layout/LanguageMenu.razor` | El selector del menú |
| `wwwroot/js/mo-language.js` | El cambio de idioma en el navegador |

## Trabajar después

### Agregar un texto

1. Escríbelo en **inglés** dentro de `L["..."]`. Esa es la llave, aunque tu sistema esté en español:

   ```razor
   <h1>@L["New request"]</h1>
   <input placeholder="@L["Search..."]" />
   <p>@L["Request {0} was approved", folio]</p>
   ```

2. Agrega la misma llave a los tres archivos de `Resources`:

   | Archivo | Línea |
   |---|---|
   | `en.json` | `"New request": "New request"` |
   | `es.json` | `"New request": "Nueva solicitud"` |
   | `ja.json` | `"New request": "新規申請"` |

También puedes escribir solo el paso 1 y correr la skill para que llene las traducciones.

Fuera del marcado:

| Dónde | Cómo |
|---|---|
| Bloque `@code` | `L["Saved"].Value` |
| Servicios y clases estáticas | `Loc.T("Draft")` · `Loc.T("{0} rows", n)` |
| JavaScript | `moT('Delete this row?')` |

### Corregir una traducción

Edita el valor en `Resources/<idioma>.json`. En el servidor se aplica sola, sin reiniciar. Haz el
mismo cambio en el repositorio para que la siguiente publicación no lo pierda.

### Reglas para no romperlas

- **Frases completas.** `L["Showing {0} of {1}", a, b]`, no pedazos unidos: en japonés cambia el orden.
- **Nunca `L[$"..."]`** ni llaves armadas con variables.
- **No compares con texto traducido.** Los filtros y los `switch` usan valores fijos; solo se traduce
  lo que se muestra.
- **La llave distingue mayúsculas.** Antes de crear una, busca si ya existe.

## Qué no se traduce

- Datos capturados o de la base: nombres, comentarios, catálogos.
- Folios, números de parte, siglas y claves de formato.
- Formatos oficiales impresos o exportados.
- Correos, porque no se sabe el idioma de quien los recibe.
- Historiales guardados en la base.

## Comprobar que quedó bien

La skill valida al terminar. Para repetirlo, pídele a Claude "valida las traducciones" o corre el
script de este repositorio:

```powershell
python plugins/translate-system/skills/translate-system/scripts/i18n_check.py <carpeta del proyecto>
```

Debe terminar en **RESULTADO: OK**. Agrega `--hardcoded` para ver textos que quedaron fijos; esa lista
puede incluir falsos positivos.

En el navegador:

- [ ] El menú muestra las tres opciones y marca la activa.
- [ ] Al cambiar de idioma sigues en la misma página.
- [ ] Los textos largos no rompen botones ni encabezados.
- [ ] Los formularios siguen respondiendo después del cambio.

## Problemas comunes

| Qué ves | Qué revisar |
|---|---|
| Un texto sale en inglés | Falta su traducción en `es.json` o `ja.json` |
| El idioma no cambia | En `Program.cs`, `UseMeaxLocalization()` va justo después de `UseAuthentication()` |
| `L` no existe en un componente | Falta `@inject IStringLocalizer<SharedResource> L` en el `_Imports.razor` de esa carpeta |
| En el servidor no hay traducciones | Falta `<Content Update="Resources\*.json" ... />` en el `.csproj` |
| Las banderas se ven como "MX", "US", "JP" | Es normal: Windows no trae emojis de banderas |
