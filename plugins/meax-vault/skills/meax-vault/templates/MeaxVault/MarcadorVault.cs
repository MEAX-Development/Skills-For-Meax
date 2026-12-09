// MEAX Vault: marcador .meax-vault.json de la carpeta del proyecto (en la NAS o en la carpeta de desarrollo).
// Solo trae datos públicos (área, proyecto, nombre de la variable e ids de clave). Nunca una clave.
// El sistema solo lo LEE; lo crean la skill /meax-vault o la ventana de recuperación.

using System.Text.Json;
using System.Text.Json.Serialization;

namespace MeaxVault;

public sealed class MarcadorVault
{
    public const string NombreArchivo = ".meax-vault.json";

    [JsonPropertyName("esquema")] public int Esquema { get; set; }
    [JsonPropertyName("area")] public string? Area { get; set; }
    [JsonPropertyName("proyecto")] public string? Proyecto { get; set; }
    [JsonPropertyName("variable")] public string? Variable { get; set; }
    [JsonPropertyName("formato")] public int Formato { get; set; }
    [JsonPropertyName("extension")] public string? Extension { get; set; }
    [JsonPropertyName("idClave")] public string? IdClave { get; set; }
    [JsonPropertyName("idClaveProduccion")] public string? IdClaveProduccion { get; set; }

    private static readonly JsonSerializerOptions Opciones = new() { PropertyNameCaseInsensitive = true };

    /// <summary>Lee el marcador de la carpeta; null si no existe.</summary>
    public static MarcadorVault? Leer(string carpeta)
    {
        var ruta = Path.Combine(carpeta, NombreArchivo);
        if (!File.Exists(ruta)) return null;
        try
        {
            return JsonSerializer.Deserialize<MarcadorVault>(File.ReadAllText(ruta), Opciones);
        }
        catch (JsonException ex)
        {
            throw new InvalidOperationException($"MEAX Vault: {ruta} no es un JSON válido: {ex.Message}", ex);
        }
    }
}
