# connect-meaxone: conectar tu sistema a MEAX One

Tu sistema queda en `http://meax.one/<ALIAS>/`. La persona entra desde su tarjeta en MEAX One, sin
volver a escribir su contraseña, y el sistema sabe quién es por su nómina.

[← Todas las guías](README.md) · [Instrucciones completas de la skill](../plugins/connect-meaxone/skills/connect-meaxone/SKILL.md)

## Qué necesitas

- Un sistema Blazor Web App, MVC o Razor Pages en .NET 8 o superior.
- El **código del sistema**: mayúsculas, números o `_`, hasta 20 caracteres (ejemplo: `TICKETS`). Es
  el `code` con el que se registra en MEAX One.
- La **carpeta de publicación**: `\\meaxs066\inetpub\Services\<Carpeta>`.

## Cómo se usa

```
/connect-meaxone
```

Solo te pregunta esos dos datos. Pregunta algo más únicamente si bloquea el trabajo: por ejemplo, si
la carpeta ya tiene otra aplicación o si tu sistema ya usa otro tipo de inicio de sesión.

## Qué hace

1. Revisa el proyecto, la carpeta de publicación y las URL fijas.
2. Instala el inicio de sesión de MEAX One y uno de prueba para tu equipo.
3. Corrige las URL para que funcionen dentro de `/<ALIAS>/`.
4. Agrega al menú el nombre de la persona, **Volver a MEAX One** y **Cerrar sesión**.
5. Cambia el "quién capturó" para que use a la persona de la sesión.
6. Prueba el inicio de sesión en tu equipo.
7. Prepara la configuración del servidor sin mostrar secretos.
8. Publica, con tu confirmación, y verifica.

## Qué queda en tu proyecto

| Archivo | Para qué |
|---|---|
| `Auth/HubSso.cs` | Inicio de sesión con MEAX One, cookie propia y `/salir` |
| `Auth/DevAuth.cs` | Usuario de prueba, solo en desarrollo |
| `Auth/MeaxClaims.cs` | Nombres de los datos de la persona |
| `Auth/UsuarioActual.cs` | La persona de la sesión |
| `wwwroot/js/meax-heartbeat.js` | Avisa a MEAX One cuánto tiempo se usa el sistema |
| `deploy/Publicar.ps1` | Publica con respaldo |
| `deploy/registrar-sistema.sql` | Registro del sistema en MEAX One |

## Trabajar después

### En tu equipo

Entras con un usuario de prueba, sin pasar por MEAX One. Se configura en
`appsettings.Development.json`, en `Auth:DevUser`. Para probar otro rol, cambia `SystemRole`.

Ese archivo no se publica, así que el usuario de prueba no existe en producción.

### Saber quién es la persona

```csharp
// Blazor
@inject UsuarioActual Usuario

protected override async Task OnInitializedAsync()
{
    registradoPor = await Usuario.LoginAsync();
}

// MVC
var cuenta = UsuarioActual.Login(User);
var nombre = UsuarioActual.Nombre(User);
var nomina = User.FindFirstValue(MeaxClaims.EmployeeId);   // using System.Security.Claims;
```

- No uses `Environment.UserName`: en el servidor regresa la cuenta de IIS, no la persona.
- En tablas nuevas, guarda la **nómina** (`EmployeeId`) como llave de la persona.
- Para limitar una pantalla por rol: `[Authorize(Roles = "Admin")]`. Distingue mayúsculas.

### Escribir enlaces

Una ruta que empieza con `/` lleva a MEAX One, no a tu sistema.

| Mal | Bien |
|---|---|
| `href="/solicitudes"` | `href="solicitudes"` |
| `NavigateTo("/solicitudes")` | `NavigateTo("solicitudes")` |
| `fetch('/api/datos')` | `fetch('api/datos')` |
| MVC: `href="/css/site.css"` | `href="~/css/site.css"` |
| MVC: `Redirect("/x")` | `RedirectToAction(...)` |

### Publicar otra vez

Desde PowerShell, en la carpeta de la solución:

```powershell
.\deploy\Publicar.ps1
```

Respalda lo publicado en `C:\temp\respaldo-<Carpeta>-<fecha>`, pone el aviso de "se está actualizando",
copia y quita el aviso.

> **Cuidado:** el script deja la carpeta del servidor **igual a tu publicación** y borra lo demás. Solo
> conserva `appsettings.json` y las carpetas `App_Data`, `logs` y `uploads`. Si tu sistema guarda
> archivos en otra carpeta dentro del sitio, muévelos o agrégala a la lista `/XD` del script **antes**
> de publicar.

La primera vez, o al cambiar secretos, se usa además `-ConfigServidor <carpeta>`. La skill arma esa
carpeta; bórrala al terminar, porque contiene secretos.

## Lo que hace IT

La skill no toca la base de MEAX One ni IIS. Te entrega el SQL y los pasos para pedir:

- [ ] Registrar el sistema en MEAX One con la URL `http://meax.one/<ALIAS>/`, **con `/` al final**.
- [ ] Dejarlo oculto mientras se prueba (`is_public_visible = 0`).
- [ ] Dar acceso y rol a quienes van a probar.
- [ ] Si el alias no existe, crear la aplicación en IIS con su **propio** App Pool, "Sin código
      administrado".

## Comprobar que quedó bien

- [ ] La tarjeta abre el sistema sin pedir contraseña.
- [ ] Un enlace directo a una página interna llega a esa página.
- [ ] Una persona **sin** acceso ve "Sin acceso" y no entra.
- [ ] Después de unos minutos, el tablero de MEAX One muestra entradas y tiempo de uso.

## Problemas comunes

| Qué ves | Qué revisar |
|---|---|
| `Sistema 'X' no registrado o inactivo` | El código no coincide con el registrado, está inactivo o se registró en la base de pruebas |
| `returnUrl no corresponde a la URL registrada` | La URL registrada no es el alias exacto con `/` final, o entraste por IP |
| `Token de meax.one inválido` | `Jwt:Secret` del servidor es distinto al de MEAX One |
| Error 500.30 al abrir | Falta `Jwt:Secret` o `Hub:SystemCode` en el `appsettings.json` del servidor |
| Error 500.35 | Dos sistemas comparten App Pool |
| Un enlace te saca a MEAX One | La ruta empieza con `/` |
| Pasa por el inicio de sesión en cada página | El alias está escrito con mayúsculas distintas |
| Entra y sale de MEAX One sin parar | La cookie no se guarda o el reloj del servidor está desfasado |
