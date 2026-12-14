<#
.SYNOPSIS
    MEAX Vault · crea la clave de DESARROLLO (aleatoria) en la variable MEAX_VAULT_KEY de tu usuario.
.DESCRIPTION
    - Si ya existe, no la cambia (los archivos de desarrollo dependen de ella): solo muestra su id.
    - Nunca muestra la clave. Se niega a correr en el servidor de producción o si la variable existe a nivel máquina.
    - Después de crearla, reinicia Visual Studio / la terminal para que la vean.
.PARAMETER Ambito
    User (por defecto) o Process (solo esta sesión; para pruebas).
.OUTPUTS
    JSON: { estado: creada|existente, ambito, id }
#>
[CmdletBinding()]
param(
    [ValidateSet('User', 'Process')] [string]$Ambito = 'User'
)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'MeaxVaultComun.ps1')

$cfg = Get-ConfigVault
$var = $cfg.variable

$servidores = @($cfg.servidores) + @($cfg.servidor) | Where-Object { $_ }
if ($servidores -contains $env:COMPUTERNAME) {
    throw "Este equipo es un servidor de producción ($env:COMPUTERNAME). La clave de desarrollo no se crea aquí."
}
if ([Environment]::GetEnvironmentVariable($var, 'Machine')) {
    throw "$var ya existe a nivel máquina en este equipo (parece un servidor). No se crea una clave de desarrollo."
}

$existente = [Environment]::GetEnvironmentVariable($var, $Ambito)
if ($existente) {
    $existente = $existente.Trim()
    if ($existente -notmatch '^[0-9a-fA-F]{64}$') { throw "$var ($Ambito) existe pero no es una clave válida (64 hex). Revísala o bórrala antes de continuar." }
    $b = ConvertFrom-HexVault $existente
    $existente = $null
    try { $id = Get-IdClaveVault $b } finally { [Array]::Clear($b, 0, $b.Length) }
    if ($id -eq $cfg.idClaveProduccion) { throw "La $var de tu usuario es la de PRODUCCIÓN. Quítala de tu usuario; en desarrollo se usa una aleatoria." }
    [ordered]@{ estado = 'existente'; ambito = $Ambito; id = $id } | ConvertTo-Json
    return
}

$clave = Get-AleatoriosVault 32
try {
    $hex = ([BitConverter]::ToString($clave) -replace '-', '').ToLower()
    [Environment]::SetEnvironmentVariable($var, $hex, $Ambito)
    if ($Ambito -eq 'User') { [Environment]::SetEnvironmentVariable($var, $hex, 'Process') }   # visible en esta sesión
    $hex = $null
    $id = Get-IdClaveVault $clave
} finally { [Array]::Clear($clave, 0, $clave.Length) }

[ordered]@{ estado = 'creada'; ambito = $Ambito; id = $id } | ConvertTo-Json
