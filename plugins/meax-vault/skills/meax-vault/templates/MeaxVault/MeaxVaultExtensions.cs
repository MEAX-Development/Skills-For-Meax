// MEAX Vault: registro en Program.cs.
//
//   builder.Services.AddMeaxVault(builder.Configuration);        // lee la sección "MeaxVault"
//   var app = builder.Build();
//   if (await app.EjecutarMigracionMeaxVaultAsync(args)) return; // dotnet App.dll --meax-vault-migrar [--meax-vault-listar]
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
        if (!args.Any(a => a.Equals(ArgMigrar, StringComparison.OrdinalIgnoreCase))) return false;
        bool soloListar = args.Any(a => a.Equals(ArgListar, StringComparison.OrdinalIgnoreCase));

        try
        {
            var boveda = app.Services.GetRequiredService<IBovedaArchivos>();
            Console.WriteLine($"MEAX Vault · migración {(soloListar ? "(solo listar)" : "")}");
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
}

/// <summary>Crea la bóveda al arrancar: si la carpeta, el marcador o la clave están mal, el sistema no arranca.</summary>
internal sealed class ValidadorMeaxVault(IServiceProvider services, ILogger<ValidadorMeaxVault> log) : IHostedService
{
    public Task StartAsync(CancellationToken cancellationToken)
    {
        try
        {
            var b = services.GetRequiredService<IBovedaArchivos>();
            log.LogInformation("MEAX Vault listo: {Raiz} ({Area}/{Proyecto}, clave del proyecto {IdProyecto}, producción {IdProduccion})",
                b.Raiz, b.Area, b.Proyecto, b.IdClaveProyecto, b.IdClaveProduccion);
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
