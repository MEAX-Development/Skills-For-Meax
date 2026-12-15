# meax-style: el diseño de VIMO

Tu sistema queda con el diseño estándar de MEAX: mismo marco, componentes, colores y letra. Cambia lo
que se ve, no lo que hace.

[← Todas las guías](README.md) · [Instrucciones completas de la skill](../plugins/meax-style/skills/meax-style/SKILL.md)

## Qué necesitas

- Un sistema Blazor Web App, MVC o Razor Pages en .NET 8 o superior.
- Poder abrirlo en tu equipo **sin conectarte a bases de producción**, para ver las pantallas.

## Cómo se usa

```
/meax-style
```

1. **Inventario.** Revisa el estilo actual y te muestra un plan por pantalla. Todavía no edita.
2. **Preguntas.** Te pregunta todo junto: departamento, nombre en la barra, si se usa en planta, qué
   significan tus colores y los cambios de estructura que propone.
3. **Marco.** Instala la librería y cambia el menú y la barra superior.
4. **Pantallas.** Las cambia una por una.
5. **Limpieza.** Quita Bootstrap, Font Awesome o la plantilla anterior cuando ya nadie los usa.
6. **Revisión.** Comprueba el resultado y te da hasta cinco recomendaciones.

**Lee el plan con calma.** Es el momento de decir qué no quieres que cambie.

## Los patrones de pantalla

| Patrón | Para | Ejemplo |
|---|---|---|
| Lista | Buscar y filtrar registros | [ejemplo-lista.html](../plugins/meax-style/skills/meax-style/vimo/guia/ejemplo-lista.html) |
| Captura | Crear o editar | [ejemplo-captura.html](../plugins/meax-style/skills/meax-style/vimo/guia/ejemplo-captura.html) |
| Detalle | Consultar un registro | [ejemplo-detalle.html](../plugins/meax-style/skills/meax-style/vimo/guia/ejemplo-detalle.html) |
| Tablero | Indicadores y gráficas | [ejemplo-tablero.html](../plugins/meax-style/skills/meax-style/vimo/guia/ejemplo-tablero.html) |

Para verlos, clona este repositorio y abre los archivos en el navegador. La guía completa de
componentes es [`vimo/guia/index.html`](../plugins/meax-style/skills/meax-style/vimo/guia/index.html).

## Qué cambia en tu proyecto

| Dónde | Qué |
|---|---|
| `wwwroot/vimo/` | La librería. No la edites: se reemplaza completa al actualizar |
| `paquetes/` y `nuget.config` | El paquete `Vimo.Blazor` (solo Blazor) |
| `appsettings.json` | La sección `Vimo` (solo Blazor) |
| `App.razor` y `MainLayout.razor`, o `_Layout.cshtml` | El marco nuevo |
| Pantallas y CSS propio | El marcado y los estilos |

La lógica queda igual, con una excepción: mostrar un mensaje como aviso emergente puede cambiar una o
dos líneas de C#. La skill te dice cuáles. Si encuentra un error que ya existía, no lo corrige: te lo
reporta.

## Trabajar después

### Hacer una pantalla nueva

1. Escoge el patrón y copia su estructura.
2. En Blazor usa los componentes `Vm*`; en MVC, las clases `vm-*` de la guía.
3. Corre la revisión.

```razor
<VmPageHeader Title="Solicitudes" Subtitle="Pendientes de aprobar">
    <VmButton Icon="plus" Href="solicitudes/nueva">Nueva solicitud</VmButton>
</VmPageHeader>

<VmAlert Status="VmStatus.Info">Tienes 3 solicitudes por revisar.</VmAlert>
```

La lista de componentes y parámetros está en
[`blazor-api.md`](../plugins/meax-style/skills/meax-style/reference/blazor-api.md).

### Reglas

- **Colores y espacios con variables** `--vm-*`, nunca valores como `#1E40AF`.
- **No cambies el aspecto de las clases `vm-*`.** Tu CSS es para acomodar, no para otro tema.
- **Íconos solo de la lista**
  [`iconos-vimo.txt`](../plugins/meax-style/skills/meax-style/vimo/lib/lucide/iconos-vimo.txt).
- **Rutas sin `/` al principio:** `vimo/...` en Blazor y `~/vimo/...` en MVC.
- **¿Falta un componente?** Pídelo para VIMO en vez de inventar uno parecido.

### Actualizar la librería

Corre `/meax-style` otra vez. Detecta la versión instalada, la reemplaza y revisa qué se debe ajustar.

## Comprobar que quedó bien

Pídele a Claude "revisa el estilo VIMO" o corre el script de este repositorio:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File plugins/meax-style/skills/meax-style/scripts/Test-Vimo.ps1 -Ruta <carpeta de la solución>
```

Debe terminar en **0 errores**. Agrega `-Todo` para ver la lista completa.

En el navegador, revisa cada pantalla principal en:

- [ ] Escritorio, con tema claro y oscuro.
- [ ] Celular.
- [ ] Modo planta, si se usa de pie o en pantalla táctil.
- [ ] Con datos reales: tablas llenas, mensajes al guardar y confirmaciones. La skill no siempre puede
      verlos.

## Problemas comunes

| Qué ves | Qué revisar |
|---|---|
| Un ícono no aparece, y la consola dice `VIMO: no existe el ícono` | No está en la lista permitida |
| Faltan varios íconos en Blazor | `Program.cs` debe registrar `vimo/iconos-vimo.json` con `VmIcons.Register` |
| En tu equipo se ve bien, pero publicado no carga estilos | Hay rutas que empiezan con `/vimo/` |
| Los componentes salen en otro idioma | Falta `"Lang": "es"` en la sección `Vimo`, si no usas `translate-system` |
| Error 404 de `<Proyecto>.styles.css` | Ya no hay archivos `.razor.css`; quita ese enlace de `App.razor` |
| Algo no se ve como en la guía | Tu CSS está cambiando una clase `vm-*` |
