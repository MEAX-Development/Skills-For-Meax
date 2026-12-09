<#
.SYNOPSIS
    MEAX Vault · cruza las rutas que guarda la base de datos contra los .fgs de la carpeta del proyecto.
.DESCRIPTION
    Test-ArchivoVault.ps1 dice si lo que hay en la carpeta está bien cifrado; este dice si está TODO lo que la base
    cita. Después de migrar es la prueba que importa: un archivo que la base cita y no está es un adjunto que nadie va
    a poder abrir, y eso no lo detecta revisar la carpeta.

    -Rutas es un CSV con una columna de rutas (por omisión "Ruta") y, si se tiene, una de tamaños originales en bytes
    (por omisión "Tamano"). Lo arma Invoke-ConsultaBd.ps1 con -Salida. Las rutas pueden ser relativas a la carpeta del
    proyecto o completas; las completas de la carpeta vieja se traducen con -RaicesAnteriores, igual que la librería.

    Reporta:
      sinArchivo   : la base cita la ruta y no existe su .fgs           (falla)
      tamanoRaro   : el .fgs no mide lo que el original más el cifrado  (falla)
      huerfanos    : .fgs que ninguna fila cita                         (aviso: suelen ser archivos de filas borradas)
      sinCifrar    : archivos sin cifrar dentro de la carpeta           (aviso: migración pendiente)
    El cifrado v2 agrega 61 bytes de encabezado, 32 de etiqueta y de 1 a 16 de relleno: de 94 a 109 bytes.
.EXAMPLE
    .\Test-ReferenciasVault.ps1 -Ruta \\10.228.26.223\Proyectos\09_lgl\00_LegalSystem -Rutas C:\temp\refs.csv
.OUTPUTS
    JSON con conteos y las listas (las primeras 200 de cada una). Código de salida 1 si hay sinArchivo o tamanoRaro.
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory)] [string]$Ruta,
    [Parameter(Mandatory)] [string]$Rutas,
    [string]$Columna = 'Ruta',
    [string]$ColumnaTamano = 'Tamano',
    [string[]]$RaicesAnteriores = @(),
    [int]$Maximo = 200
)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'MeaxVaultComun.ps1')

$raiz = (Resolve-Path -LiteralPath $Ruta).ProviderPath.TrimEnd('\')
if (-not (Test-Path -LiteralPath (Join-Path $raiz $script:MV_MARCADOR))) { throw "No hay $($script:MV_MARCADOR) en $raiz." }
$filas = @(Import-Csv -LiteralPath $Rutas -Encoding UTF8)
if ($filas.Count -and -not $filas[0].PSObject.Properties[$Columna]) {
    throw "El CSV no trae la columna '$Columna'. Trae: $(@($filas[0].PSObject.Properties.Name) -join ', ')."
}
$conTamano = $filas.Count -and $filas[0].PSObject.Properties[$ColumnaTamano]
$minExtra = $script:MV_ENCAB_V2 + $script:MV_TAG + 1
$maxExtra = $script:MV_ENCAB_V2 + $script:MV_TAG + 16
$anteriores = @($RaicesAnteriores | ForEach-Object { $_.TrimEnd('\', '/') } | Where-Object { $_ })

function ConvertTo-Relativa([string]$p) {
    $p = $p.Trim().Replace('/', '\')
    if (-not [IO.Path]::IsPathRooted($p)) { return $p.TrimStart('\') }
    foreach ($base in @($raiz) + $anteriores) {
        if ($p.StartsWith($base + '\', [StringComparison]::OrdinalIgnoreCase)) { return $p.Substring($base.Length + 1) }
    }
    return $null
}

$citados = New-Object 'System.Collections.Generic.HashSet[string]' ([StringComparer]::OrdinalIgnoreCase)
$sinRuta = 0; $conArchivo = 0
$sinArchivo = New-Object System.Collections.ArrayList
$tamanoRaro = New-Object System.Collections.ArrayList
$fuera = New-Object System.Collections.ArrayList

foreach ($f in $filas) {
    $valor = [string]$f.$Columna
    if (-not $valor.Trim()) { $sinRuta++; continue }
    $rel = ConvertTo-Relativa $valor
    if (-not $rel) { [void]$fuera.Add($valor); continue }
    if ($rel.EndsWith($script:MV_EXT, [StringComparison]::OrdinalIgnoreCase)) { $rel = $rel.Substring(0, $rel.Length - $script:MV_EXT.Length) }
    [void]$citados.Add($rel)
    $fgs = Join-Path $raiz ($rel + $script:MV_EXT)
    if (-not (Test-Path -LiteralPath $fgs -PathType Leaf)) { [void]$sinArchivo.Add($rel); continue }
    $conArchivo++
    if ($conTamano -and "$($f.$ColumnaTamano)".Trim()) {
        $original = [long]$f.$ColumnaTamano
        $cifrado = (Get-Item -LiteralPath $fgs).Length
        $extra = $cifrado - $original
        if ($extra -lt $minExtra -or $extra -gt $maxExtra) {
            [void]$tamanoRaro.Add([ordered]@{ ruta = $rel; original = $original; cifrado = $cifrado; diferencia = $extra })
        }
    }
}

$huerfanos = New-Object System.Collections.ArrayList
$sinCifrar = New-Object System.Collections.ArrayList
foreach ($a in Get-ChildItem -LiteralPath $raiz -File -Recurse -Force) {
    if ($a.Name -ieq $script:MV_MARCADOR -or $a.Name -match '\.tmp-[0-9a-f]{8}$') { continue }
    $rel = $a.FullName.Substring($raiz.Length + 1)
    if ($rel.EndsWith($script:MV_EXT, [StringComparison]::OrdinalIgnoreCase)) {
        $logica = $rel.Substring(0, $rel.Length - $script:MV_EXT.Length)
        if (-not $citados.Contains($logica)) { [void]$huerfanos.Add($logica) }
    } else {
        [void]$sinCifrar.Add($rel)
    }
}

function Select-Primeros($lista) { return ,@($lista | Select-Object -First $Maximo) }

$res = [ordered]@{
    carpeta          = $raiz
    filas            = $filas.Count
    sinRuta          = $sinRuta
    conArchivo       = $conArchivo
    revisoTamano     = [bool]$conTamano
    rangoEsperado    = "+$minExtra a +$maxExtra bytes"
    totalSinArchivo  = $sinArchivo.Count
    totalTamanoRaro  = $tamanoRaro.Count
    totalFueraDeRaiz = $fuera.Count
    totalHuerfanos   = $huerfanos.Count
    totalSinCifrar   = $sinCifrar.Count
    sinArchivo       = Select-Primeros $sinArchivo
    tamanoRaro       = Select-Primeros $tamanoRaro
    fueraDeRaiz      = Select-Primeros $fuera
    huerfanos        = Select-Primeros $huerfanos
    sinCifrar        = Select-Primeros $sinCifrar
    ok               = ($sinArchivo.Count -eq 0 -and $tamanoRaro.Count -eq 0 -and $fuera.Count -eq 0)
}
$res | ConvertTo-Json -Depth 4
if (-not $res.ok) { exit 1 }
