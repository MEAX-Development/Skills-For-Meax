# meax-vault: archivos cifrados en la NAS

Los archivos de tu sistema (contratos, facturas, evidencias) se guardan cifrados en la NAS. Tu código
y tu base de datos siguen usando el mismo nombre, `contrato.pdf`; en disco queda `contrato.pdf.fgs`.

[← Todas las guías](README.md) · [Instrucciones completas de la skill](../plugins/meax-vault/skills/meax-vault/SKILL.md) · [Formato técnico](../plugins/meax-vault/skills/meax-vault/reference/formato.md)

## Qué necesitas

- Un sistema en .NET 8 o superior: Blazor, MVC, Razor Pages o API.
- Acceso a `\\10.228.26.223\Proyectos`.
- **Ninguna clave.** La de desarrollo la crea la skill. La de producción la instala el responsable de
  las claves y nadie te la debe pedir ni dar.

## Cómo se usa

```
/meax-vault
```

Te pregunta:

| Pregunta | Qué contestar |
|---|---|
| ¿Dónde se guardarán los archivos? | El área en la NAS, por ejemplo `01_rh` |
| ¿Cómo se llama el proyecto? | Un nombre corto en inglés; te sugiere uno con número, como `03_Vacations` |
| ¿Qué subcarpetas lleva? | Te propone las que ya usa tu código |
| ¿Se migran los archivos que ya existen? | Normalmente sí |
| ¿Hay videos o audio que se adelantan? | Déjalos fuera: un archivo cifrado solo se lee de corrido |

Después crea la carpeta, instala la librería, cambia las lecturas y escrituras de archivos, y prueba
subir, abrir y borrar.

## Dónde quedan los archivos

| Entorno | Carpeta | Clave `MEAX_VAULT_KEY` |
|---|---|---|
| Tu equipo | `C:\MeaxVaultDev\<área>\<proyecto>` | Aleatoria, de tu usuario de Windows |
| Producción | `\\10.228.26.223\Proyectos\<área>\<proyecto>` | Del servidor, instalada por el responsable |

En cada carpeta hay un archivo `.meax-vault.json` que identifica al proyecto. No tiene claves. No lo
edites, no lo copies a otro proyecto ni cambies el nombre de la carpeta: el sistema dejaría de
arrancar.

## Qué queda en tu proyecto

- `MeaxVault/`: la librería. No la edites; se actualiza con la skill.
- `Program.cs`: `AddMeaxVault(...)` y la línea de migración.
- `appsettings.json`: la sección `MeaxVault`, con la carpeta y sin claves.

## Trabajar después

Pide `IBovedaArchivos` en el constructor, o con `@inject` en Razor, y úsalo en vez de `File`:

```csharp
using MeaxVault;

public class ContratosService(IBovedaArchivos boveda)
{
    public async Task GuardarAsync(string nombre, IFormFile archivo, CancellationToken ct)
    {
        await using var s = archivo.OpenReadStream();
        await boveda.GuardarAsync($"Contracts/{nombre}", s, ct);
    }

    public Task<Stream> AbrirAsync(string nombre, CancellationToken ct) =>
        boveda.AbrirLecturaAsync($"Contracts/{nombre}", ct);
}
```

| Para | Usa |
|---|---|
| Guardar | `GuardarAsync`, `GuardarBytesAsync` |
| Leer | `AbrirLecturaAsync`, `LeerBytesAsync` |
| Saber si existe | `Existe` |
| Borrar | `Eliminar` |
| Mover o renombrar | `Mover` |
| Ver una carpeta | `Listar` |

- Las rutas son relativas a la carpeta del proyecto.
- **No escribas `.fgs`** en la base de datos ni en pantalla. La librería lo agrega sola.
- No necesitas crear carpetas: se crean al guardar.
- Valida extensión y tamaño antes de guardar, como siempre.
- No pongas archivos privados en `wwwroot`: cualquiera podría abrirlos. Sírvelos desde un endpoint con
  autorización.

### Otra persona trabaja en el mismo sistema

Cada quien tiene su propia clave de desarrollo. Al clonar el proyecto, corre `/meax-vault` y di que
solo necesitas preparar tu equipo. Los archivos de prueba no se comparten entre equipos.

## Pasar a producción

1. **Clave:** confirma con IT que el servidor ya tiene `MEAX_VAULT_KEY` y que IIS se reinició después de
   instalarla. Ese reinicio detiene **todos** los sitios del servidor; IT decide cuándo.
2. **Permisos:** la cuenta del App Pool necesita **Modificar** en la carpeta del proyecto en la NAS.
3. **Publica** y revisa el log. Debe decir `MEAX Vault listo`.
4. **Migra** los archivos existentes, si los hay. En el servidor, en la carpeta publicada y con una
   consola nueva de administrador, primero lista y luego migra:

   ```powershell
   dotnet .\<App>.dll --meax-vault-migrar --meax-vault-listar
   ```

   ```powershell
   dotnet .\<App>.dll --meax-vault-migrar
   ```

   ¿Sin consola en el servidor? La skill puede activar una página de migración para IT, que se apaga al
   terminar.
5. **Comprueba** que cada archivo de la base tenga su copia cifrada. Pídeselo a Claude; es una
   consulta de solo lectura.
6. **Cierra:** con todo migrado, pon `"LeerSinCifrar": false`, vacía `RaicesAnteriores` y publica otra
   vez.

> **Cuidado:** en `RaicesAnteriores` pon solo carpetas con archivos del sistema. Si incluye logs,
> videos o respaldos, también se migran. Los originales de esas carpetas se conservan; bórralos a mano
> cuando hayas comprobado el sistema.

## Comprobar que quedó bien

- [ ] Subes un archivo y se abre igual.
- [ ] En la carpeta solo hay archivos `.fgs`, además del `.meax-vault.json`.
- [ ] Borrar, reemplazar y descargar funcionan.
- [ ] Los archivos anteriores se abren después de migrar.

## Problemas comunes

Si falta algo, el sistema **no arranca** a propósito, para no cifrar con una clave equivocada. El log
dice qué falta.

| Qué dice | Qué hacer |
|---|---|
| `no existe la variable de entorno MEAX_VAULT_KEY` | En tu equipo: cierra y abre Visual Studio o la terminal; si sigue, corre la skill. En el servidor: avisa a IT |
| `la clave ... no es la que espera este proyecto` | Casi siempre, desarrollo apunta a la NAS. Revisa `Raiz` en `appsettings.Development.json` |
| `no existe ...\.meax-vault.json` | `Raiz` apunta a otra carpeta o falta crearla con la skill |
| `el marcador es de A\B pero la carpeta es C\D` | Se copió o renombró la carpeta. Regresa el nombre original |
| `la ruta queda fuera de ...` | El código usa una ruta completa de otra carpeta |
| Los archivos de prueba ya no abren | Cambió tu clave de desarrollo. Borra la carpeta del proyecto en `C:\MeaxVaultDev` y corre la skill |

¿Se perdió un archivo o no abre en producción? El responsable de las claves puede recuperarlo. No
borres el `.fgs`.
