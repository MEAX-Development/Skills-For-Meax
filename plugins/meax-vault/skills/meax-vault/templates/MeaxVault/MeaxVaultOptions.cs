namespace MeaxVault;

/// <summary>Sección "MeaxVault" de appsettings.json. No contiene secretos.</summary>
public sealed class MeaxVaultOptions
{
    /// <summary>Carpeta del proyecto: \\10.228.26.223\Proyectos\&lt;area&gt;\&lt;proyecto&gt; (desarrollo: C:\MeaxVaultDev\&lt;area&gt;\&lt;proyecto&gt;).</summary>
    public string Raiz { get; set; } = "";

    /// <summary>Nombre de la variable de entorno con la clave (64 hex). Solo el nombre, nunca el valor.</summary>
    public string Variable { get; set; } = ClavesVault.VariablePorDefecto;

    /// <summary>
    /// Mientras se migra: si no existe la versión .fgs, lee el archivo viejo sin cifrar.
    /// Ponlo en false cuando la migración haya terminado.
    /// </summary>
    public bool LeerSinCifrar { get; set; } = true;

    /// <summary>
    /// Carpetas donde el sistema guardaba antes (por ejemplo D:\Archivos\Facturas). Si la base de datos trae rutas
    /// completas viejas, se traducen a la misma ruta relativa dentro de <see cref="Raiz"/>: no hay que actualizar la BD.
    /// </summary>
    public string[] RaicesAnteriores { get; set; } = [];

    /// <summary>
    /// Enciende la página de migración desde el navegador (<c>app.MapMeaxVaultMigracion</c>), para cuando nadie puede
    /// abrir una consola en el servidor. Apagada por omisión; ponla en false y vuelve a publicar al terminar.
    /// </summary>
    public bool MigracionRemota { get; set; }
}
