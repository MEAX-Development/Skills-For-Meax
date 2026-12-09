// MEAX Vault: versión de esta copia de la librería.
//
// Es la misma versión de la skill que la instaló (plugins/meax-vault/.claude-plugin/plugin.json). Sale en el log al
// arrancar ("MEAX Vault listo: ... librería 1.1.0") y la lee Test-VersionSkill.ps1 -Proyecto para decir si un sistema
// tiene una copia vieja. Una copia sin este archivo es anterior a la 1.1.0.

namespace MeaxVault;

public static class MeaxVaultVersion
{
    public const string Actual = "1.1.0";
}
