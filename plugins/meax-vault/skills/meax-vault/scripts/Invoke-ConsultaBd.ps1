<#
.SYNOPSIS
    MEAX Vault · corre una consulta de SÓLO LECTURA contra la base del sistema sin que la cadena de conexión toque la salida.
.DESCRIPTION
    Lee ConnectionStrings:<Cadena> del appsettings indicado y ejecuta la consulta dentro de una transacción que siempre
    se deshace, así que aunque la consulta escriba no queda nada.

    Existe porque leer el appsettings a mano filtra secretos: los appsettings de .NET traen comentarios, PowerShell 5.1
    no los acepta, y el error de ConvertFrom-Json imprime el archivo COMPLETO, contraseñas incluidas. Aquí el archivo
    se limpia de comentarios y comas finales antes de convertirlo, cualquier error sale con un mensaje propio, y el
    texto de las excepciones se revisa para quitar la cadena y la contraseña antes de mostrarlo.

    Nunca imprimas el appsettings (Get-Content, cat, type) ni su cadena de conexión: usa este script.
.EXAMPLE
    .\Invoke-ConsultaBd.ps1 -Appsettings C:\repo\App\appsettings.Development.json -Cadena DefaultConnection `
        -Consulta "SELECT storage_path AS Ruta, size_bytes AS Tamano FROM dbo.attachments" -Salida C:\temp\refs.csv
.OUTPUTS
    JSON: { filas, columnas, salida } con -Salida (CSV UTF-8), o { filas, columnas, datos } sin ella.
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory)] [string]$Appsettings,
    [Parameter(Mandatory)] [string]$Consulta,
    [string]$Cadena,
    [string]$Salida,
    [int]$TiempoSegundos = 120
)
$ErrorActionPreference = 'Stop'

function Remove-ComentariosJson([string]$Texto) {
    # Quita // y /* */ fuera de las cadenas, y las comas que quedan antes de } o ]. Respeta "http://..." dentro de cadenas.
    $sb = New-Object System.Text.StringBuilder $Texto.Length
    $i = 0; $n = $Texto.Length; $enCadena = $false
    while ($i -lt $n) {
        $c = $Texto[$i]
        if ($enCadena) {
            [void]$sb.Append($c)
            if ($c -eq '\' -and $i + 1 -lt $n) { [void]$sb.Append($Texto[$i + 1]); $i += 2; continue }
            if ($c -eq '"') { $enCadena = $false }
            $i++; continue
        }
        if ($c -eq '"') { $enCadena = $true; [void]$sb.Append($c); $i++; continue }
        if ($c -eq '/' -and $i + 1 -lt $n -and $Texto[$i + 1] -eq '/') {
            while ($i -lt $n -and $Texto[$i] -ne "`n") { $i++ }
            continue
        }
        if ($c -eq '/' -and $i + 1 -lt $n -and $Texto[$i + 1] -eq '*') {
            $fin = $Texto.IndexOf('*/', $i + 2)
            $i = if ($fin -lt 0) { $n } else { $fin + 2 }
            continue
        }
        if ($c -eq ',') {
            $j = $i + 1
            while ($j -lt $n -and [char]::IsWhiteSpace($Texto[$j])) { $j++ }
            # Una coma seguida de un comentario y luego } también es final: se resuelve en una segunda pasada.
            if ($j -lt $n -and ($Texto[$j] -eq '}' -or $Texto[$j] -eq ']')) { $i++; continue }
        }
        [void]$sb.Append($c); $i++
    }
    return $sb.ToString()
}

function Get-CadenaConexion([string]$Ruta, [string]$Nombre) {
    if (-not (Test-Path -LiteralPath $Ruta -PathType Leaf)) { throw "No existe $Ruta." }
    $texto = [IO.File]::ReadAllText((Resolve-Path -LiteralPath $Ruta).ProviderPath, [Text.Encoding]::UTF8)
    $limpio = Remove-ComentariosJson (Remove-ComentariosJson $texto)
    try { $json = $limpio | ConvertFrom-Json -ErrorAction Stop }
    catch { throw "No se pudo leer $Ruta como JSON (no se muestra su contenido porque puede traer secretos)." }
    $cadenas = $json.ConnectionStrings
    if (-not $cadenas) { throw "$Ruta no trae la sección ConnectionStrings." }
    $nombres = @($cadenas.PSObject.Properties | ForEach-Object Name)
    if (-not $Nombre) {
        if ($nombres.Count -ne 1) { throw "$Ruta trae varias cadenas de conexión: $($nombres -join ', '). Indica una con -Cadena." }
        $Nombre = $nombres[0]
    }
    $valor = $cadenas.$Nombre
    if (-not $valor) { throw "No existe ConnectionStrings:$Nombre en $Ruta. Hay: $($nombres -join ', ')." }
    return @{ Nombre = $Nombre; Valor = [string]$valor }
}

function Hide-Secretos([string]$Texto, [string]$CadenaConexion) {
    if (-not $Texto) { return $Texto }
    $t = $Texto
    if ($CadenaConexion) {
        $t = $t.Replace($CadenaConexion, '[cadena de conexión]')
        foreach ($parte in $CadenaConexion -split ';') {
            if ($parte -match '^\s*(password|pwd)\s*=\s*(.+)$' -and $Matches[2].Trim()) { $t = $t.Replace($Matches[2].Trim(), '***') }
        }
    }
    return ($t -replace '(?i)(password|pwd)\s*=\s*[^;"]+', '$1=***')
}

$conexion = $null; $cn = $null
try {
    $conexion = Get-CadenaConexion $Appsettings $Cadena
    $cn = New-Object System.Data.SqlClient.SqlConnection $conexion.Valor
    $cn.Open()
    $tx = $cn.BeginTransaction()
    try {
        $cmd = $cn.CreateCommand()
        $cmd.Transaction = $tx
        $cmd.CommandText = $Consulta
        $cmd.CommandTimeout = $TiempoSegundos
        $tabla = New-Object System.Data.DataTable
        $lector = $cmd.ExecuteReader()
        try { $tabla.Load($lector) } finally { $lector.Dispose() }
    }
    finally {
        # Siempre se deshace: el script es de sólo lectura aunque la consulta no lo sea.
        try { $tx.Rollback() } catch { }
    }

    $columnas = @($tabla.Columns | ForEach-Object ColumnName)
    $filas = @($tabla.Rows | ForEach-Object {
        $r = $_; $o = [ordered]@{}
        foreach ($c in $columnas) { $o[$c] = if ($r[$c] -is [DBNull]) { $null } else { $r[$c] } }
        [pscustomobject]$o
    })
    $res = [ordered]@{ cadena = $conexion.Nombre; filas = $filas.Count; columnas = $columnas }
    if ($Salida) {
        $filas | Export-Csv -LiteralPath $Salida -NoTypeInformation -Encoding UTF8
        $res.salida = $Salida
    } else {
        $res.datos = $filas
    }
    $res | ConvertTo-Json -Depth 4
}
catch {
    $valor = if ($conexion) { $conexion.Valor } else { $null }
    [ordered]@{ ok = $false; error = (Hide-Secretos $_.Exception.Message $valor) } | ConvertTo-Json
    exit 1
}
finally {
    if ($cn) { $cn.Dispose() }
}
