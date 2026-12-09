// MEAX Vault: migración desde el navegador, para cuando nadie puede abrir una consola en el servidor.
//
//   app.MapMeaxVaultMigracion("PoliticaDeIT");   // junto a los demás Map*, después de UseAuthorization
//
// Sólo existe con "MeaxVault:MigracionRemota": true. Apagada (el valor por omisión) la ruta no se mapea y
// responde 404, así que la línea se puede quedar en Program.cs. Al terminar la migración: MigracionRemota en
// false y volver a publicar.
//
// La página (GET) muestra la carpeta, los ids públicos y el avance; los botones (POST) listan los pendientes o
// migran. La migración corre en segundo plano: una carpeta grande tarda más de lo que un navegador espera una
// respuesta, así que la página se recarga sola mientras corre. Con ?formato=json devuelve el estado para scripts.

using System.Net;
using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace MeaxVault;

public static class MeaxVaultMigracionRemota
{
    public const string RutaPorDefecto = "meax-vault/migracion";

    /// <summary>
    /// Mapea la página de migración si <c>MeaxVault:MigracionRemota</c> es true. <paramref name="politica"/> es
    /// obligatoria (la de IT): migrar mueve todos los archivos del sistema y no puede quedar abierto a cualquiera.
    /// </summary>
    public static IEndpointRouteBuilder MapMeaxVaultMigracion(this IEndpointRouteBuilder app, string politica, string ruta = RutaPorDefecto)
    {
        if (string.IsNullOrWhiteSpace(politica))
            throw new ArgumentException("La migración remota exige una política de autorización (la de IT).", nameof(politica));

        var sp = app.ServiceProvider;
        if (!sp.GetRequiredService<IOptions<MeaxVaultOptions>>().Value.MigracionRemota) return app;

        var log = sp.GetRequiredService<ILoggerFactory>().CreateLogger("MeaxVault.MigracionRemota");
        var vida = sp.GetRequiredService<IHostApplicationLifetime>();
        var estado = new EstadoMigracionRemota();
        ruta = ruta.Trim('/');
        log.LogWarning("MEAX Vault: la migración remota está ENCENDIDA en /{Ruta}. Al terminar pon MeaxVault:MigracionRemota en false y vuelve a publicar.", ruta);

        app.MapGet(ruta, (HttpContext ctx, IBovedaArchivos boveda, string? formato) =>
                formato == "json"
                    ? Results.Json(estado.Instantanea())
                    : Results.Content(estado.Html(boveda, ctx.Request.PathBase + ctx.Request.Path), "text/html; charset=utf-8"))
           .RequireAuthorization(politica);

        app.MapPost(ruta, async (HttpContext ctx, IBovedaArchivos boveda) =>
            {
                // El token lo pone la página: un formulario de otro sitio no lo conoce. Se lee el formulario a mano y
                // no por enlace de parámetros para que la validación de antiforgery de Blazor no se meta.
                if (!ctx.Request.HasFormContentType) return Results.BadRequest("Usa los botones de la página.");
                var form = await ctx.Request.ReadFormAsync(ctx.RequestAborted).ConfigureAwait(false);
                if (!estado.TokenValido(form["token"])) return Results.BadRequest("La página caducó: recárgala y vuelve a pulsar el botón.");

                bool soloListar = form["accion"] != "migrar";
                var usuario = ctx.User.Identity?.Name ?? "(sin nombre)";
                if (estado.Iniciar(soloListar, usuario))
                {
                    log.LogWarning("MEAX Vault: {Usuario} inició la migración remota ({Modo}) en {Raiz}.",
                        usuario, soloListar ? "solo listar" : "migrar", boveda.Raiz);
                    _ = Task.Run(async () =>
                    {
                        try
                        {
                            var r = await boveda.MigrarAsync(soloListar, estado.Agregar, vida.ApplicationStopping).ConfigureAwait(false);
                            estado.Terminar(r, null);
                            log.LogWarning("MEAX Vault: migración remota terminada. Pendientes {P} Cifrados {C} Importados {I} Ya importados {Y} Omitidos {O} Errores {E}.",
                                r.Pendientes, r.Cifrados, r.Importados, r.YaImportados, r.Omitidos, r.Errores);
                        }
                        catch (Exception ex)
                        {
                            estado.Terminar(null, ex.Message);
                            log.LogError(ex, "MEAX Vault: la migración remota falló.");
                        }
                    });
                }
                return Results.Redirect(ctx.Request.PathBase + ctx.Request.Path);
            })
           .RequireAuthorization(politica);

        return app;
    }
}

/// <summary>Estado de la única migración que puede correr a la vez en el proceso.</summary>
internal sealed class EstadoMigracionRemota
{
    private const int MaxRenglones = 5000;
    private readonly object _candado = new();
    private readonly LinkedList<string> _log = new();
    private readonly string _token = Convert.ToHexString(RandomNumberGenerator.GetBytes(16));
    private int _descartados;

    private bool _enCurso;
    private bool _soloListar;
    private string? _usuario;
    private DateTime? _inicio, _fin;
    private ResultadoMigracion? _resultado;
    private string? _error;

    public bool TokenValido(string? token) =>
        token is not null && CryptographicOperations.FixedTimeEquals(Encoding.ASCII.GetBytes(token), Encoding.ASCII.GetBytes(_token));

    public bool Iniciar(bool soloListar, string usuario)
    {
        lock (_candado)
        {
            if (_enCurso) return false;
            _enCurso = true; _soloListar = soloListar; _usuario = usuario;
            _inicio = DateTime.Now; _fin = null; _resultado = null; _error = null;
            _log.Clear(); _descartados = 0;
            return true;
        }
    }

    public void Agregar(string renglon)
    {
        lock (_candado)
        {
            _log.AddLast($"{DateTime.Now:HH:mm:ss} {renglon}");
            if (_log.Count > MaxRenglones) { _log.RemoveFirst(); _descartados++; }
        }
    }

    public void Terminar(ResultadoMigracion? resultado, string? error)
    {
        lock (_candado) { _enCurso = false; _fin = DateTime.Now; _resultado = resultado; _error = error; }
    }

    public object Instantanea()
    {
        lock (_candado)
        {
            return new
            {
                enCurso = _enCurso,
                soloListar = _soloListar,
                usuario = _usuario,
                inicio = _inicio,
                fin = _fin,
                resultado = _resultado,
                ok = _resultado is { Errores: 0, Omitidos: 0 } && _error is null,
                error = _error,
                renglonesDescartados = _descartados,
                log = _log.ToArray()
            };
        }
    }

    public string Html(IBovedaArchivos boveda, string accion)
    {
        static string E(object? v) => WebUtility.HtmlEncode(v?.ToString() ?? "");
        var sb = new StringBuilder();
        lock (_candado)
        {
            sb.Append("<!DOCTYPE html><html lang=\"es\"><head><meta charset=\"utf-8\"><title>MEAX Vault · migración</title>");
            if (_enCurso) sb.Append("<meta http-equiv=\"refresh\" content=\"3\">");
            sb.Append("<style>body{font-family:Segoe UI,Arial,sans-serif;margin:2rem;color:#1d2433}table{border-collapse:collapse}")
              .Append("td{padding:.2rem .8rem .2rem 0}pre{background:#f4f6fa;padding:1rem;max-height:60vh;overflow:auto;font-size:.85rem}")
              .Append("button{padding:.5rem 1rem;margin-right:.5rem}.ok{color:#137333}.mal{color:#b3261e}</style></head><body>");
            sb.Append("<h1>MEAX Vault · migración</h1><table>")
              .Append($"<tr><td>Carpeta</td><td>{E(boveda.Raiz)}</td></tr>")
              .Append($"<tr><td>Proyecto</td><td>{E(boveda.Area)}/{E(boveda.Proyecto)}</td></tr>")
              .Append($"<tr><td>Clave del proyecto</td><td>{E(boveda.IdClaveProyecto)}</td></tr>")
              .Append($"<tr><td>Clave de producción</td><td>{E(boveda.IdClaveProduccion)}</td></tr>")
              .Append($"<tr><td>Librería</td><td>{E(MeaxVaultVersion.Actual)}</td></tr></table>");

            if (_inicio is not null)
            {
                var modo = _soloListar ? "listar pendientes" : "migrar";
                sb.Append($"<h2>{(_enCurso ? "En curso" : "Última corrida")}: {E(modo)}</h2>")
                  .Append($"<p>Por {E(_usuario)}, desde {E(_inicio)}{(_fin is null ? "" : $" hasta {E(_fin)}")}.</p>");
                if (_resultado is { } r)
                {
                    var ok = r.Errores == 0 && r.Omitidos == 0;
                    sb.Append($"<p class=\"{(ok ? "ok" : "mal")}\"><b>Pendientes {r.Pendientes} · Cifrados {r.Cifrados} · Importados {r.Importados} · ")
                      .Append($"Ya importados {r.YaImportados} · Omitidos {r.Omitidos} · Errores {r.Errores}</b></p>");
                }
                if (_error is not null) sb.Append($"<p class=\"mal\"><b>Falló: {E(_error)}</b></p>");
                if (_descartados > 0) sb.Append($"<p>Se muestran los últimos {MaxRenglones} renglones; el log del servidor tiene el resumen.</p>");
                sb.Append("<pre>");
                foreach (var l in _log) sb.Append(E(l)).Append('\n');
                sb.Append("</pre>");
            }

            if (!_enCurso)
            {
                sb.Append($"<form method=\"post\" action=\"{E(accion)}\"><input type=\"hidden\" name=\"token\" value=\"{_token}\">")
                  .Append("<button name=\"accion\" value=\"listar\">Listar pendientes</button>")
                  .Append("<button name=\"accion\" value=\"migrar\">Migrar</button></form>")
                  .Append("<p>Al terminar: <code>\"MigracionRemota\": false</code> en appsettings y volver a publicar.</p>");
            }
        }
        sb.Append("</body></html>");
        return sb.ToString();
    }
}
