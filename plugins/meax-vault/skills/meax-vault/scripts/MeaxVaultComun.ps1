<#
    MEAX Vault · funciones comunes de los scripts de la skill (/meax-vault).
    Se carga con:  . (Join-Path $PSScriptRoot 'MeaxVaultComun.ps1')
    Compatible byte por byte con la librería C# (templates\MeaxVault) y con la ventana "MEAX Vault · Recuperación".

    Reglas:
      - Nunca se imprime, registra ni devuelve como texto una clave: solo ids públicos (16 hex).
      - La clave base sale de la variable de entorno MEAX_VAULT_KEY (proceso, luego usuario, luego máquina).
      - Clave del proyecto = HKDF-SHA256(base, salt "meax-vault-v1", info "meax-vault proyecto v1:" + "<area>/<proyecto>" en minúsculas).
#>

$script:MV_VARIABLE  = 'MEAX_VAULT_KEY'
$script:MV_MARCADOR  = '.meax-vault.json'
$script:MV_EXT       = '.fgs'
$script:MV_SALT      = 'meax-vault-v1'
$script:MV_INFO      = 'meax-vault proyecto v1:'
$script:MV_PATRON    = '^[0-9]{2}_[A-Za-z0-9][A-Za-z0-9_-]*$'
$script:MV_MAGIA     = [Text.Encoding]::ASCII.GetBytes('CIFR')
$script:MV_ENCAB_V1  = 53
$script:MV_ENCAB_V2  = 61
$script:MV_TAG       = 32
$script:MV_BLOQUE    = 1MB

function Get-ConfigVault {
    $ruta = Join-Path (Split-Path $PSScriptRoot -Parent) 'config\meax-vault.json'
    return (Get-Content -LiteralPath $ruta -Raw -Encoding UTF8 | ConvertFrom-Json)
}

# ------------------------------------------------------------------ primitivas

function Get-HmacVault([byte[]]$Clave, [byte[]]$Datos) {
    $h = New-Object System.Security.Cryptography.HMACSHA256 (,$Clave)
    try { return ,$h.ComputeHash($Datos) } finally { $h.Dispose() }
}

function Get-IdClaveVault([byte[]]$Clave) {
    $mac = Get-HmacVault $Clave ([Text.Encoding]::UTF8.GetBytes('verificador-clave-v1'))
    return ([BitConverter]::ToString($mac, 0, 8) -replace '-', '').ToLower()
}

function Test-IgualesVault([byte[]]$A, [byte[]]$B) {
    if ($A.Length -ne $B.Length) { return $false }
    $d = 0
    for ($i = 0; $i -lt $A.Length; $i++) { $d = $d -bor ($A[$i] -bxor $B[$i]) }
    return $d -eq 0
}

function Get-AleatoriosVault([int]$Largo) {
    $b = New-Object byte[] $Largo
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($b) } finally { $rng.Dispose() }
    return ,$b
}

function Get-HkdfVault([byte[]]$Clave, [string]$Info) {
    $prk = Get-HmacVault ([Text.Encoding]::ASCII.GetBytes($script:MV_SALT)) $Clave
    try { return ,(Get-HmacVault $prk ([byte[]]([Text.Encoding]::UTF8.GetBytes($Info) + [byte[]]@(1)))) }
    finally { [Array]::Clear($prk, 0, $prk.Length) }
}

function Get-ClaveProyectoVault([byte[]]$ClaveBase, [string]$Area, [string]$Proyecto) {
    return ,(Get-HkdfVault $ClaveBase ($script:MV_INFO + ("{0}/{1}" -f $Area, $Proyecto).ToLowerInvariant()))
}

function ConvertFrom-HexVault([string]$Hex) {
    $b = New-Object byte[] ($Hex.Length / 2)
    for ($i = 0; $i -lt $b.Length; $i++) { $b[$i] = [Convert]::ToByte($Hex.Substring($i * 2, 2), 16) }
    return ,$b
}

# ------------------------------------------------------------------ variable de entorno

function Get-AmbitoClaveVault([string]$Variable = $script:MV_VARIABLE) {
    # Dónde está definida la variable (sin leer su valor para mostrarlo): Process/User/Machine o $null
    foreach ($a in 'Process', 'User', 'Machine') {
        if ([Environment]::GetEnvironmentVariable($Variable, $a)) { return $a }
    }
    return $null
}

function Read-ClaveEntornoVault([string]$Variable = $script:MV_VARIABLE) {
    # Devuelve los 32 bytes de la clave. Los errores nunca incluyen el valor.
    $hex = $null
    foreach ($a in 'Process', 'User', 'Machine') {
        $hex = [Environment]::GetEnvironmentVariable($Variable, $a)
        if ($hex) { break }
    }
    if (-not $hex) { throw "No existe la variable de entorno $Variable. En desarrollo corre Initialize-ClaveDesarrollo.ps1." }
    $hex = $hex.Trim()
    if ($hex -notmatch '^[0-9a-fA-F]{64}$') { throw "La variable $Variable no contiene una clave válida (se esperan 64 caracteres hexadecimales)." }
    return ,(ConvertFrom-HexVault $hex)
}

# ------------------------------------------------------------------ carpetas y marcador

function Get-PartesVault([string]$Carpeta) {
    $partes = @($Carpeta.TrimEnd('\', '/') -split '[\\/]' | Where-Object { $_ })
    if ($partes.Count -lt 2) { throw "La ruta debe terminar en <area>\<proyecto>: $Carpeta" }
    $area = $partes[-2]; $proyecto = $partes[-1]
    if ($area -notmatch $script:MV_PATRON)     { throw "El área '$area' no sigue el esquema NN_nombre (ej. 01_rh)." }
    if ($proyecto -notmatch $script:MV_PATRON) { throw "El proyecto '$proyecto' no sigue el esquema NN_Nombre (ej. 00_Example)." }
    return @{ Area = $area; Proyecto = $proyecto }
}

function Read-MarcadorVault([string]$Carpeta) {
    $ruta = Join-Path $Carpeta $script:MV_MARCADOR
    if (-not (Test-Path -LiteralPath $ruta)) { return $null }
    return (Get-Content -LiteralPath $ruta -Raw -Encoding UTF8 | ConvertFrom-Json)
}

function Write-MarcadorVault {
    # Crea .meax-vault.json (UTF-8 sin BOM). Solo datos públicos. idClave es opcional (lo completa la ventana de recuperación).
    param(
        [Parameter(Mandatory)] [string]$Carpeta,
        [Parameter(Mandatory)] [string]$IdClaveProduccion,
        [string]$IdClave,
        [string]$CreadoPor = "skill /meax-vault ($env:USERNAME)"
    )
    $p = Get-PartesVault $Carpeta
    $m = [ordered]@{
        esquema           = 1
        area              = $p.Area
        proyecto          = $p.Proyecto
        variable          = $script:MV_VARIABLE
        formato           = 2
        extension         = $script:MV_EXT
    }
    if ($IdClave) { $m.idClave = $IdClave }
    $m.idClaveProduccion = $IdClaveProduccion
    $m.clavesAnteriores  = @()
    $m.creado            = (Get-Date).ToString('yyyy-MM-ddTHH:mm:ss')
    $m.creadoPor         = $CreadoPor
    $ruta = Join-Path $Carpeta $script:MV_MARCADOR
    [IO.File]::WriteAllText($ruta, (ConvertTo-Json -InputObject $m -Depth 5), (New-Object Text.UTF8Encoding($false)))
    return $ruta
}

function Find-RaizProyectoVault([string]$Ruta) {
    # Sube desde un archivo o carpeta hasta encontrar .meax-vault.json. Devuelve la carpeta o $null.
    # [IO.Path] en vez de Split-Path: en PowerShell 5.1 Split-Path no admite -LiteralPath con -Parent
    $d = if (Test-Path -LiteralPath $Ruta -PathType Container) { $Ruta } else { [IO.Path]::GetDirectoryName($Ruta) }
    while ($d) {
        if (Test-Path -LiteralPath (Join-Path $d $script:MV_MARCADOR)) { return $d }
        $padre = [IO.Path]::GetDirectoryName($d)
        if (-not $padre -or $padre -eq $d) { break }
        $d = $padre
    }
    return $null
}

function Get-ClaveDeCarpetaVault([string]$Carpeta, [string]$Variable = $script:MV_VARIABLE) {
    # Clave del proyecto de la carpeta, comprobando el marcador contra la variable. Devuelve @{ Clave; Id; IdBase; Area; Proyecto }
    $m = Read-MarcadorVault $Carpeta
    if (-not $m) { throw "No hay $($script:MV_MARCADOR) en $Carpeta." }
    $base = Read-ClaveEntornoVault $Variable
    try {
        $idBase = Get-IdClaveVault $base
        $esperado = if ($m.PSObject.Properties['idClaveProduccion']) { $m.idClaveProduccion } else { $null }
        if ($esperado -and $esperado -ne $idBase) {
            throw "La clave de $Variable (id $idBase) no es la que espera $($m.area)/$($m.proyecto) (id $esperado)."
        }
        $clave = Get-ClaveProyectoVault $base $m.area $m.proyecto
    } finally { [Array]::Clear($base, 0, $base.Length) }
    $id = Get-IdClaveVault $clave
    $idMarcador = if ($m.PSObject.Properties['idClave']) { $m.idClave } else { $null }
    if ($idMarcador -and $idMarcador -ne $id) { throw "La clave del proyecto (id $id) no coincide con el marcador (id $idMarcador)." }
    return @{ Clave = $clave; Id = $id; IdBase = $idBase; Area = $m.area; Proyecto = $m.proyecto }
}

# ------------------------------------------------------------------ formato .fgs

function Read-ExactoVault([IO.Stream]$S, [byte[]]$Buffer, [int]$Cantidad) {
    $leido = 0
    while ($leido -lt $Cantidad) {
        $n = $S.Read($Buffer, $leido, $Cantidad - $leido)
        if ($n -le 0) { throw 'El archivo terminó antes de lo esperado.' }
        $leido += $n
    }
}

function Get-ClavesArchivoVault([byte[]]$Clave, [byte[]]$Salt) {
    $prk = Get-HmacVault $Salt $Clave
    $enc = Get-HmacVault $prk ([byte[]]([Text.Encoding]::ASCII.GetBytes('cifrado-archivo-v1 enc') + [byte[]]@(1)))
    $mac = Get-HmacVault $prk ([byte[]]([Text.Encoding]::ASCII.GetBytes('cifrado-archivo-v1 mac') + [byte[]]@(1)))
    [Array]::Clear($prk, 0, $prk.Length)
    return @{ Enc = $enc; Mac = $mac }
}

function New-AesVault([byte[]]$Clave, [byte[]]$IV) {
    $aes = [System.Security.Cryptography.Aes]::Create()
    $aes.Mode = 'CBC'; $aes.Padding = 'PKCS7'; $aes.Key = $Clave; $aes.IV = $IV
    return $aes
}

function Read-EncabezadoVault([IO.Stream]$S) {
    $S.Position = 0
    if ($S.Length -lt 5) { throw 'No es un archivo cifrado válido (tamaño incorrecto).' }
    $ini = New-Object byte[] 5
    Read-ExactoVault $S $ini 5
    if (-not (Test-IgualesVault ([byte[]]$ini[0..3]) $script:MV_MAGIA)) { throw 'No es un archivo cifrado por MEAX Vault.' }
    $version = [int]$ini[4]
    $largo = switch ($version) { 1 { $script:MV_ENCAB_V1 } 2 { $script:MV_ENCAB_V2 } default { throw "Versión de formato no soportada: $version" } }
    $largoCifrado = $S.Length - $largo - $script:MV_TAG
    if ($largoCifrado -lt 16 -or ($largoCifrado % 16) -ne 0) { throw 'No es un archivo cifrado válido (tamaño incorrecto).' }
    $encab = New-Object byte[] $largo
    $S.Position = 0
    Read-ExactoVault $S $encab $largo
    $p = 5; $id = $null
    if ($version -ge 2) { $id = ([BitConverter]::ToString($encab, 5, 8) -replace '-', '').ToLower(); $p = 13 }
    return @{
        Version = $version; IdClave = $id; Encabezado = $encab; LargoCifrado = $largoCifrado
        Salt = [byte[]]$encab[$p..($p + 31)]; IV = [byte[]]$encab[($p + 32)..($largo - 1)]
    }
}

function Get-InfoArchivoVault([string]$Ruta) {
    # Solo el encabezado (no necesita clave): @{ Valido; Version; IdClave; Error }
    $fs = $null
    try {
        $fs = New-Object IO.FileStream($Ruta, 'Open', 'Read', 'Read')
        $e = Read-EncabezadoVault $fs
        return @{ Valido = $true; Version = $e.Version; IdClave = $e.IdClave; Error = $null }
    } catch {
        return @{ Valido = $false; Version = $null; IdClave = $null; Error = $_.Exception.Message }
    } finally { if ($fs) { $fs.Dispose() } }
}

function Protect-ArchivoVault([string]$Origen, [string]$Salida, [byte[]]$Clave) {
    # Escribe .fgs v2 (a un temporal y luego lo mueve).
    $salt = Get-AleatoriosVault 32
    $iv = Get-AleatoriosVault 16
    $claves = Get-ClavesArchivoVault $Clave $salt
    $encab = [byte[]]($script:MV_MAGIA + [byte]2 + (ConvertFrom-HexVault (Get-IdClaveVault $Clave)) + $salt + $iv)
    $tmp = "$Salida.tmp-$([guid]::NewGuid().ToString('N').Substring(0, 8))"
    $aes = New-AesVault $claves.Enc $iv
    $hmac = New-Object System.Security.Cryptography.HMACSHA256 (,$claves.Mac)
    $fsIn = $fsOut = $csMac = $csEnc = $null
    try {
        $fsIn = New-Object IO.FileStream($Origen, 'Open', 'Read', 'Read')
        $fsOut = New-Object IO.FileStream($tmp, 'CreateNew', 'Write', 'None')
        $fsOut.Write($encab, 0, $encab.Length)
        [void]$hmac.TransformBlock($encab, 0, $encab.Length, $null, 0)
        $csMac = New-Object System.Security.Cryptography.CryptoStream($fsOut, $hmac, 'Write', $true)
        $csEnc = New-Object System.Security.Cryptography.CryptoStream($csMac, $aes.CreateEncryptor(), 'Write', $true)
        $fsIn.CopyTo($csEnc, $script:MV_BLOQUE)
        $csEnc.FlushFinalBlock()
        if (-not $csMac.HasFlushedFinalBlock) { $csMac.FlushFinalBlock() }
        $tag = $hmac.Hash
        $fsOut.Write($tag, 0, $tag.Length)
        $fsOut.Flush($true)
    } catch {
        if ($fsOut) { $fsOut.Dispose(); $fsOut = $null }
        Remove-Item -LiteralPath $tmp -Force -ErrorAction SilentlyContinue
        throw
    } finally {
        foreach ($d in @($csEnc, $csMac, $fsOut, $fsIn, $hmac, $aes)) { if ($d) { $d.Dispose() } }
        [Array]::Clear($claves.Enc, 0, 32); [Array]::Clear($claves.Mac, 0, 32)
    }
    Move-Item -LiteralPath $tmp -Destination $Salida -Force
}

function Unprotect-ArchivoVault([string]$Origen, [string]$Salida, [byte[]]$Clave, [switch]$SoloVerificar) {
    # Verifica la etiqueta HMAC ANTES de escribir nada. Lee v1 y v2.
    $fsIn = $fsOut = $csDec = $hmac = $aes = $claves = $null
    $tmp = if ($SoloVerificar) { $null } else { "$Salida.tmp-$([guid]::NewGuid().ToString('N').Substring(0, 8))" }
    try {
        $fsIn = New-Object IO.FileStream($Origen, 'Open', 'Read', 'Read')
        $e = Read-EncabezadoVault $fsIn
        if ($e.IdClave) {
            $usada = Get-IdClaveVault $Clave
            if ($e.IdClave -ne $usada) { throw "El archivo es de otra clave (id $($e.IdClave)); la clave usada es $usada." }
        }
        $claves = Get-ClavesArchivoVault $Clave $e.Salt
        $hmac = New-Object System.Security.Cryptography.HMACSHA256 (,$claves.Mac)
        [void]$hmac.TransformBlock($e.Encabezado, 0, $e.Encabezado.Length, $null, 0)
        $buf = New-Object byte[] $script:MV_BLOQUE
        $resta = $e.LargoCifrado
        while ($resta -gt 0) {
            $n = [int][Math]::Min([long]$buf.Length, $resta)
            Read-ExactoVault $fsIn $buf $n
            [void]$hmac.TransformBlock($buf, 0, $n, $null, 0)
            $resta -= $n
        }
        [void]$hmac.TransformFinalBlock((New-Object byte[] 0), 0, 0)
        $tag = New-Object byte[] $script:MV_TAG
        Read-ExactoVault $fsIn $tag $script:MV_TAG
        if (-not (Test-IgualesVault $hmac.Hash $tag)) { throw 'Etiqueta inválida: la clave no corresponde o el archivo fue modificado.' }
        if ($SoloVerificar) { return }

        $fsIn.Position = $e.Encabezado.Length
        $aes = New-AesVault $claves.Enc $e.IV
        $fsOut = New-Object IO.FileStream($tmp, 'CreateNew', 'Write', 'None')
        $csDec = New-Object System.Security.Cryptography.CryptoStream($fsOut, $aes.CreateDecryptor(), 'Write', $true)
        $resta = $e.LargoCifrado
        while ($resta -gt 0) {
            $n = [int][Math]::Min([long]$buf.Length, $resta)
            Read-ExactoVault $fsIn $buf $n
            $csDec.Write($buf, 0, $n)
            $resta -= $n
        }
        $csDec.FlushFinalBlock()
        $fsOut.Flush($true)
    } catch {
        if ($csDec) { try { $csDec.Dispose() } catch {}; $csDec = $null }
        if ($fsOut) { $fsOut.Dispose(); $fsOut = $null }
        if ($tmp) { Remove-Item -LiteralPath $tmp -Force -ErrorAction SilentlyContinue }
        throw
    } finally {
        foreach ($d in @($csDec, $fsOut, $fsIn, $hmac, $aes)) { if ($d) { $d.Dispose() } }
        if ($claves) { [Array]::Clear($claves.Enc, 0, 32); [Array]::Clear($claves.Mac, 0, 32) }
    }
    Move-Item -LiteralPath $tmp -Destination $Salida -Force
}
