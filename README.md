# Skills-For-Meax

Skills de [Claude Code](https://code.claude.com) para los sistemas internos de MEAX, publicados
como marketplace de plugins.

**¿Vas a usarlas en tu sistema?** Empieza por las [guías para desarrolladores](docs/README.md).

| Plugin | Qué hace |
|---|---|
| [`translate-system`](plugins/translate-system/skills/translate-system/SKILL.md) | Traduce un sistema Blazor Web App (.NET 8+) a Español, English y 日本語. Instala `Resources/{es,en,ja}.json`, toma el idioma del claim `Idioma` del JWT de MEAX One, agrega el selector con banderas en el menú de usuario, reemplaza los textos de todas las pantallas y valida que no falte nada. |
| [`connect-meaxone`](plugins/connect-meaxone/skills/connect-meaxone/SKILL.md) | Vincula un sistema .NET (Blazor o MVC) a MEAX One como satélite. Solo pregunta el código del sistema y la carpeta de publicación. Instala el SSO del hub con cookie propia, el login de desarrollo y el latido; deja las URLs relativas al PathBase; arma la configuración del servidor sin mostrar secretos; publica con respaldo y `app_offline`; verifica el SSO y entrega el SQL de registro en `meax_db`. |
| [`meax-vault`](plugins/meax-vault/skills/meax-vault/SKILL.md) | Cifra los archivos que un sistema .NET 8+ guarda en la NAS (`\\10.228.26.223\Proyectos`). Pregunta dónde se guardan, sugiere el nombre del proyecto en inglés con el esquema `NN_Nombre` y crea su carpeta con el marcador `.meax-vault.json`. Instala la librería MeaxVault, que cifra y descifra sola con la clave de la variable de entorno `MEAX_VAULT_KEY`. Cambia la E/S de archivos conservando diccionarios, base de datos y lógica; crea la clave de desarrollo, prueba y deja lista la migración de los archivos existentes. Nunca pide ni muestra claves. |
| [`meax-style`](plugins/meax-style/skills/meax-style/SKILL.md) | Le da a un sistema Blazor o MVC (.NET 8+) la vista de VIMO. Hace inventario del estilo actual (MEAX ON v2, Bootstrap, Font Awesome, CSS propio), copia la librería VIMO dentro del proyecto (versión fija, sin depender del hub), cambia el marco y cada pantalla a su patrón (lista, captura, detalle, tablero) sin tocar la lógica, pregunta lo que no puede leer del código y entrega recomendaciones de diseño. Sólo diseño: la conexión y los idiomas son de las otras skills. |

## Instalación

**Si el administrador lo habilitó en claude.ai:** no hay que hacer nada. Se sincroniza solo con
Claude Code al abrir una sesión.

**Manual, desde Claude Code:**

```
/plugin marketplace add MEAX-Development/Skills-For-Meax
/plugin install translate-system@skills-for-meax
/plugin install connect-meaxone@skills-for-meax
/plugin install meax-vault@skills-for-meax
/plugin install meax-style@skills-for-meax
```

Para traer cambios: `/plugin marketplace update skills-for-meax`.

## Uso

Guía paso a paso de cada skill: [connect-meaxone](docs/connect-meaxone.md) ·
[translate-system](docs/translate-system.md) · [meax-style](docs/meax-style.md) ·
[meax-vault](docs/meax-vault.md).

Dentro del repo del sistema, en Claude Code:

```
/translate-system
```

o pídelo con tus palabras ("traduce este sistema a español, inglés y japonés"). Sirve también
para completar traducciones de un sistema que ya la usa.

```
/connect-meaxone
```

o "conecta este sistema a MEAX One". Pregunta solo el código del sistema (el `code` de
`meax_all_system`) y la carpeta de publicación (`\\meaxs066\inetpub\Services\<Carpeta>`).
El registro en `meax_db` y el alias de IIS los hace IT; la skill entrega el SQL y la lista.

```
/meax-vault
```

o "cifra los archivos de este sistema". Pregunta en qué carpeta de la NAS se guardarán los
archivos (ej. `\\10.228.26.223\Proyectos\01_rh`) y si hay archivos existentes que migrar.
Ve [MEAX Vault](#meax-vault-archivos-cifrados) abajo.

```
/meax-style
```

o "dale la vista de VIMO a este sistema". Primero enseña el inventario y el plan por pantalla, y
pregunta lo que necesite (departamento, uso en planta, cambios de estructura). Sirve igual para un
sistema nuevo, uno con MEAX ON v2 o uno con Bootstrap, y para actualizar la librería de uno que ya
la usa.

**Requisitos en el equipo:** Python 3 (translate-system), PowerShell y el .NET SDK del sistema.
Para publicar, acceso a la carpeta del servidor. Para `meax-vault`, acceso a la NAS de Proyectos.

## MEAX Vault: archivos cifrados

Cada sistema guarda sus archivos en su carpeta de proyecto de la NAS, cifrados (`.fgs`). La base
de datos y el código siguen usando las mismas rutas (`contrato.pdf`); en disco queda
`contrato.pdf.fgs`.

```
\\10.228.26.223\Proyectos\<NN_area>\<NN_Proyecto>\      ej. 01_rh\00_Example
    .meax-vault.json         marcador: área, proyecto, variable e ids públicos (nunca una clave)
    Contracts\a.pdf.fgs      AES-256 + HMAC-SHA256, verificado antes de descifrar
```

**Claves:**

| Dónde | Variable `MEAX_VAULT_KEY` | Quién la crea |
|---|---|---|
| Producción (meaxs066 y meaxs013) | Variable de **máquina** con la clave de producción, la misma en los dos (id `e502804c1d1064d2`) | El responsable de las claves, con su frase (`Instalar-ClaveProduccion.ps1 -Servidor <equipo>`). Ya está instalada en ambos. |
| Desarrollo | Variable de **tu usuario**, aleatoria, una sola para todos tus proyectos | La skill, la primera vez que la usas (`Initialize-ClaveDesarrollo.ps1`). |

- Cada sistema deriva al arrancar la clave de **su** proyecto: HKDF de `MEAX_VAULT_KEY` con el
  área y proyecto del marcador. Un proyecto no puede abrir los archivos de otro.
- La clave nunca va en appsettings, web.config, código, logs ni commits. Solo se manejan el
  nombre de la variable y los ids públicos.
- Si la clave no es la que espera el marcador, el sistema **no arranca** (así nunca cifra con
  una clave equivocada). El log dice qué falta.
- En desarrollo se usa `C:\MeaxVaultDev\<area>\<proyecto>`, nunca la NAS.
- La clave de desarrollo es de cada persona: si se borra o cambia, los archivos de prueba de
  `C:\MeaxVaultDev` ya no abren (se borra la carpeta y se vuelve a correr la skill).

**Al publicar un sistema en meaxs066 o meaxs013:**

1. IIS solo ve una variable de máquina nueva después de reiniciarlo una vez
   (`net stop was /y` y `net start w3svc`; reinicia todos los sitios).
2. La cuenta del app pool necesita **Modificar** en la carpeta del proyecto en la NAS.
3. Migrar los archivos existentes, desde la carpeta publicada y en una consola nueva de
   administrador:

   ```
   dotnet .\<App>.dll --meax-vault-migrar --meax-vault-listar
   dotnet .\<App>.dll --meax-vault-migrar
   ```

   Cifra, verifica por hash y solo entonces quita el original. Lo que viene de la carpeta vieja
   (`MeaxVault:RaicesAnteriores`) se copia cifrado y el original se conserva hasta que se borre a
   mano. Al terminar: `"LeerSinCifrar": false` en `appsettings.json`.

**Recuperación:** si se pierde un archivo, un servidor o la variable, el responsable de las claves
restaura cualquier archivo de la NAS con la ventana "MEAX Vault · Recuperación" y su frase
secreta. Esa herramienta y la frase **no** están en este repo.

## Mantenimiento

- **Glosario** (`plugins/translate-system/skills/translate-system/glossary/`): son las
  traducciones aprobadas que se reusan entre sistemas, para que todos usen los mismos términos.
  Solo lo actualiza el mantenedor. Para sumar las llaves de un sistema recién traducido, sin
  cambiar las que ya están:

  ```
  python plugins/translate-system/skills/translate-system/scripts/i18n_check.py <proyecto> --to-glossary plugins/translate-system/skills/translate-system/glossary
  ```

- **Terminología** (`glossary/terms.tsv`): inglés → español → japonés, generada del
  `glossary.tsv` del Traductor (v3: Diccionario Técnico MEAX). No se edita a mano: se corrige
  en el Traductor y se regenera:

  ```
  python plugins/translate-system/skills/translate-system/scripts/terms_from_traductor.py <Traductor>/Traductor/glossary.tsv plugins/translate-system/skills/translate-system/glossary/terms.tsv
  ```

  Las llaves completas de `es.json`/`ja.json` le ganan: son las traducciones de pantalla
  aprobadas ("Resume" en una pantalla es *Reanudar*, no *currículum*).

- **MEAX Vault** (`plugins/meax-vault/skills/meax-vault/`):
  - `config/meax-vault.json`: raíz de la NAS, nombre de la variable, id público de la clave de
    producción, servidor y carpeta de desarrollo. Si el responsable **rota** la clave de
    producción, aquí se cambia `idClaveProduccion` (solo el id, nunca la clave).
  - `templates/MeaxVault/`: la librería C# que se copia a cada sistema. Si cambia, los sistemas
    se actualizan con `scripts/Install-LibreriaVault.ps1 -Csproj <proyecto.csproj> -Actualizar`.
    El formato `.fgs` está en `reference/formato.md` y debe seguir siendo compatible con la
    ventana de recuperación.
  - Antes de publicar un cambio a la librería, compílala con `TreatWarningsAsErrors` en .NET 8 y
    prueba subir, bajar, borrar y migrar en un sistema de prueba.

- **meax-style** (`plugins/meax-style/skills/meax-style/`): `vimo/`, `paquetes/` y los JSON y
  `blazor-api.md` de `reference/` son **copia generada** del repo de VIMO; no se editan a mano. Cada
  vez que cambie `wwwroot/vimo/` o el paquete `Vimo.Blazor` en VIMO:

  ```
  powershell -File plugins/meax-style/skills/meax-style/scripts/Update-DesdeVimo.ps1 -Vimo <repo Vimo>
  ```

  Lo que sí se edita a mano: `SKILL.md`, `reference/diseno.md` y `reference/equivalencias.md`. Los
  sistemas ya migrados se actualizan corriendo la skill otra vez (modo actualización).

- **Publicar:** el proceso completo, para una skill nueva o un cambio, está en
  [Publicar skills](docs/publicar-skills.md). Una skill nueva, además de fusionarse a `main`, se activa
  una vez en la configuración administrada de claude.ai; si no, no le llega a nadie.

- **Versiones:** `translate-system`, `connect-meaxone` y `meax-style` no fijan `version` a propósito,
  así que cada push a `main` es una versión nueva. Con la sincronización automática de la
  organización, el cambio les llega a todos en su siguiente sesión de Claude Code. `meax-vault` sí fija
  su versión, en tres lugares que deben decir lo mismo: si no la subes, el cambio no llega. Ve "Al
  publicar una versión nueva de esta skill" en su [`SKILL.md`](plugins/meax-vault/skills/meax-vault/SKILL.md).

- **Guías** (`docs/`): si cambia lo que una skill pregunta, instala o deja en el proyecto, actualiza
  también su guía.

Mantenedor: Fabian Gonzalez.
