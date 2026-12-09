// MEAX Vault: de dónde sale la clave de cada proyecto.
//
//   MEAX_VAULT_KEY (variable de entorno, 64 hex)
//       producción: la instala el responsable en el servidor con Instalar-ClaveProduccion.ps1
//       desarrollo: clave aleatoria de tu usuario (Initialize-ClaveDesarrollo.ps1 de la skill)
//   Clave del proyecto = HKDF-SHA256(MEAX_VAULT_KEY, salt "meax-vault-v1",
//                                    info "meax-vault proyecto v1:" + "<area>/<proyecto>" en minúsculas)
//
// Nunca se escribe una clave en appsettings, web.config, logs ni mensajes de error.

using System.Security.Cryptography;
using System.Text;

namespace MeaxVault;

public static class ClavesVault
{
    public const string VariablePorDefecto = "MEAX_VAULT_KEY";

    private static readonly byte[] Salt = "meax-vault-v1"u8.ToArray();
    private const string InfoProyecto = "meax-vault proyecto v1:";

    /// <summary>Clave del proyecto a partir de la clave de producción (o la de desarrollo).</summary>
    public static byte[] ClaveProyecto(byte[] claveBase, string area, string proyecto)
    {
        var etiqueta = $"{area}/{proyecto}".ToLowerInvariant();
        return HKDF.DeriveKey(HashAlgorithmName.SHA256, claveBase, 32, Salt, Encoding.UTF8.GetBytes(InfoProyecto + etiqueta));
    }

    /// <summary>Lee la clave (64 hex) de la variable de entorno. Los errores nunca incluyen el valor.</summary>
    public static byte[] LeerDeEntorno(string variable)
    {
        var hex = Environment.GetEnvironmentVariable(variable)?.Trim();
        if (string.IsNullOrEmpty(hex))
            throw new InvalidOperationException(
                $"MEAX Vault: no existe la variable de entorno {variable}. " +
                "En el servidor la instala el responsable de las claves (Instalar-ClaveProduccion.ps1) y luego se reinicia IIS/el servicio. " +
                "En desarrollo corre scripts\\Initialize-ClaveDesarrollo.ps1 de la skill /meax-vault y reinicia Visual Studio o la terminal.");
        if (hex.Length != 64 || !hex.All(Uri.IsHexDigit))
            throw new InvalidOperationException($"MEAX Vault: la variable {variable} no contiene una clave válida (se esperan 64 caracteres hexadecimales).");
        return Convert.FromHexString(hex);
    }
}
