<#
.SYNOPSIS
    MEAX Vault · crea la carpeta del proyecto con su árbol y su .meax-vault.json.
.DESCRIPTION
    Producción: crea <Carpeta> (en la NAS) con el marcador que espera la clave de producción (idClaveProduccion
                de config\meax-vault.json). No necesita ni lee la clave de producción.
    -Desarrollo: crea el espejo <carpetaDesarrollo>\<area>\<proyecto> con el marcador de TU clave de desarrollo
                (MEAX_VAULT_KEY de tu usuario). Solo se muestra su id.
    Es idempotente: si el marcador ya existe y coincide, solo completa las subcarpetas. Si no coincide, se detiene.
    -Carpeta acepta la ruta completa o la corta <area>\<NN_Proyecto>, que se completa con raizNas de la config.
.EXAMPLE
    .\New-ProyectoVault.ps1 -Carpeta \\10.228.26.223\Proyectos\01_rh\00_Example -Subcarpetas Contracts,Photos
    .\New-ProyectoVault.ps1 -Carpeta 01_rh\00_Example -Subcarpetas Contracts,Photos
    .\New-ProyectoVault.ps1 -Carpeta \\10.228.26.223\Proyectos\01_rh\00_Example -Subcarpetas Contracts,Photos -Desarrollo
.OUTPUTS
    JSON: { estado: creado|existente, entorno, carpeta, area, proyecto, idClaveProduccion, subcarpetas }
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory)] [string]$Carpeta,
    [string[]]$Subcarpetas = @(),
    [switch]$Desarrollo,
    [string]$RaizDesarrollo,
    [string]$IdClaveProduccion
)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'MeaxVaultComun.ps1')

$cfg = Get-ConfigVault
$Carpeta = $Carpeta.Trim().TrimEnd('\', '/')
# La forma corta <area>\<NN_Proyecto> (la que se le pregunta al usuario) se resuelve contra la raíz de la NAS. Sin
# esto, en producción se buscaba la carpeta del área en el directorio actual y el script decía que no existía.
if (-not [IO.Path]::IsPathRooted($Carpeta)) { $Carpeta = Join-Path $cfg.raizNas $Carpeta.TrimStart('\', '/') }
$p = Get-PartesVault $Carpeta

if ($Desarrollo) {
    $raizDev = if ($RaizDesarrollo) { $RaizDesarrollo } else { $cfg.carpetaDesarrollo }
    $destino = Join-Path (Join-Path $raizDev $p.Area) $p.Proyecto
    $base = Read-ClaveEntornoVault $cfg.variable
    try { $idEsperado = Get-IdClaveVault $base } finally { [Array]::Clear($base, 0, $base.Length) }
    if ($idEsperado -eq $cfg.idClaveProduccion) {
        throw "La $($cfg.variable) de este equipo es la de PRODUCCIÓN; en desarrollo se usa una aleatoria (Initialize-ClaveDesarrollo.ps1)."
    }
    $entorno = 'desarrollo'
} else {
    $destino = $Carpeta
    $idEsperado = if ($IdClaveProduccion) { $IdClaveProduccion } else { $cfg.idClaveProduccion }
    if ($idEsperado -notmatch '^[0-9a-f]{16}$') { throw "idClaveProduccion inválido: '$idEsperado'." }
    $padre = Split-Path -Parent $destino
    if (-not (Test-Path -LiteralPath $padre -PathType Container)) { throw "No existe la carpeta del área o no hay acceso: $padre" }
    $entorno = 'produccion'
}

# Subcarpetas: rutas relativas simples, sin .. ni unidades ("A,B,C" llega como un solo texto con -File)
$Subcarpetas = @($Subcarpetas | ForEach-Object { $_ -split ',' } | ForEach-Object { $_.Trim() } | Where-Object { $_ })
foreach ($s in $Subcarpetas) {
    if (-not $s -or [IO.Path]::IsPathRooted($s) -or $s -match '(^|[\\/])\.\.([\\/]|$)' -or $s -match '[:*?"<>|]') {
        throw "Subcarpeta inválida: '$s' (usa rutas relativas como Contracts o Photos\2026)."
    }
}

$estado = 'creado'
$m = Read-MarcadorVault $destino
if ($m) {
    $idM = if ($m.PSObject.Properties['idClaveProduccion']) { $m.idClaveProduccion } else { $null }
    if ($m.area -ine $p.Area -or $m.proyecto -ine $p.Proyecto) {
        throw "Ya hay un marcador en $destino pero es de $($m.area)/$($m.proyecto). No se toca."
    }
    if ($idM -and $idM -ne $idEsperado) {
        $que = if ($Desarrollo) { 'otra clave de desarrollo (¿se regeneró MEAX_VAULT_KEY?). Borra la carpeta de desarrollo si sus archivos no importan' } else { 'otra clave de producción. Revísalo con la ventana de recuperación' }
        throw "El marcador de $destino espera la clave $idM y aquí se espera $idEsperado`: $que."
    }
    if (-not $idM) { throw "El marcador de $destino no trae idClaveProduccion; complétalo con la ventana de recuperación." }
    $estado = 'existente'
} else {
    New-Item -ItemType Directory -Path $destino -Force | Out-Null
    [void](Write-MarcadorVault -Carpeta $destino -IdClaveProduccion $idEsperado)
}

foreach ($s in $Subcarpetas) { New-Item -ItemType Directory -Path (Join-Path $destino $s) -Force | Out-Null }

[ordered]@{
    estado            = $estado
    entorno           = $entorno
    carpeta           = $destino
    area              = $p.Area
    proyecto          = $p.Proyecto
    idClaveProduccion = $idEsperado
    subcarpetas       = $Subcarpetas
} | ConvertTo-Json
