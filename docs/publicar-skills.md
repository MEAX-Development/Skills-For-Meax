# Publicar skills

Para quien mantiene este repositorio: cómo hacer que una skill nueva, o un cambio a una que ya existe,
le llegue a todo el equipo. Si solo vas a usar las skills, ve las [guías para desarrolladores](README.md).

## Cómo llegan al equipo

```
main en GitHub  →  configuración administrada (claude.ai)  →  Claude Code de cada persona
```

La configuración administrada dice **qué** skills se instalan (`enabledPlugins`) y de dónde salen
(`extraKnownMarketplaces`, con `autoUpdate`). Fusionar a `main` publica los cambios de las skills que
ya están en esa lista. **Una skill que no está en la lista no le llega a nadie**, aunque esté en `main`.

| Quiero… | Pull request a `main` | Cambiar la configuración administrada |
|---|---|---|
| Publicar una skill nueva | Sí | **Sí, una sola vez** |
| Publicar un cambio a una que ya existe | Sí | No |
| Retirar una skill | Sí | Sí, antes del pull request |

## Publicar una skill nueva

### 1. Crea el plugin

```
plugins/<nombre>/
    .claude-plugin/plugin.json
    skills/<nombre>/SKILL.md
```

`plugin.json`:

```json
{
  "name": "<nombre>",
  "description": "Qué hace, en una o dos frases.",
  "author": { "name": "<autor>" },
  "keywords": ["meax"]
}
```

No pongas `version`, salvo que la necesites: ve [Versiones](#versiones).

### 2. Agrégala al marketplace

En [`.claude-plugin/marketplace.json`](../.claude-plugin/marketplace.json), dentro de `plugins`:

```json
{
  "name": "<nombre>",
  "source": "./plugins/<nombre>",
  "description": "Qué hace, en una frase.",
  "category": "development"
}
```

El `name` debe ser igual en la carpeta, en `plugin.json` y aquí.

### 3. Documéntala

- Su guía en `docs/<nombre>.md`.
- Su fila en la tabla de [`docs/README.md`](README.md).
- En el [`README.md`](../README.md) principal: la tabla, la instalación manual y el uso.

### 4. Valida y fusiona

Desde la raíz del repositorio:

```powershell
claude plugin validate .
```

```powershell
claude plugin validate plugins/<nombre>
```

Los dos deben terminar en `Validation passed`. Puedes ignorar los avisos de `version`, `LICENSE` e
ícono: el primero es a propósito y los otros son para el directorio público de plugins, que no usamos.

Revisa que no se vaya ninguna contraseña, clave ni token. Después abre el pull request y fusiónalo a
`main`.

### 5. Actívala para la organización

Solo un **Owner** puede hacerlo, y va **después** de fusionar.

1. Entra a [claude.ai/admin-settings/claude-code](https://claude.ai/admin-settings/claude-code).
2. En **Managed settings**, elige **Manage**.
3. Agrega una línea a `enabledPlugins`, sin quitar las demás:

   ```json
   "<nombre>@skills-for-meax": true
   ```

4. Revisa las comas: un JSON inválido puede dejar sin Claude Code a toda la organización.
5. Elige **Update settings**, lee el aviso y confirma con **Save settings**.

Se instala a todos los que reciben esa configuración. Si algo sale mal, el menú de versiones de esa
misma ventana (`v6`, `v5`…) muestra las anteriores.

### 6. Comprueba que llegó

Ve [Comprobar](#comprobar).

## Publicar un cambio

1. Haz el cambio en una rama.
2. Si la skill fija su versión, súbela. Hoy solo es `meax-vault`.
3. Si cambió lo que pregunta, instala o deja en el proyecto, actualiza su guía.
4. Valida, abre el pull request y fusiónalo a `main`.
5. [Comprueba](#comprobar) que llegó.

## Versiones

| Skill | ¿Fija `version`? | Cuándo le llega un cambio al equipo |
|---|---|---|
| `translate-system`, `connect-meaxone`, `meax-style` | No | Con cada cambio en `main` |
| `meax-vault` | Sí | Solo si subes el número |

**Si cambias `meax-vault` y no subes la versión, al equipo no le llega.** El número va en tres lugares
que deben decir lo mismo; están en "Al publicar una versión nueva de esta skill" de su
[`SKILL.md`](../plugins/meax-vault/skills/meax-vault/SKILL.md).

Para una skill nueva, lo recomendable es no fijarla. Fíjala solo si algo necesita comparar versiones,
como la librería que `meax-vault` copia a cada sistema.

## Comprobar

Cierra Claude Code por completo y abre una sesión nueva. Después de cambiar la configuración
administrada puede hacer falta abrir otra más: una recibe la configuración y la siguiente carga la skill.

```powershell
claude plugin list
```

Debe aparecer `<nombre>@skills-for-meax` con `Scope: managed`. En `Version` sale el commit de `main`, o
el número si la skill fija su versión. Pide también a otra persona del equipo que lo revise.

## Retirar una skill

1. Quita su línea de `enabledPlugins` en la configuración administrada.
2. Después, con un pull request, quita su carpeta, su entrada de `marketplace.json` y su documentación.

## La biblioteca de la organización en claude.ai

Es **otra vía**, con copias aparte: no se actualizan desde GitHub. Para Claude Code no subas las skills
ahí. Por eso el equipo se quedó con una versión vieja de `meax-style` en diciembre de 2026: estaba al
día en `main`, pero la recibían de la biblioteca.

Mientras quede ahí una copia de una skill, hay que volver a subirla con cada cambio, o quitarla cuando
el equipo ya la reciba desde GitHub. Puedes pedirle a Claude Code que la suba: "publica
`plugins/<nombre>` en la biblioteca de la organización".

## Si no le llega a alguien

| Qué pasa | Causa probable | Qué hacer |
|---|---|---|
| La skill nueva no le aparece a nadie | Falta en `enabledPlugins` | Paso 5 de [Publicar una skill nueva](#publicar-una-skill-nueva) |
| Aparece, pero con una versión vieja | No ha abierto una sesión nueva | Cerrar Claude Code por completo y abrirlo otra vez |
| Solo `meax-vault` sigue vieja | No se subió el número de versión | Subirlo en los tres lugares y fusionar |
| Sale dos veces, o una está vieja | Tiene además la copia de la biblioteca o de "My Uploads" | Desactivar esa copia en claude.ai |
| Sigue igual después de todo lo anterior | No se actualizó el marketplace en su equipo | `/plugin marketplace update skills-for-meax` y abrir otra sesión |
