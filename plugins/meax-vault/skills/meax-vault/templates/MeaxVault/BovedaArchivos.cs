// MEAX Vault: almacenamiento cifrado de los archivos del sistema.
//
// Reemplaza File.WriteAllBytes / FileStream / File.ReadAllBytes / PhysicalFile / File.Exists / File.Delete /
// Directory.GetFiles sobre la carpeta del proyecto. Las rutas que usa el sistema NO cambian:
//   - "Facturas/2026/a.pdf"                      (relativa a MeaxVault:Raiz)
//   - @"\\10.228.26.223\Proyectos\01_rh\00_Example\Facturas\2026\a.pdf"   (completa, dentro de la raíz)
// En disco se guarda "a.pdf.fgs"; la base de datos y los diccionarios siguen usando "a.pdf".
//
// Al arrancar (ValidadorMeaxVault) se comprueba que la clave de MEAX_VAULT_KEY es la que espera el
// .meax-vault.json del proyecto; si no, el sistema NO arranca (así nunca se cifra con una clave equivocada).

using System.Security.Cryptography;
using System.Text.RegularExpressions;
using Microsoft.Extensions.Options;

namespace MeaxVault;

public interface IBovedaArchivos
{
    /// <summary>Carpeta del proyecto (completa, sin separador final).</summary>
    string Raiz { get; }
    string Area { get; }
    string Proyecto { get; }
    /// <summary>Id público de la clave de MEAX_VAULT_KEY.</summary>
    string IdClaveProduccion { get; }
    /// <summary>Id público de la clave de este proyecto (el que llevan los .fgs).</summary>
    string IdClaveProyecto { get; }

    /// <summary>Guarda cifrado. Si existía una versión sin cifrar con el mismo nombre, se borra.</summary>
    Task GuardarAsync(string ruta, Stream contenido, CancellationToken ct = default);
    Task GuardarBytesAsync(string ruta, byte[] datos, CancellationToken ct = default);
    void Guardar(string ruta, Stream contenido);
    void GuardarBytes(string ruta, byte[] datos);

    /// <summary>
    /// Verifica el archivo y devuelve un stream que descifra al leer. Ciérralo (using) al terminar.
    /// Lanza FileNotFoundException si no existe y CryptographicException si fue alterado.
    /// </summary>
    Task<Stream> AbrirLecturaAsync(string ruta, CancellationToken ct = default);
    Task<byte[]> LeerBytesAsync(string ruta, CancellationToken ct = default);
    Stream AbrirLectura(string ruta);
    byte[] LeerBytes(string ruta);

    bool Existe(string ruta);
    /// <summary>Borra el archivo (cifrado y, si hubiera, la versión vieja sin cifrar). Devuelve true si borró algo.</summary>
    bool Eliminar(string ruta);
    void Mover(string origen, string destino, bool sobrescribir = false);
    /// <summary>Lista los archivos con su ruta lógica (sin .fgs).</summary>
    IReadOnlyList<ArchivoVault> Listar(string? subcarpeta = null, bool recursivo = false);
    /// <summary>Ruta completa (lógica, sin .fgs) dentro de la raíz. Útil para guardar en BD como antes.</summary>
    string RutaCompleta(string ruta);

    /// <summary>Cifra los archivos viejos sin cifrar de la raíz (verifica cada uno antes de borrar el original).</summary>
    Task<ResultadoMigracion> MigrarAsync(bool soloListar, Action<string>? log = null, CancellationToken ct = default);
}

/// <param name="Ruta">Ruta relativa a la raíz, sin .fgs (la que usa el sistema).</param>
/// <param name="RutaCompleta">Ruta completa lógica, sin .fgs.</param>
/// <param name="TamanoAlmacenado">Bytes en disco (el cifrado pesa de 94 a 109 bytes más que el original).</param>
/// <param name="Cifrado">false si todavía es un archivo viejo sin cifrar (pendiente de migrar).</param>
public sealed record ArchivoVault(string Ruta, string RutaCompleta, long TamanoAlmacenado, DateTime Modificado, bool Cifrado);

/// <param name="Pendientes">Archivos sin cifrar encontrados (en la raíz y en las carpetas anteriores).</param>
/// <param name="Cifrados">Cifrados dentro de la raíz (se borró el original).</param>
/// <param name="Importados">Copiados cifrados desde RaicesAnteriores (los originales se conservan).</param>
/// <param name="YaImportados">De RaicesAnteriores que ya estaban cifrados en la raíz.</param>
public sealed record ResultadoMigracion(int Pendientes, int Cifrados, int Importados, int YaImportados, int Omitidos, int Errores);

public sealed partial class BovedaArchivos : IBovedaArchivos
{
    private readonly byte[] _clave;
    private readonly bool _leerSinCifrar;
    private readonly string[] _raicesAnteriores;

    public string Raiz { get; }
    public string Area { get; }
    public string Proyecto { get; }
    public string IdClaveProduccion { get; }
    public string IdClaveProyecto { get; }

    public BovedaArchivos(IOptions<MeaxVaultOptions> opciones) : this(opciones.Value) { }

    public BovedaArchivos(MeaxVaultOptions o)
    {
        if (string.IsNullOrWhiteSpace(o.Raiz))
            throw new InvalidOperationException("MEAX Vault: falta MeaxVault:Raiz en appsettings (carpeta del proyecto).");
        Raiz = Path.TrimEndingDirectorySeparator(Path.GetFullPath(o.Raiz.Trim()));
        _leerSinCifrar = o.LeerSinCifrar;
        _raicesAnteriores = (o.RaicesAnteriores ?? [])
            .Where(r => !string.IsNullOrWhiteSpace(r))
            .Select(r => Path.TrimEndingDirectorySeparator(Path.GetFullPath(r.Trim())))
            .Where(r => !r.Equals(Raiz, StringComparison.OrdinalIgnoreCase))
            .ToArray();

        if (!Directory.Exists(Raiz))
            throw new InvalidOperationException($"MEAX Vault: no existe la carpeta {Raiz} o la cuenta {Environment.UserDomainName}\\{Environment.UserName} no tiene acceso.");

        var m = MarcadorVault.Leer(Raiz)
            ?? throw new InvalidOperationException($"MEAX Vault: no existe {Path.Combine(Raiz, MarcadorVault.NombreArchivo)}. Créalo con la skill /meax-vault (o la ventana de recuperación) antes de arrancar.");
        if (string.IsNullOrWhiteSpace(m.Area) || string.IsNullOrWhiteSpace(m.Proyecto))
            throw new InvalidOperationException($"MEAX Vault: el marcador de {Raiz} no trae área y proyecto.");

        var carpeta = Path.GetFileName(Raiz);
        var carpetaArea = Path.GetFileName(Path.GetDirectoryName(Raiz) ?? "");
        if (!string.Equals(carpeta, m.Proyecto, StringComparison.OrdinalIgnoreCase) ||
            !string.Equals(carpetaArea, m.Area, StringComparison.OrdinalIgnoreCase))
            throw new InvalidOperationException($"MEAX Vault: el marcador es de {m.Area}\\{m.Proyecto} pero la carpeta es {carpetaArea}\\{carpeta}.");
        if (string.IsNullOrEmpty(m.IdClaveProduccion) && string.IsNullOrEmpty(m.IdClave))
            throw new InvalidOperationException($"MEAX Vault: el marcador de {Raiz} no trae idClaveProduccion ni idClave; complétalo con /meax-vault o la ventana de recuperación.");

        Area = m.Area;
        Proyecto = m.Proyecto;

        var variable = string.IsNullOrWhiteSpace(o.Variable) ? ClavesVault.VariablePorDefecto : o.Variable.Trim();
        var claveBase = ClavesVault.LeerDeEntorno(variable);
        try
        {
            IdClaveProduccion = FormatoFgs.IdClave(claveBase);
            if (!string.IsNullOrEmpty(m.IdClaveProduccion) && !string.Equals(m.IdClaveProduccion, IdClaveProduccion, StringComparison.OrdinalIgnoreCase))
                throw new InvalidOperationException(
                    $"MEAX Vault: la clave de {variable} (id {IdClaveProduccion}) no es la que espera este proyecto (id {m.IdClaveProduccion}). " +
                    "No se usa para no cifrar con una clave equivocada.");
            _clave = ClavesVault.ClaveProyecto(claveBase, m.Area, m.Proyecto);
        }
        finally
        {
            CryptographicOperations.ZeroMemory(claveBase);
        }

        IdClaveProyecto = FormatoFgs.IdClave(_clave);
        if (!string.IsNullOrEmpty(m.IdClave) && !string.Equals(m.IdClave, IdClaveProyecto, StringComparison.OrdinalIgnoreCase))
            throw new InvalidOperationException($"MEAX Vault: la clave del proyecto (id {IdClaveProyecto}) no coincide con el marcador (id {m.IdClave}).");
    }

    // ------------------------------------------------------------------ rutas

    public string RutaCompleta(string ruta) => Logica(ruta);

    /// <summary>Ruta lógica completa (sin .fgs) dentro de la raíz. Rechaza rutas fuera de ella y el marcador.</summary>
    private string Logica(string ruta)
    {
        if (string.IsNullOrWhiteSpace(ruta)) throw new ArgumentException("MEAX Vault: ruta vacía.", nameof(ruta));
        var completa = Path.GetFullPath(Path.IsPathRooted(ruta) ? ruta : Path.Combine(Raiz, ruta));
        foreach (var vieja in _raicesAnteriores)
        {
            if (completa.StartsWith(vieja + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase))
            {
                completa = Path.GetFullPath(Path.Combine(Raiz, completa[(vieja.Length + 1)..]));
                break;
            }
        }
        if (!completa.StartsWith(Raiz + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase))
            throw new UnauthorizedAccessException($"MEAX Vault: la ruta queda fuera de {Raiz}.");
        if (Path.GetFileName(completa).Equals(MarcadorVault.NombreArchivo, StringComparison.OrdinalIgnoreCase))
            throw new UnauthorizedAccessException("MEAX Vault: el marcador no se lee ni se escribe desde el sistema.");
        return completa;
    }

    private static string Cifrado(string logica) => logica + FormatoFgs.Extension;

    /// <summary>
    /// La misma ruta en las carpetas anteriores (RaicesAnteriores) que todavía exista sin cifrar.
    /// Sirve para leer archivos que aún no se migran; nunca se escribe ahí.
    /// </summary>
    private string? Anterior(string logica)
    {
        if (_raicesAnteriores.Length == 0) return null;
        var rel = Path.GetRelativePath(Raiz, logica);
        foreach (var vieja in _raicesAnteriores)
        {
            var f = Path.Combine(vieja, rel);
            if (File.Exists(f)) return f;
        }
        return null;
    }

    [GeneratedRegex(@"\.tmp-[0-9a-f]{8}$", RegexOptions.IgnoreCase)]
    private static partial Regex Temporal();

    private static string NuevoTemporal(string ruta) => $"{ruta}.tmp-{Guid.NewGuid():N}"[..(ruta.Length + 13)];

    // ------------------------------------------------------------------ escribir

    public async Task GuardarAsync(string ruta, Stream contenido, CancellationToken ct = default)
    {
        var logica = Logica(ruta);
        await CifrarHaciaAsync(contenido, Cifrado(logica), ct).ConfigureAwait(false);
        if (File.Exists(logica)) File.Delete(logica);   // versión vieja sin cifrar
    }

    public async Task GuardarBytesAsync(string ruta, byte[] datos, CancellationToken ct = default)
    {
        using var ms = new MemoryStream(datos, writable: false);
        await GuardarAsync(ruta, ms, ct).ConfigureAwait(false);
    }

    public void Guardar(string ruta, Stream contenido) => GuardarAsync(ruta, contenido).GetAwaiter().GetResult();
    public void GuardarBytes(string ruta, byte[] datos) => GuardarBytesAsync(ruta, datos).GetAwaiter().GetResult();

    /// <summary>Cifra a un temporal y lo mueve al final: nunca queda un .fgs a medias.</summary>
    private async Task CifrarHaciaAsync(Stream contenido, string fisica, CancellationToken ct)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(fisica)!);
        var tmp = NuevoTemporal(fisica);
        try
        {
            var fs = new FileStream(tmp, FileMode.CreateNew, FileAccess.Write, FileShare.None, 81920, FileOptions.Asynchronous);
            await using (fs.ConfigureAwait(false))
            {
                await FormatoFgs.CifrarAsync(contenido, fs, _clave, ct).ConfigureAwait(false);
            }
            File.Move(tmp, fisica, overwrite: true);
        }
        catch
        {
            try { File.Delete(tmp); } catch { /* sin acción */ }
            throw;
        }
    }

    // ------------------------------------------------------------------ leer

    public async Task<Stream> AbrirLecturaAsync(string ruta, CancellationToken ct = default)
    {
        var logica = Logica(ruta);
        var fisica = Cifrado(logica);
        if (File.Exists(fisica))
        {
            var fs = new FileStream(fisica, FileMode.Open, FileAccess.Read, FileShare.Read, 81920, FileOptions.Asynchronous);
            try
            {
                return await FormatoFgs.AbrirDescifradoAsync(fs, _clave, ct).ConfigureAwait(false);
            }
            catch
            {
                await fs.DisposeAsync().ConfigureAwait(false);
                throw;
            }
        }
        if (_leerSinCifrar)
        {
            var plano = File.Exists(logica) ? logica : Anterior(logica);
            if (plano is not null)
                return new FileStream(plano, FileMode.Open, FileAccess.Read, FileShare.Read, 81920, FileOptions.Asynchronous);
        }
        throw new FileNotFoundException("MEAX Vault: no existe el archivo.", logica);
    }

    public async Task<byte[]> LeerBytesAsync(string ruta, CancellationToken ct = default)
    {
        var s = await AbrirLecturaAsync(ruta, ct).ConfigureAwait(false);
        await using (s.ConfigureAwait(false))
        {
            using var ms = new MemoryStream();
            await s.CopyToAsync(ms, ct).ConfigureAwait(false);
            return ms.ToArray();
        }
    }

    public Stream AbrirLectura(string ruta) => AbrirLecturaAsync(ruta).GetAwaiter().GetResult();
    public byte[] LeerBytes(string ruta) => LeerBytesAsync(ruta).GetAwaiter().GetResult();

    // ------------------------------------------------------------------ administrar

    public bool Existe(string ruta)
    {
        var logica = Logica(ruta);
        return File.Exists(Cifrado(logica)) || (_leerSinCifrar && (File.Exists(logica) || Anterior(logica) is not null));
    }

    public bool Eliminar(string ruta)
    {
        var logica = Logica(ruta);
        bool borrado = false;
        foreach (var f in new[] { Cifrado(logica), logica })
        {
            if (File.Exists(f)) { File.Delete(f); borrado = true; }
        }
        // Copia sin cifrar que quedó en una carpeta anterior: el sistema la borraba antes, la borra ahora.
        for (var vieja = Anterior(logica); vieja is not null; vieja = Anterior(logica))
        {
            File.Delete(vieja);
            borrado = true;
        }
        return borrado;
    }

    public void Mover(string origen, string destino, bool sobrescribir = false)
    {
        var o = Logica(origen);
        var d = Logica(destino);
        Directory.CreateDirectory(Path.GetDirectoryName(d)!);
        if (File.Exists(Cifrado(o)))
        {
            // La clave es del proyecto, no de la ruta: se mueve tal cual, sin volver a cifrar.
            File.Move(Cifrado(o), Cifrado(d), sobrescribir);
            if (sobrescribir && File.Exists(d)) File.Delete(d);
        }
        else if (File.Exists(o))
        {
            File.Move(o, d, sobrescribir);
        }
        else if (Anterior(o) is { } vieja)
        {
            // Todavía no migrado: se cifra en el destino (verificado) y se quita de la carpeta anterior.
            if (!sobrescribir && (File.Exists(Cifrado(d)) || File.Exists(d)))
                throw new IOException($"MEAX Vault: ya existe {d}.");
            CifrarVerificadoAsync(vieja, Cifrado(d), CancellationToken.None).GetAwaiter().GetResult();
            if (File.Exists(d)) File.Delete(d);
            File.Delete(vieja);
        }
        else
        {
            throw new FileNotFoundException("MEAX Vault: no existe el archivo.", o);
        }
    }

    public IReadOnlyList<ArchivoVault> Listar(string? subcarpeta = null, bool recursivo = false)
    {
        var carpeta = string.IsNullOrWhiteSpace(subcarpeta) ? Raiz : Logica(subcarpeta);
        var lista = new Dictionary<string, ArchivoVault>(StringComparer.OrdinalIgnoreCase);
        if (!Directory.Exists(carpeta)) return [];

        var opcion = recursivo ? SearchOption.AllDirectories : SearchOption.TopDirectoryOnly;
        foreach (var f in Directory.EnumerateFiles(carpeta, "*", opcion))
        {
            var nombre = Path.GetFileName(f);
            if (nombre.Equals(MarcadorVault.NombreArchivo, StringComparison.OrdinalIgnoreCase) || Temporal().IsMatch(nombre)) continue;
            var info = new FileInfo(f);
            if (nombre.EndsWith(FormatoFgs.Extension, StringComparison.OrdinalIgnoreCase))
            {
                var logica = f[..^FormatoFgs.Extension.Length];
                lista[logica] = new ArchivoVault(Path.GetRelativePath(Raiz, logica), logica, info.Length, info.LastWriteTime, true);
            }
            else if (_leerSinCifrar && !lista.ContainsKey(f))
            {
                lista[f] = new ArchivoVault(Path.GetRelativePath(Raiz, f), f, info.Length, info.LastWriteTime, false);
            }
        }
        return lista.Values.OrderBy(a => a.Ruta, StringComparer.OrdinalIgnoreCase).ToList();
    }

    // ------------------------------------------------------------------ migración

    public async Task<ResultadoMigracion> MigrarAsync(bool soloListar, Action<string>? log = null, CancellationToken ct = default)
    {
        log ??= _ => { };
        int pendientes = 0, cifrados = 0, importados = 0, yaImportados = 0, omitidos = 0, errores = 0;

        // 1) Archivos sin cifrar dentro de la raíz: se cifran, se verifican y se borra el original.
        foreach (var f in Directory.EnumerateFiles(Raiz, "*", SearchOption.AllDirectories).ToList())
        {
            ct.ThrowIfCancellationRequested();
            if (!EsMigrable(f)) continue;
            var rel = Path.GetRelativePath(Raiz, f);
            pendientes++;
            if (soloListar) { log($"Pendiente: {rel}"); continue; }

            var fisica = Cifrado(f);
            if (File.Exists(fisica)) { omitidos++; log($"Omitido (ya existe {rel}{FormatoFgs.Extension}; revisa cuál es el bueno): {rel}"); continue; }
            try
            {
                await CifrarVerificadoAsync(f, fisica, ct).ConfigureAwait(false);
                File.Delete(f);
                cifrados++;
                log($"Cifrado: {rel}");
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                errores++;
                log($"ERROR {rel}: {ex.Message}");
            }
        }

        // 2) Carpetas anteriores (RaicesAnteriores): se copian cifrados a la raíz con la misma ruta relativa.
        //    Los originales NO se borran: se eliminan a mano cuando el sistema ya funcione con la NAS.
        foreach (var vieja in _raicesAnteriores)
        {
            if (!Directory.Exists(vieja)) { log($"Carpeta anterior no encontrada (se omite): {vieja}"); continue; }
            foreach (var f in Directory.EnumerateFiles(vieja, "*", SearchOption.AllDirectories).ToList())
            {
                ct.ThrowIfCancellationRequested();
                if (!EsMigrable(f)) continue;
                var rel = Path.GetRelativePath(vieja, f);
                string logica;
                try { logica = Logica(rel); }
                catch (Exception ex) { errores++; log($"ERROR {f}: {ex.Message}"); continue; }

                if (File.Exists(Cifrado(logica))) { yaImportados++; continue; }
                pendientes++;
                if (File.Exists(logica)) { omitidos++; log($"Omitido (ya existe sin cifrar en la raíz): {rel}"); continue; }
                if (soloListar) { log($"Pendiente (importar de {vieja}): {rel}"); continue; }
                try
                {
                    await CifrarVerificadoAsync(f, Cifrado(logica), ct).ConfigureAwait(false);
                    importados++;
                    log($"Importado: {rel}");
                }
                catch (Exception ex) when (ex is not OperationCanceledException)
                {
                    errores++;
                    log($"ERROR {f}: {ex.Message}");
                }
            }
        }
        return new ResultadoMigracion(pendientes, cifrados, importados, yaImportados, omitidos, errores);
    }

    private static bool EsMigrable(string f)
    {
        var nombre = Path.GetFileName(f);
        return !(nombre.Equals(MarcadorVault.NombreArchivo, StringComparison.OrdinalIgnoreCase) || Temporal().IsMatch(nombre)
                 || nombre.EndsWith(FormatoFgs.Extension, StringComparison.OrdinalIgnoreCase)
                 || nombre.EndsWith(".cif", StringComparison.OrdinalIgnoreCase)
                 || nombre.Equals("Thumbs.db", StringComparison.OrdinalIgnoreCase)
                 || nombre.Equals("desktop.ini", StringComparison.OrdinalIgnoreCase));
    }

    /// <summary>Cifra <paramref name="origen"/> a <paramref name="fisica"/> y lo vuelve a leer: el hash debe ser idéntico.</summary>
    private async Task CifrarVerificadoAsync(string origen, string fisica, CancellationToken ct)
    {
        byte[] hashOriginal;
        var fs = new FileStream(origen, FileMode.Open, FileAccess.Read, FileShare.Read, 81920, FileOptions.Asynchronous);
        await using (fs.ConfigureAwait(false))
        {
            hashOriginal = await SHA256.HashDataAsync(fs, ct).ConfigureAwait(false);
            fs.Position = 0;
            await CifrarHaciaAsync(fs, fisica, ct).ConfigureAwait(false);
        }

        byte[] hashCifrado;
        var cifrado = new FileStream(fisica, FileMode.Open, FileAccess.Read, FileShare.Read, 81920, FileOptions.Asynchronous);
        Stream lector;
        try { lector = await FormatoFgs.AbrirDescifradoAsync(cifrado, _clave, ct).ConfigureAwait(false); }
        catch { await cifrado.DisposeAsync().ConfigureAwait(false); File.Delete(fisica); throw; }
        await using (lector.ConfigureAwait(false))
        {
            hashCifrado = await SHA256.HashDataAsync(lector, ct).ConfigureAwait(false);
        }

        if (!CryptographicOperations.FixedTimeEquals(hashOriginal, hashCifrado))
        {
            File.Delete(fisica);
            throw new CryptographicException("la verificación no coincidió; se conservó el original");
        }
    }
}
