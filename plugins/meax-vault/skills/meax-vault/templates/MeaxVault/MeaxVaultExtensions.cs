// MEAX Vault: registro en Program.cs.
//
//   builder.Services.AddMeaxVault(builder.Configuration);        // lee la sección "MeaxVault"
//   var app = builder.Build();
//   if (await app.EjecutarMigracionMeaxVaultAsync(args)) return; // dotnet App.dll --meax-vault-migrar [--meax-vault-listar]
//   app.MapMeaxVaultMigracion("PoliticaDeIT");                    // opcional: migrar desde el navegador (MeaxVaultMigracionRemota.cs)
//
// Al arrancar se valida la carpeta, el marcador y la clave; si algo no cuadra el sistema NO arranca
// (mejor un error claro al publicar que archivos cifrados con una clave equivocada).

using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace MeaxVault;

public static class MeaxVaultExtensions
{
    public const string ArgMigrar = "--meax-vault-migrar";
    public const string ArgListar = "--meax-vault-listar";

    public static IServiceCollection AddMeaxVault(this IServiceCollection services, IConfiguration configuration, string seccion = "MeaxVault")
    {
        services.Configure<MeaxVaultOptions>(configuration.GetSection(seccion));
        services.AddSingleton<IBovedaArchivos>(sp => new BovedaArchivos(sp.GetRequiredService<IOptions<MeaxVaultOptions>>().Value));
        services.AddHostedService<ValidadorMeaxVault>();
        return services;
    }

    /// <summary>
    /// Si los argumentos traen --meax-vault-migrar, cifra los archivos viejos de la carpeta del proyecto y devuelve true
    /// (Program.cs debe terminar sin arrancar el sitio). Con --meax-vault-listar solo muestra los pendientes.
    /// </summary>
    public static async Task<bool> EjecutarMigracionMeaxVaultAsync(this IHost app, string[] args)
    {
        if (!args.Any(a => EsIndicador(a, ArgMigrar))) return false;
        bool soloListar = args.Any(a => EsIndicador(a, ArgListar));

        try
        {
            var boveda = app.Services.GetRequiredService<IBovedaArchivos>();
            Console.WriteLine($"MEAX Vault {MeaxVaultVersion.Actual} · migración {(soloListar ? "(solo listar)" : "")}");
            Console.WriteLine($"  Carpeta:  {boveda.Raiz}");
            Console.WriteLine($"  Proyecto: {boveda.Area}/{boveda.Proyecto}  (clave del proyecto {boveda.IdClaveProyecto}, producción {boveda.IdClaveProduccion})");
            var r = await boveda.MigrarAsync(soloListar, Console.WriteLine).ConfigureAwait(false);
            Console.WriteLine(soloListar
                ? $"Pendientes de cifrar: {r.Pendientes}"
                : $"Pendientes: {r.Pendientes}  Cifrados: {r.Cifrados}  Importados: {r.Importados}  Ya importados: {r.YaImportados}  Omitidos: {r.Omitidos}  Errores: {r.Errores}");
            Environment.ExitCode = r.Errores > 0 || r.Omitidos > 0 ? 1 : 0;
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine(ex.Message);
            Environment.ExitCode = 2;
        }
        return true;
    }

    /// <summary>
    /// Acepta <c>--meax-vault-migrar</c> y también <c>--meax-vault-migrar=true</c>. La segunda forma importa: el proveedor
    /// de configuración de la línea de comandos toma el argumento que sigue a un <c>--clave</c> sin «=» como su valor, así
    /// que <c>--meax-vault-migrar --MeaxVault:LeerSinCifrar false</c> se come el cambio de configuración en silencio.
    /// </summary>
    private static bool EsIndicador(string arg, string indicador)
    {
        if (arg.Equals(indicador, StringComparison.OrdinalIgnoreCase)) return true;
        if (!arg.StartsWith(indicador + "=", StringComparison.OrdinalIgnoreCase)) return false;
        var valor = arg[(indicador.Length + 1)..];
        return !(valor.Equals("false", StringComparison.OrdinalIgnoreCase) || valor == "0");
    }
}

/// <summary>Crea la bóveda al arrancar: si la carpeta, el marcador o la clave están mal, el sistema no arranca.</summary>
internal sealed class ValidadorMeaxVault(IServiceProvider services, ILogger<ValidadorMeaxVault> log) : IHostedService
{
    public Task StartAsync(CancellationToken cancellationToken)
    {
        try
        {
            var b = services.GetRequiredService<IBovedaArchivos>();
            log.LogInformation("MEAX Vault listo: {Raiz} ({Area}/{Proyecto}, clave del proyecto {IdProyecto}, producción {IdProduccion}, librería {Version})",
                b.Raiz, b.Area, b.Proyecto, b.IdClaveProyecto, b.IdClaveProduccion, MeaxVaultVersion.Actual);
        }
        catch (Exception ex)
        {
            log.LogCritical("{Mensaje}", ex.Message);
            throw;
        }
        return Task.CompletedTask;
    }

    public Task StopAsync(CancellationToken cancellationToken) => Task.CompletedTask;
}
