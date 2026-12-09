<#
.SYNOPSIS
    MEAX Vault · dice si esta skill es la última publicada y, con -Proyecto, si la librería de un sistema está al día.
.DESCRIPTION
    Compara tres versiones:
      skill             : la de esta instalación (.claude-plugin/plugin.json del plugin).
      ultimaPublicada   : la de main en GitHub (urlVersion de config\meax-vault.json). Sólo se pide ese archivo
                          público; no se manda nada del equipo ni del proyecto. Si no hay red, sale null y no bloquea.
      libreriaProyecto  : la copia de MeaxVault\ dentro del sistema (MeaxVaultVersion.cs). Una copia sin ese archivo
                          es anterior a la 1.1.0.
    Además revisa que la plantilla de la librería diga la misma versión que la skill (si no, quien publicó olvidó
    subirla en los dos lados).
.EXAMPLE
    .\Test-VersionSkill.ps1
    .\Test-VersionSkill.ps1 -Proyecto C:\repos\MiSistema
.OUTPUTS
    JSON: { skill, plantilla, ultimaPublicada, skillAlDia, libreriaProyecto, libreriaAlDia, avisos }.
    Siempre sale con código 0: es informativo.
#>
[CmdletBinding()]
param(
    [string]$Proyecto,
    [int]$TiempoSegundos = 5
)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'MeaxVaultComun.ps1')
$cfg = Get-ConfigVault

$dirSkill = Split-Path $PSScriptRoot -Parent
$dirPlugin = Split-Path (Split-Path $dirSkill -Parent) -Parent
$avisos = New-Object System.Collections.ArrayList

function Get-VersionDeArchivoCs([string]$Ruta) {
    if (-not (Test-Path -LiteralPath $Ruta -PathType Leaf)) { return $null }
    $m = [regex]::Match([IO.File]::ReadAllText($Ruta), 'const\s+string\s+Actual\s*=\s*"([0-9][0-9.]*)"')
    if ($m.Success) { return $m.Groups[1].Value } else { return $null }
}

function ConvertTo-Version([string]$Texto) {
    $v = $null
    if ($Texto -and [version]::TryParse($Texto, [ref]$v)) { return $v }
    return $null
}

# 1) Esta instalación
$skill = $null
$manifiesto = Join-Path $dirPlugin '.claude-plugin\plugin.json'
if (Test-Path -LiteralPath $manifiesto) {
    $skill = (Get-Content -LiteralPath $manifiesto -Raw -Encoding UTF8 | ConvertFrom-Json).version
}
if (-not $skill) { [void]$avisos.Add('Esta instalación no trae versión en plugin.json: es anterior a la 1.1.0.') }

$plantilla = Get-VersionDeArchivoCs (Join-Path $dirSkill 'templates\MeaxVault\MeaxVaultVersion.cs')
if ($skill -and $plantilla -and $skill -ne $plantilla) {
    [void]$avisos.Add("La skill dice $skill y la plantilla de la librería ${plantilla}: al publicar se subió una y no la otra.")
}

# 2) Lo último publicado
$ultima = $null
if ($cfg.PSObject.Properties['urlVersion'] -and $cfg.urlVersion) {
    try {
        $remoto = Invoke-RestMethod -Uri $cfg.urlVersion -TimeoutSec $TiempoSegundos -UseBasicParsing
        if ($remoto -is [string]) { $remoto = $remoto | ConvertFrom-Json }
        $ultima = $remoto.version
    } catch {
        [void]$avisos.Add('No se pudo consultar la última versión publicada (sin red o sin acceso a GitHub). Se sigue sin compararla.')
    }
}

$skillAlDia = $null
$vSkill = ConvertTo-Version $skill; $vUltima = ConvertTo-Version $ultima
if ($vUltima) {
    $skillAlDia = [bool]($vSkill -and $vSkill -ge $vUltima)
    if (-not $skillAlDia) {
        $tiene = if ($skill) { $skill } else { 'sin versión' }
        [void]$avisos.Add("Esta skill está DESACTUALIZADA: tienes $tiene y la publicada es $ultima. Actualiza el plugin meax-vault antes de seguir.")
    }
}

# 3) La copia de la librería dentro del sistema
$libreria = $null; $libreriaAlDia = $null
if ($Proyecto) {
    $copias = @(Get-ChildItem -LiteralPath $Proyecto -Recurse -Directory -Filter 'MeaxVault' -ErrorAction SilentlyContinue |
        Where-Object { $_.FullName -notmatch '\\(bin|obj|node_modules|\.git)\\' -and (Test-Path -LiteralPath (Join-Path $_.FullName 'BovedaArchivos.cs')) })
    if (-not $copias.Count) {
        $libreria = 'no instalada'
    } else {
        $libreria = Get-VersionDeArchivoCs (Join-Path $copias[0].FullName 'MeaxVaultVersion.cs')
        if (-not $libreria) { $libreria = 'anterior a 1.1.0' }
        $vLib = ConvertTo-Version $libreria
        $referencia = if ($vUltima) { $vUltima } else { ConvertTo-Version $plantilla }
        if ($referencia) {
            $libreriaAlDia = [bool]($vLib -and $vLib -ge $referencia)
            if (-not $libreriaAlDia) {
                [void]$avisos.Add("La librería de $($copias[0].FullName) es $libreria y la vigente es $referencia. Se actualiza con Install-LibreriaVault.ps1 -Actualizar.")
            }
        }
    }
}

[ordered]@{
    skill            = $skill
    plantilla        = $plantilla
    ultimaPublicada  = $ultima
    skillAlDia       = $skillAlDia
    libreriaProyecto = $libreria
    libreriaAlDia    = $libreriaAlDia
    avisos           = @($avisos)
} | ConvertTo-Json -Depth 3
