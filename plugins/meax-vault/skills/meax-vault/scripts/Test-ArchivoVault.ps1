<#
.SYNOPSIS
    MEAX Vault · revisa un proyecto o un archivo .fgs con la clave de MEAX_VAULT_KEY (sin mostrarla).
.DESCRIPTION
    -Ruta <carpeta del proyecto>   : comprueba marcador + clave y verifica TODOS los .fgs (etiqueta HMAC e id).
                                      Lista también los archivos sin cifrar (pendientes de migrar).
    -Ruta <archivo.fgs>             : verifica ese archivo. Con -Salida lo descifra a esa ruta (para pruebas).
    -Cifrar <archivo> -Ruta <destino.fgs> : cifra un archivo con la clave del proyecto (para pruebas de compatibilidad).
.OUTPUTS
    JSON con el resultado. Código de salida 1 si algo falla.
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory)] [string]$Ruta,
    [string]$Salida,
    [string]$Cifrar
)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'MeaxVaultComun.ps1')
$cfg = Get-ConfigVault

$raiz = Find-RaizProyectoVault $(if ($Cifrar) { Split-Path -Parent $Ruta } else { $Ruta })
if (-not $raiz) { throw "No se encontró $($script:MV_MARCADOR) en $Ruta ni en sus carpetas padre." }
$k = Get-ClaveDeCarpetaVault $raiz $cfg.variable
$res = [ordered]@{ proyecto = "$($k.Area)/$($k.Proyecto)"; carpeta = $raiz; idClaveBase = $k.IdBase; idClaveProyecto = $k.Id; ok = $true }
try {
    if ($Cifrar) {
        Protect-ArchivoVault $Cifrar $Ruta $k.Clave
        $res.cifrado = $Ruta
    }
    elseif (Test-Path -LiteralPath $Ruta -PathType Leaf) {
        $info = Get-InfoArchivoVault $Ruta
        $res.version = $info.Version; $res.idArchivo = $info.IdClave
        if (-not $info.Valido) { throw $info.Error }
        if ($Salida) { Unprotect-ArchivoVault $Ruta $Salida $k.Clave; $res.descifrado = $Salida }
        else { Unprotect-ArchivoVault $Ruta $null $k.Clave -SoloVerificar }
        $res.verificado = $true
    }
    else {
        $buenos = 0; $malos = @(); $pendientes = @()
        foreach ($f in Get-ChildItem -LiteralPath $Ruta -File -Recurse -Force) {
            if ($f.Name -ieq $script:MV_MARCADOR -or $f.Name -match '\.tmp-[0-9a-f]{8}$') { continue }
            if ($f.Name.EndsWith($script:MV_EXT, [StringComparison]::OrdinalIgnoreCase)) {
                try { Unprotect-ArchivoVault $f.FullName $null $k.Clave -SoloVerificar; $buenos++ }
                catch { $malos += [ordered]@{ archivo = $f.FullName.Substring($raiz.Length + 1); error = $_.Exception.Message } }
            } else {
                $pendientes += $f.FullName.Substring($raiz.Length + 1)
            }
        }
        $res.cifradosOk = $buenos; $res.conError = $malos; $res.sinCifrar = $pendientes
        if ($malos.Count) { $res.ok = $false }
    }
} catch {
    $res.ok = $false; $res.error = $_.Exception.Message
} finally {
    [Array]::Clear($k.Clave, 0, $k.Clave.Length)
}
$res | ConvertTo-Json -Depth 5
if (-not $res.ok) { exit 1 }
