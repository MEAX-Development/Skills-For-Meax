<#
.SYNOPSIS
    MEAX Vault · lee el esquema NN_nombre de una carpeta de la NAS y sugiere el siguiente número.
.EXAMPLE
    .\Get-EsquemaNas.ps1 -Ruta \\10.228.26.223\Proyectos\01_rh
    .\Get-EsquemaNas.ps1 -Ruta \\10.228.26.223\Proyectos\01_rh -Nombre Vacations    # valida y arma la sugerencia
.OUTPUTS
    JSON: ruta, tipo (raiz|area|proyecto|otra), area, carpetas [{nombre, numero, esquema, marcador, idClaveProduccion}],
          siguienteNumero, sugerencia, errores.
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory)] [string]$Ruta,
    [string]$Nombre
)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'MeaxVaultComun.ps1')

$cfg = Get-ConfigVault
$Ruta = $Ruta.Trim().TrimEnd('\', '/')
$res = [ordered]@{ ruta = $Ruta; existe = $false; tipo = 'otra'; area = $null; carpetas = @(); siguienteNumero = $null; sugerencia = $null; errores = @() }

if (-not (Test-Path -LiteralPath $Ruta -PathType Container)) {
    $res.errores += "No existe la carpeta o no hay acceso: $Ruta"
    $res | ConvertTo-Json -Depth 5
    return
}
$res.existe = $true

$raiz = $cfg.raizNas.TrimEnd('\')
$hoja = Split-Path -Leaf $Ruta
if ($Ruta -ieq $raiz) { $res.tipo = 'raiz' }
elseif ((Split-Path -Parent $Ruta) -ieq $raiz -and $hoja -match $script:MV_PATRON) { $res.tipo = 'area'; $res.area = $hoja }
elseif ((Test-Path -LiteralPath (Join-Path $Ruta $script:MV_MARCADOR))) { $res.tipo = 'proyecto' }
elseif ($hoja -match $script:MV_PATRON) { $res.tipo = 'area'; $res.area = $hoja }   # área fuera de la raíz configurada (desarrollo)

$usados = @()
foreach ($d in (Get-ChildItem -LiteralPath $Ruta -Directory -Force -ErrorAction SilentlyContinue | Sort-Object Name)) {
    $esq = $d.Name -match $script:MV_PATRON
    $num = if ($esq) { [int]$d.Name.Substring(0, 2) } else { $null }
    if ($esq) { $usados += $num }
    $m = $null
    try { $m = Read-MarcadorVault $d.FullName } catch { $res.errores += "Marcador ilegible en $($d.Name): $($_.Exception.Message)" }
    $res.carpetas += [ordered]@{
        nombre            = $d.Name
        numero            = $num
        esquema           = $esq
        marcador          = [bool]$m
        idClaveProduccion = if ($m -and $m.PSObject.Properties['idClaveProduccion']) { $m.idClaveProduccion } else { $null }
    }
}

$sig = 0
while ($usados -contains $sig) { $sig++ }
if ($sig -gt 99) { $res.errores += 'Ya no hay números libres (00-99).' } else { $res.siguienteNumero = '{0:D2}' -f $sig }

if ($Nombre) {
    # Nombre en inglés, PascalCase, sin espacios ni acentos: "employee vacations" -> EmployeeVacations
    $limpio = ($Nombre.Normalize([Text.NormalizationForm]::FormD) -replace '\p{Mn}', '')
    $limpio = (($limpio -split '[^A-Za-z0-9]+' | Where-Object { $_ } | ForEach-Object { $_.Substring(0, 1).ToUpper() + $_.Substring(1) }) -join '')
    if (-not $limpio) { $res.errores += "El nombre '$Nombre' no tiene letras válidas." }
    elseif ($res.siguienteNumero) {
        $res.sugerencia = "$($res.siguienteNumero)_$limpio"
        $choca = $res.carpetas | Where-Object { $_.esquema -and $_.nombre.Substring(3) -ieq $limpio }
        if ($choca) { $res.errores += "Ya existe una carpeta con ese nombre: $(@($choca)[0].nombre)" }
    }
}

$res | ConvertTo-Json -Depth 5
