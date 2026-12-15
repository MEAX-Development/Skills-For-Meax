---
name: meax-vault
description: Cifra los archivos que guarda un sistema .NET de MEAX (Blazor, MVC, Razor Pages o API, .NET 8+) en la NAS \\10.228.26.223\Proyectos. Pregunta dónde se guardarán los archivos, lee el esquema NN_nombre de esa carpeta y sugiere el nombre del proyecto en inglés (ej. 00_Example), crea la carpeta, su árbol y el .meax-vault.json. Instala la librería MeaxVault, que cifra y descifra sola con la clave de la variable de entorno MEAX_VAULT_KEY del servidor. Cambia las lecturas y escrituras de archivos del sistema conservando sus diccionarios y su lógica, crea la clave aleatoria de desarrollo, prueba el sistema y deja lista la migración de los archivos existentes. Nunca pide, muestra ni guarda claves. Úsala cuando el usuario diga "meax-vault", "/meax-vault", "Encrypt-Meax", "cifra los archivos del sistema", "encripta los archivos", "guarda los archivos cifrados en la NAS", "conecta el sistema a la bóveda" o "migra los archivos a la NAS cifrados".
---

# meax-vault

Deja un sistema de MEAX guardando sus archivos **cifrados** en su carpeta de proyecto de la NAS:

```
\\10.228.26.223\Proyectos\<NN_area>\<NN_Proyecto>\     ← carpeta del proyecto (nombre en inglés)
    .meax-vault.json                                    ← marcador (solo datos públicos)
    Contracts\contrato-123.pdf.fgs                      ← archivos cifrados (.fgs v2)
```

- **Clave:** cada sistema la deriva al arrancar. Usa la variable de entorno de máquina `MEAX_VAULT_KEY` del servidor
  (meaxs066 o meaxs013, la misma clave en los dos) y el área/proyecto del marcador.
  - En desarrollo, `MEAX_VAULT_KEY` es una clave aleatoria de tu usuario.
  - Detalle técnico: `reference/formato.md`.
- **Rutas:** el sistema sigue usando las mismas rutas lógicas (`contrato-123.pdf`). La base de datos y los
  diccionarios no cambian; en disco queda `contrato-123.pdf.fgs`.
- **Recuperación:** si algo se pierde, la ventana "MEAX Vault · Recuperación" (con la frase del responsable)
  restaura cualquier archivo de la NAS.

`SKILL_DIR` es la carpeta de este `SKILL.md`. Con el plugin instalado está dentro de `~/.claude/plugins/`. Si no la
conoces, búscala con Glob `**/meax-vault/SKILL.md`. La configuración está en `SKILL_DIR/config/meax-vault.json`:
- `raizNas`
- `variable`
- `idClaveProduccion`
- `servidores` (los de producción: meaxs066 y meaxs013)
- `carpetaDesarrollo`

Los scripts son PowerShell 5.1+. Córrelos con `powershell -NoProfile -ExecutionPolicy Bypass -File "<SKILL_DIR>\scripts\<script>.ps1" ...`.
Todos devuelven JSON.

## Paso 0 · ¿Es la versión vigente?

Antes de cualquier otra cosa corre `scripts/Test-VersionSkill.ps1 -Proyecto <carpeta del repo del sistema>`.

- `skillAlDia: false` → dile al usuario que su skill está desactualizada (la que tiene y la publicada) y que la
  actualice: en la app de Claude, el plugin `meax-vault` de la biblioteca de la organización; en Claude Code con el
  marketplace de GitHub, `claude plugin marketplace update skills-for-meax`. Pregunta si sigues con la vieja o espera
  a actualizarla; una versión vieja puede no conocer pasos que ya se aprendieron.
- `skillAlDia: null` → no hubo red para comparar. Menciónalo en una línea y sigue.
- `libreriaAlDia: false` → el sistema ya tiene MEAX Vault con una copia vieja de la librería. Proponle actualizarla
  con `Install-LibreriaVault.ps1 -Actualizar` (Paso 5) y volver a compilar y probar (Paso 7).
- Cualquier renglón de `avisos` se le pasa al usuario tal cual.

## Reglas que no se rompen

1. **Nunca** pidas, leas para mostrar, imprimas, copies ni guardes el valor de una clave. Esto cubre la de producción,
   la de desarrollo y la frase. Tampoco van en appsettings, web.config, código, logs, commits ni chat.
   - Solo se manejan el **nombre** de la variable (`MEAX_VAULT_KEY`) y los **ids** públicos (16 hex).
   - Si el usuario pega una clave en el chat, dile que la considere expuesta y que el responsable la rote con la
     ventana de recuperación. No la uses.
2. No instales ni cambies `MEAX_VAULT_KEY` en el servidor. Eso lo hace el responsable con `Instalar-ClaveProduccion.ps1`.
   En desarrollo solo se usa `Initialize-ClaveDesarrollo.ps1`, que crea la de tu usuario si no existe.
3. No reinicies IIS ni servicios en los servidores de producción sin que el usuario lo decida. Afecta a todos los sitios.
4. El marcador `.meax-vault.json` solo lo escriben `New-ProyectoVault.ps1` o la ventana de recuperación. El sistema solo lo lee.
5. No borres archivos originales a mano. La migración los borra solo después de verificar el cifrado por hash.
   Si vienen de `RaicesAnteriores`, los conserva.
6. Cambia **solo** la E/S de archivos del almacenamiento del sistema. Conserva los diccionarios, nombres, carpetas
   lógicas, validaciones, permisos y la estructura de la base de datos.
7. **Los appsettings no se imprimen.** Nada de `Get-Content`, `cat`, `type` ni `ConvertFrom-Json` sobre un
   `appsettings*.json`: traen comentarios, PowerShell 5.1 no los acepta y el error de `ConvertFrom-Json` imprime el
   archivo **completo**, con la contraseña de la base. Para consultar la base usa `scripts/Invoke-ConsultaBd.ps1`, que
   lee la cadena por dentro, corre la consulta en una transacción que se deshace y limpia los errores. Para saber qué
   claves trae un appsettings, busca el nombre de la clave con Grep, no leas los valores.

## Paso 1 · Reconocimiento y respaldo

1. Ubica el `.csproj` del sistema (si hay varios, el del sitio web). `Install-LibreriaVault.ps1` exige .NET 8 o superior.
   Si es .NET Framework, detente y explica que primero hay que migrarlo.
2. Respaldo:
   - Si es repo git, revisa `git status`. Si hay cambios sin commit, pregunta si se respaldan con un commit o en una
     rama antes de empezar. Si no es git, copia la carpeta a `<carpeta>.respaldo-meax-vault-<yyyyMMdd-HHmmss>`
     sin `bin`, `obj` ni `node_modules`.
3. Corre `scripts/Find-AccesoArchivos.ps1 -Proyecto <carpeta del proyecto>`. Lee **cada** coincidencia en su
   contexto y arma una tabla para ti con:
   - **dónde se guarda hoy**: la clave de appsettings, la ruta fija, `WebRootPath`/`wwwroot\uploads`, etc.;
   - **cómo se compone la ruta**: diccionarios de categoría → carpeta, nombres con GUID o fecha, subcarpetas por
     año o empleado;
   - **qué guarda la base de datos**: ruta completa, relativa o solo el nombre;
   - **qué NO es almacenamiento del sistema** (no se toca): logs, plantillas del proyecto, archivos estáticos de
     wwwroot, temporales que se borran al terminar, exportaciones que se generan y se descargan al momento.

## Paso 2 · Preguntas (AskUserQuestion)

Haz las preguntas con contexto, no a ciegas.

1. **¿Dónde se guardarán los archivos?** Corre `scripts/Get-EsquemaNas.ps1 -Ruta <raizNas>` para listar las áreas.
   Ofrece como opciones las áreas más probables según el sistema. El usuario puede escribir otra ruta
   (ej. `\\10.228.26.223\Proyectos\01_rh`).
   - Si da la ruta de un proyecto que ya tiene `.meax-vault.json`, úsalo tal cual (otro sistema del mismo proyecto)
     y salta a la pregunta 3.
2. **Nombre del proyecto.** Corre `Get-EsquemaNas.ps1 -Ruta <área> -Nombre "<nombre en inglés>"`. Propón un nombre
   corto en **inglés** y PascalCase, basado en lo que hace el sistema (ej. "Vacations", "SupplierInvoices").
   - El script da el siguiente número libre y la sugerencia (`03_Vacations`), y avisa si choca con otra carpeta.
   - Ofrece la sugerencia como primera opción y una alternativa.
   - El nombre final debe cumplir `^[0-9]{2}_[A-Za-z0-9][A-Za-z0-9_-]*$`.
3. **Subcarpetas.** Propón el árbol a partir de lo que encontraste: las carpetas que hoy arma el código (valores del
   diccionario de categorías, etc.). Si el código crea subcarpetas dinámicas (por año, empleado), no las precrees.
   La librería las crea al guardar.
4. **Archivos existentes.** Si encontraste una carpeta actual con archivos, pregunta si se migran.
   - Normalmente sí. Esas rutas van a `MeaxVault:RaicesAnteriores`.
   - Si la base de datos guarda rutas completas viejas, `RaicesAnteriores` las traduce solas a la NAS. No hay que
     tocar la base de datos.
5. **¿Hay archivos que se sirven por partes?** Videos o audio que se adelantan (`enableRangeProcessing`, respuestas
   206), o cualquier archivo que el código abra y recorra con `Seek`. Lo descifrado se lee **sólo de corrido**: no
   admite saltar a la mitad, así que un video cifrado no se puede adelantar.
   - Sugiere dejarlos **fuera** de la bóveda, en su carpeta de siempre. Suele ser material que no es confidencial
     (tutoriales, videos de ayuda).
   - Si tienen que ir cifrados, la alternativa es leerlos completos a memoria antes de servirlos, y sólo sirve para
     archivos chicos.
   - Lo que se quede fuera no va en `RaicesAnteriores` (la migración se lo llevaría). Ve el Paso 8.

## Paso 3 · Carpeta en la NAS (producción)

```
scripts/New-ProyectoVault.ps1 -Carpeta <área>\<NN_Proyecto> -Subcarpetas "A,B,C"
```

- `-Carpeta` acepta la forma corta `<área>\<NN_Proyecto>` (se completa con `raizNas`) o la ruta completa.
- Crea la carpeta, las subcarpetas y el marcador con `idClaveProduccion` (de la config).
- No necesita la clave de producción.
- Es idempotente: si ya existe con el mismo marcador, solo completa subcarpetas. Si el marcador es de otra clave o de
  otro proyecto, se detiene. Explícale al usuario el error; no lo fuerces.
- Si no hay acceso a la NAS desde este equipo, explícalo. El marcador también se puede crear después con la ventana
  de recuperación ("Completar marcador").

## Paso 4 · Clave y carpeta de desarrollo

1. `scripts/Initialize-ClaveDesarrollo.ps1` crea `MEAX_VAULT_KEY` aleatoria en **tu usuario** si no existe. Si ya
   existe, la conserva. Muestra solo su id. Se niega en los servidores de producción o si la variable existe a nivel máquina.
2. `scripts/New-ProyectoVault.ps1 -Carpeta <área>\<NN_Proyecto> -Subcarpetas "A,B,C" -Desarrollo` crea el espejo
   `C:\MeaxVaultDev\<area>\<proyecto>` con el marcador de tu clave de desarrollo.
3. Avisa: Visual Studio, VS Code o la terminal deben reiniciarse para ver la variable nueva.
   - Los scripts de la skill la leen directo del usuario, así que ya la ven.
   - Un `dotnet run` lanzado desde una terminal que ya estaba abierta **no** la ve. Ve el Paso 7.

En desarrollo **no** se apunta a la NAS: su marcador espera la clave de producción y el sistema no arrancaría.

## Paso 5 · Instalar la librería

1. `scripts/Install-LibreriaVault.ps1 -Csproj <ruta.csproj>` copia `templates/MeaxVault/*.cs` y `LEEME.md` a
   `<proyecto>\MeaxVault\`.
   - Namespace: `MeaxVault`.
   - Si el sdk no es `Microsoft.NET.Sdk.Web`, agrega el paquete `Microsoft.Extensions.Hosting`.
   - Con `-Actualizar` reemplaza una versión anterior.
2. `Program.cs` (antes de `Build()` y justo después):

   ```csharp
   using MeaxVault;
   builder.Services.AddMeaxVault(builder.Configuration);
   var app = builder.Build();
   if (await app.EjecutarMigracionMeaxVaultAsync(args)) return;   // dotnet App.dll --meax-vault-migrar
   ```

   - Con `Startup.cs`: `services.AddMeaxVault(Configuration)` en `ConfigureServices`. La línea de migración va en
     `Main` después de `Build()` (hazlo `async Task Main`).
   - **Migración desde el navegador** (sólo proyectos web; la copia `MeaxVaultMigracionRemota.cs`): junto a los demás
     `Map*`, después de `UseAuthorization`, agrega `app.MapMeaxVaultMigracion("<política de IT>");`.
     - Usa la política más restringida que ya tenga el sistema (la de IT o de administración del sistema). Es
       obligatoria: migrar mueve todos los archivos.
     - Apagada por omisión: la ruta sólo existe con `"MigracionRemota": true`, así que la línea se queda en
       `Program.cs` sin riesgo. Sirve para cuando nadie puede abrir una consola en el servidor (Paso 8).
3. `appsettings.json` (producción). Sin claves:

   ```json
   "MeaxVault": {
     "Raiz": "\\\\10.228.26.223\\Proyectos\\<area>\\<NN_Proyecto>",
     "LeerSinCifrar": true,
     "RaicesAnteriores": [ "<carpeta vieja, si se migra>" ],
     "MigracionRemota": false
   }
   ```

   `appsettings.Development.json`: `"MeaxVault": { "Raiz": "C:\\MeaxVaultDev\\<area>\\<NN_Proyecto>" }`.
   - Agrega `RaicesAnteriores` también en desarrollo solo si quieres probar la importación con una copia.
   - Si la ruta vieja estaba en otra clave de configuración (ej. `Archivos:Ruta`) y el código ya no la usa, quítala.
     Pasa su valor a `RaicesAnteriores`.

## Paso 6 · Cambiar la E/S de archivos

Inyecta `IBovedaArchivos` (singleton) donde se lean o escriban archivos, por constructor o con `@inject` en Razor.

**Rutas:**
- `IBovedaArchivos` acepta rutas **relativas** a `Raiz` (`"Contracts/123.pdf"`) o **completas** dentro de `Raiz`.
- Con `RaicesAnteriores` también acepta las completas viejas.
- Conserva la composición de la ruta; solo cambia la base. Ejemplo:
  `Path.Combine(_config["Archivos:Ruta"], _carpetas[categoria], nombre)` pasa a ser
  `Path.Combine(_carpetas[categoria], nombre)` (relativa), o `Path.Combine(_boveda.Raiz, _carpetas[categoria], nombre)`
  si la base de datos espera la ruta completa.
- Lo que el sistema guardaba en la BD lo sigue guardando igual. **Nunca** agregues `.fgs` a lo que se guarda en la BD
  ni a lo que se muestra.

| Antes | Después |
|---|---|
| `File.WriteAllBytes(p, b)` / `WriteAllBytesAsync` | `_boveda.GuardarBytes(p, b)` / `await _boveda.GuardarBytesAsync(p, b, ct)` |
| `File.WriteAllText(p, t)` | `await _boveda.GuardarBytesAsync(p, Encoding.UTF8.GetBytes(t))` |
| `using var fs = new FileStream(p, FileMode.Create); await formFile.CopyToAsync(fs);` | `await using var s = formFile.OpenReadStream(); await _boveda.GuardarAsync(p, s, ct);` |
| Blazor `IBrowserFile`: `await file.OpenReadStream(max).CopyToAsync(fs)` | `await using var s = file.OpenReadStream(max); await _boveda.GuardarAsync(p, s);` |
| `File.ReadAllBytes(p)` / `ReadAllBytesAsync` | `_boveda.LeerBytes(p)` / `await _boveda.LeerBytesAsync(p, ct)` |
| `File.ReadAllText(p)` | `Encoding.UTF8.GetString(await _boveda.LeerBytesAsync(p))` |
| `File.OpenRead(p)` / `new FileStream(p, Open)` | `await _boveda.AbrirLecturaAsync(p)` (ciérralo con `using`) |
| MVC `PhysicalFile(p, mime, nombre)` | `File(await _boveda.AbrirLecturaAsync(p), mime, nombre)` |
| Minimal API `Results.File(p, ...)` | `Results.Stream(await _boveda.AbrirLecturaAsync(p), mime, nombre)` |
| `File.Exists(p)` | `_boveda.Existe(p)` |
| `File.Delete(p)` | `_boveda.Eliminar(p)` |
| `File.Move(a, b)` / `File.Copy` + borrar | `_boveda.Mover(a, b)` |
| `File.Copy(a, b)` (duplicar) | `await _boveda.GuardarBytesAsync(b, await _boveda.LeerBytesAsync(a))` |
| `Directory.GetFiles(dir)` | `_boveda.Listar(dir).Select(a => a.RutaCompleta)` (rutas lógicas, sin `.fgs`) |
| `new FileInfo(p).Length` | Tamaño real: guárdalo en la BD al subir, o usa `Listar(...).TamanoAlmacenado` (≈ +100 bytes) |
| `Directory.CreateDirectory(...)` dentro de la raíz | Se puede quitar: `Guardar` crea las carpetas |
| Librería que exige una ruta (EPPlus, PdfSharp, ...) | `using var ms = new MemoryStream(await _boveda.LeerBytesAsync(p));` y pásale el stream |

Además:
- **Archivos subidos que se servían desde `wwwroot`** (`UseStaticFiles`, `<img src="/uploads/...">`):
  - deben salir de wwwroot;
  - se sirven por un endpoint que lee con `AbrirLecturaAsync` y respeta la autorización existente.
  - Revisa que nadie más dependa de esa URL.
- **Archivos que se sirven por partes** (`enableRangeProcessing`, `Seek`): si el Paso 2 decidió dejarlos fuera, su
  código **no se toca**: siguen con su carpeta y su `Results.File`/`PhysicalFile`. No los pases por `IBovedaArchivos`.
- **Validaciones** de extensión, tamaño o tipo MIME se quedan igual, antes de guardar.
- **Código síncrono:**
  - Usa `Guardar`, `LeerBytes` y `AbrirLectura`. Son seguros en ASP.NET Core porque no hay SynchronizationContext.
  - En código async prefiere las versiones `Async`.
- **Errores:**
  - `FileNotFoundException` si no existe.
  - `CryptographicException` si el archivo fue alterado o es de otra clave.
  - `UnauthorizedAccessException` si la ruta sale de `Raiz`.
  - Manéjalos donde antes se manejaban los de E/S.

## Paso 7 · Compilar y probar (obligatorio)

1. `dotnet build` sin errores.
2. Arranca el sistema en Development. Si la variable se acaba de crear, cárgala en la misma línea sin mostrarla:
   `$env:MEAX_VAULT_KEY = [Environment]::GetEnvironmentVariable('MEAX_VAULT_KEY','User'); dotnet run`.
   El log debe decir:
   `MEAX Vault listo: C:\MeaxVaultDev\... (área/proyecto, clave del proyecto <id>, producción <id>, librería <versión>)`.
   Si no arranca, el mensaje dice qué falta.
3. Prueba cada flujo que cambiaste: subir, ver o descargar, reemplazar, borrar, listar.
   - Usa la UI o `curl.exe` contra el endpoint.
   - Compara el hash SHA256 del archivo subido contra el descargado.
4. `scripts/Test-ArchivoVault.ps1 -Ruta C:\MeaxVaultDev\<area>\<proyecto>` debe dar `ok: true`, `conError` vacío y
   `sinCifrar` vacío. Solo debe haber `.fgs`.
5. Si hay migración, prueba con una **copia** de algunos archivos viejos:
   - ponla en `RaicesAnteriores` de Development;
   - `dotnet run -- --meax-vault-migrar --meax-vault-listar`;
   - luego `dotnet run -- --meax-vault-migrar`;
   - y abre esos archivos desde el sistema.
   - Un cambio de configuración por línea de comandos (`--MeaxVault:LeerSinCifrar=false`, etc.) va **antes** del
     indicador, o el indicador se escribe `--meax-vault-migrar=true`. Si no, el proveedor de configuración toma el
     argumento que sigue a `--meax-vault-migrar` como su valor y el cambio se pierde sin aviso.
6. Cruza la base contra la carpeta (ve «Comprobar contra la base» en el Paso 8). En desarrollo se espera
   `sinArchivo` sólo para las filas cuyos archivos no copiaste.

## Paso 8 · Producción (explícalo al usuario; no lo ejecutes sin su decisión)

1. **Variable:** `MEAX_VAULT_KEY` ya está instalada a nivel máquina en **meaxs066** y **meaxs013**, con la misma
   clave (id `e502804c1d1064d2`): un sistema abre los mismos archivos de la NAS en cualquiera de los dos.
   Para otro servidor, el responsable corre `Instalar-ClaveProduccion.ps1 -Servidor <equipo>` y se agrega a
   `servidores` en la config.
   - IIS solo ve variables nuevas después de `net stop was /y` + `net start w3svc` (una sola vez, reinicia todos los
     sitios). Pregunta al usuario si ya se hizo.
   - Un servicio de Windows necesita reiniciarse.
2. **Permisos:** la identidad del app pool (o del servicio) necesita Modificar en la carpeta del proyecto en la NAS.
   Cuenta de equipo del servidor (`MEAX\MEAXS066$` o `MEAX\MEAXS013$`) para ApplicationPoolIdentity, o la cuenta de dominio configurada.
3. **Separar lo que se migra.** No pongas la carpeta vieja completa en `RaicesAnteriores` si guarda algo más que
   los archivos del sistema: los que se quedaron fuera en el Paso 2 (videos), el log que el sitio está escribiendo,
   respaldos. La migración se los llevaría.
   - Con el sitio detenido (`app_offline.htm` en la carpeta publicada), mueve **sólo** las carpetas de archivos a
     una carpeta aparte junto a la vieja, por ejemplo `C:\Datos\App\_PorMigrar\` (conservando su árbol), y pon esa
     ruta en `RaicesAnteriores`. Así nada nuevo se escribe ahí mientras se migra.
   - Respalda la carpeta publicada en un lugar donde tengas escritura. Una carpeta hermana del sitio en
     `inetpub` suele no tenerla (robocopy sale con 16): usa una del usuario.
4. **Publicar** como siempre. Si el usuario usa la skill `connect-meaxone`, su script de publicación sirve igual.
   El log del arranque debe decir `MEAX Vault listo: \\10.228.26.223\... (clave ... producción e502804c1d1064d2)`.
5. **Migrar.** Dos formas, la misma migración:
   - **Con consola en el servidor**, desde la carpeta publicada, en una consola nueva de administrador
     (para que vea la variable de máquina):

     ```powershell
     dotnet .\<App>.dll --meax-vault-migrar --meax-vault-listar
     dotnet .\<App>.dll --meax-vault-migrar
     ```

     Código de salida 0 = todo cifrado y verificado. Los cambios de configuración por línea de comandos van antes
     del indicador (Paso 7).
   - **Sin consola** (no hay acceso al servidor o nadie puede abrir una de administrador): publica con
     `"MigracionRemota": true` y abre `<URL del sitio>/meax-vault/migracion` con una cuenta de la política de IT.
     - La página muestra la carpeta y los ids públicos; «Listar pendientes» y luego «Migrar». Corre en segundo plano
       y la página se recarga sola; el resumen también queda en el log del servidor.
     - `?formato=json` devuelve el estado, para leerlo sin la página.
     - Al terminar, `"MigracionRemota": false` y vuelve a publicar: la ruta debe responder 404.

   Cuando no queden pendientes ni errores, cambia `"LeerSinCifrar": false`, vacía `RaicesAnteriores` y vuelve a
   publicar. Los originales (`_PorMigrar`) se borran a mano después de comprobar el sistema.
6. **Comprobar contra la base.** Revisar la carpeta no basta: hay que saber que **cada** ruta que la base cita tiene
   su `.fgs`.

   ```powershell
   scripts\Invoke-ConsultaBd.ps1 -Appsettings <appsettings con la cadena> -Cadena <nombre> `
       -Consulta "SELECT <columna de ruta> AS Ruta, <columna de tamaño, si existe> AS Tamano FROM <tabla> WHERE <columna de ruta> IS NOT NULL" `
       -Salida <scratchpad>\refs.csv
   scripts\Test-ReferenciasVault.ps1 -Ruta \\10.228.26.223\Proyectos\<area>\<NN_Proyecto> -Rutas <scratchpad>\refs.csv
   ```

   - `sinArchivo` y `tamanoRaro` deben salir vacíos (el `.fgs` mide lo que el original más 94 a 109 bytes).
   - `huerfanos` son `.fgs` que ninguna fila cita: casi siempre archivos de filas que ya se borraron. Repórtalos,
     no los borres.
   - Si la base guarda rutas completas viejas, pasa también `-RaicesAnteriores`.
   - Si no hay `appsettings` con la cadena de producción en este equipo, usa el de desarrollo: suele ser la misma
     base o una copia. Nunca leas ni copies el del servidor para esto.
7. **Prueba en pantalla (opcional, si el usuario la quiere).** Primero con el navegador propio de Claude (el panel
   de la app); muchas veces ya tiene la sesión del usuario.
   - Si la página carga sin estilos o no responde a clics, el panel está bloqueando los recursos del sitio
     (`ERR_BLOCKED_BY_CLIENT` en la consola) y Blazor no arranca: no es un error del sistema. Pide entonces usar
     Claude in Chrome (o el navegador que el usuario prefiera) y continúa ahí, o deja que el usuario haga la prueba.
   - Receta: abre un archivo migrado (vista y descarga, revisa que llegue con su firma, ej. `%PDF`); sube un archivo
     de prueba marcado «borrar» en un expediente que el usuario elija; confirma que su `.fgs` apareció en la NAS y
     **no** empieza con la firma del original; ábrelo; bórralo y confirma que el `.fgs` desapareció.
8. **Verificación independiente:** la ventana "MEAX Vault · Recuperación" debe mostrar el proyecto en verde
   ("OK" o "Marcador") y abrir sus archivos.

## Paso 9 · Entrega

Resume:
- carpeta NAS y de desarrollo;
- ids: producción, desarrollo y proyecto;
- archivos de código cambiados (con enlaces);
- qué flujos se probaron y con qué resultado;
- pasos pendientes de producción (reinicio de IIS, permisos, migración, `LeerSinCifrar: false`,
  `MigracionRemota: false`, borrar `_PorMigrar` y los respaldos después de comprobar).

No incluyas ninguna clave.

## Si algo falla

| Mensaje | Causa / solución |
|---|---|
| `no existe la variable de entorno MEAX_VAULT_KEY` | Desarrollo: `Initialize-ClaveDesarrollo.ps1` y reinicia VS/terminal. Servidor: falta instalarla o reiniciar IIS. |
| `la clave de MEAX_VAULT_KEY (id X) no es la que espera este proyecto (id Y)` | Se apuntó a la NAS desde desarrollo, o el servidor tiene otra clave. Revisa `Raiz` por entorno. |
| `el marcador es de A\B pero la carpeta es C\D` | Se copió o renombró la carpeta. El nombre de la carpeta y el marcador deben coincidir. |
| `no existe ...\.meax-vault.json` | Falta el Paso 3 o 4, o `Raiz` apunta a otra carpeta. |
| `El archivo es de otra clave` / `Etiqueta inválida` | El archivo es de otro proyecto o fue alterado. Ábrelo con la ventana de recuperación. |
| `la ruta queda fuera de ...` | El código pasa una ruta completa de otra carpeta. Agrégala a `RaicesAnteriores` si es la carpeta vieja. |
| `No existe la carpeta del área o no hay acceso` con una ruta corta | Versión vieja de `New-ProyectoVault.ps1`: pásale la ruta UNC completa. |
| Un cambio de configuración pasado por línea de comandos no hizo nada | Iba después de `--meax-vault-migrar`. Ponlo antes o usa `--meax-vault-migrar=true`. |
| `/meax-vault/migracion` responde 404 | `MigracionRemota` está en false (es lo esperado al terminar) o falta `app.MapMeaxVaultMigracion(...)`. |
| La página del sitio no tiene estilos en el navegador de Claude | El panel bloquea los recursos del sitio. Usa Claude in Chrome u otro navegador (Paso 8). |

## Al publicar una versión nueva de esta skill

La versión vive en tres lugares y los tres dicen lo mismo, o `Test-VersionSkill.ps1` lo avisa:

1. `plugins/meax-vault/.claude-plugin/plugin.json` → `"version"` (lo que compara contra GitHub).
2. `.claude-plugin/marketplace.json` → `"version"` de la entrada `meax-vault`.
3. `templates/MeaxVault/MeaxVaultVersion.cs` → `Actual` (lo que queda dentro de cada sistema y sale en su log).

Sube el número menor (1.1 → 1.2) cuando cambie lo que hace la skill o la librería, y el de parche (1.1.0 → 1.1.1)
para correcciones. Al fusionar a `main`, Claude Code la actualiza sola desde GitHub, pero **sólo si subiste el número**.
La copia de la biblioteca de la organización en claude.ai es aparte: mientras exista, hay que volver a subirla. El
proceso completo está en `docs/publicar-skills.md` del repo Skills-For-Meax.
