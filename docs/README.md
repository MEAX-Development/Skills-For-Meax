# Guías para desarrolladores

Cómo usar las skills de MEAX en tu sistema: qué necesitas, qué te van a preguntar, qué cambian en
tu código y cómo seguir trabajando después.

Los `SKILL.md` son las instrucciones que sigue Claude. Estas guías son para ti.

¿Vas a crear o cambiar una skill? Ve [Publicar skills](publicar-skills.md).

## ¿Cuál necesito?

| Quiero… | Skill | Funciona con | Guía |
|---|---|---|---|
| Que mi sistema se abra desde MEAX One sin otra contraseña, y publicarlo | `/connect-meaxone` | Blazor Web App, MVC, Razor Pages | [connect-meaxone](connect-meaxone.md) |
| Que esté en español, inglés y japonés | `/translate-system` | Solo Blazor Web App | [translate-system](translate-system.md) |
| Que tenga el diseño estándar (VIMO) | `/meax-style` | Blazor Web App, MVC, Razor Pages | [meax-style](meax-style.md) |
| Que guarde sus archivos cifrados en la NAS | `/meax-vault` | Blazor, MVC, Razor Pages, API | [meax-vault](meax-vault.md) |

Todas piden **.NET 8 o superior**. Si tu sistema es .NET Framework, primero hay que migrarlo.

## Si vas a usar varias

Orden recomendado:

1. **`connect-meaxone`**: deja el inicio de sesión. De ahí sale el idioma de cada persona.
2. **`translate-system`**: pone el selector de idioma en el menú de usuario.
3. **`meax-style`**: pasa al marco nuevo el usuario, la sesión y el idioma que ya estén.

`meax-vault` no depende de las otras; úsala cuando te convenga.

Haz una skill a la vez, con su commit, antes de empezar la siguiente. Así puedes revisar y deshacer
cada cambio por separado.

## Instalar

Si el administrador ya las habilitó en claude.ai, no tienes que hacer nada: aparecen al abrir una
sesión de Claude Code. Si no, sigue la [instalación manual](../README.md#instalación).

En tu equipo necesitas:

| Para | Necesitas |
|---|---|
| Todas | PowerShell y el SDK de .NET de tu sistema |
| `translate-system` | Python 3 |
| `connect-meaxone` | Acceso a la carpeta de publicación del servidor |
| `meax-vault` | Acceso a `\\10.228.26.223\Proyectos` |

## Antes de empezar

1. Abre Claude Code **en la carpeta de tu sistema**, no en la de este repositorio.
2. Haz commit de lo que tengas pendiente. Si tu sistema no está en Git, la skill hace una copia de
   respaldo y te dice dónde quedó.
3. Comprueba que compile con `dotnet build`.
4. Escribe el comando (por ejemplo `/translate-system`) o pídelo con tus palabras.

## Reglas para todas

- **No pegues contraseñas ni claves en el chat.** Las skills no las necesitan. Si pegaste una,
  considérala expuesta y pide que la cambien.
- **Revisa el diff antes de hacer commit**, como con cualquier otro cambio.
- **Publicar es decisión tuya.** Si la skill va a reemplazar un sistema que ya opera, debe pedirte
  confirmación.
- **Puedes volver a correrlas.** `translate-system` y `meax-style` detectan que ya están instaladas y
  solo completan o actualizan. Con `meax-vault`, pide actualizar la librería.

## Si algo falla

Cada guía tiene su tabla de problemas comunes. Si no está ahí, pega el mensaje de error en la misma
sesión de Claude Code (sin contraseñas). Si parece un error de la skill, avisa al mantenedor:
Fabian Gonzalez.
