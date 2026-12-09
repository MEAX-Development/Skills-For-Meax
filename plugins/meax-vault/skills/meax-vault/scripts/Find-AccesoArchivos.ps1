<#
.SYNOPSIS
    MEAX Vault · encuentra en un proyecto .NET los puntos donde se leen o escriben archivos.
.DESCRIPTION
    Busca en .cs, .cshtml y .razor las llamadas típicas de E/S de archivos y las rutas/carpetas configuradas.
    Es un punto de partida: la skill revisa cada coincidencia y decide si es almacenamiento del sistema
    (se cambia a IBovedaArchivos) o no (logs, plantillas, wwwroot, temporales: no se tocan).
.OUTPUTS
    JSON: { proyecto, csproj [{ruta, targetFramework, sdk}], coincidencias [{archivo, linea, tipo, texto}], configuracion [...] }
#>
[CmdletBinding()]
param([Parameter(Mandatory)] [string]$Proyecto)
$ErrorActionPreference = 'Stop'

$patrones = [ordered]@{
    escribir   = '\bFile\.(WriteAll(Bytes|Text|Lines)(Async)?|AppendAll(Text|Lines)(Async)?|Create|OpenWrite|Copy|Move|Replace)\s*\('
    leer       = '\bFile\.(ReadAll(Bytes|Text|Lines)(Async)?|ReadLines|OpenRead|OpenText|Open)\s*\('
    existe     = '\bFile\.Exists\s*\('
    borrar     = '\bFile\.Delete\s*\('
    stream     = '\bnew\s+FileStream\s*\(|\bnew\s+Stream(Reader|Writer)\s*\(\s*[^)]*(path|ruta|Path\.Combine)'
    formFile   = '\.CopyTo(Async)?\s*\(|\bIFormFile\b|\bIBrowserFile\b|OpenReadStream\s*\('
    descarga   = '\bPhysicalFile\s*\(|\bFile\s*\(\s*(System\.IO\.)?File\.|\bPhysicalFileResult\b|\bFileStreamResult\b'
    carpetas   = '\bDirectory\.(GetFiles|EnumerateFiles|GetDirectories|EnumerateDirectories|CreateDirectory|Delete|Exists|Move)\s*\(|\bnew\s+(DirectoryInfo|FileInfo)\s*\('
    rutas      = '\bPath\.Combine\s*\(|\\\\\\\\[0-9a-zA-Z.\-]+\\\\|Server\.MapPath|WebRootPath|ContentRootPath'
}

$res = [ordered]@{ proyecto = $Proyecto; csproj = @(); coincidencias = @(); configuracion = @() }
$excluir = '\\(bin|obj|node_modules|\.git|\.vs|wwwroot\\lib)\\'

foreach ($c in Get-ChildItem -LiteralPath $Proyecto -Recurse -Filter *.csproj | Where-Object { $_.FullName -notmatch $excluir }) {
    [xml]$x = Get-Content -LiteralPath $c.FullName -Raw
    $tf = @($x.Project.PropertyGroup | ForEach-Object { $_.TargetFramework, $_.TargetFrameworks } | Where-Object { $_ }) -join ';'
    $res.csproj += [ordered]@{ ruta = $c.FullName; targetFramework = $tf; sdk = $x.Project.Sdk }
}

$archivos = Get-ChildItem -LiteralPath $Proyecto -Recurse -File |
    Where-Object { $_.Extension -in '.cs', '.cshtml', '.razor' -and $_.FullName -notmatch $excluir -and $_.FullName -notmatch '\\MeaxVault\\' }
foreach ($a in $archivos) {
    $n = 0
    foreach ($l in [IO.File]::ReadAllLines($a.FullName)) {
        $n++
        $t = $l.Trim()
        if ($t.StartsWith('//')) { continue }
        foreach ($k in $patrones.Keys) {
            if ($l -match $patrones[$k]) {
                $res.coincidencias += [ordered]@{ archivo = $a.FullName.Substring($Proyecto.TrimEnd('\').Length + 1); linea = $n; tipo = $k; texto = $(if ($t.Length -gt 200) { $t.Substring(0, 200) } else { $t }) }
                break
            }
        }
    }
}

foreach ($j in Get-ChildItem -LiteralPath $Proyecto -Recurse -File | Where-Object { ($_.Name -like 'appsettings*.json' -or $_.Name -ieq 'web.config') -and $_.FullName -notmatch $excluir }) {
    $n = 0
    foreach ($l in [IO.File]::ReadAllLines($j.FullName)) {
        $n++
        if ($l -match '(?i)(password|pwd|secret|token|apikey|api_key|connectionstring|clave)') { continue }   # nunca mostrar secretos
        if ($l -match '(?i)"[^"]*(ruta|path|carpeta|folder|dir|upload|archivo|file|storage|nas)[^"]*"\s*:\s*"[^"]+"' -or $l -match '\\\\\\\\[0-9a-zA-Z.\-]+') {
            $res.configuracion += [ordered]@{ archivo = $j.FullName.Substring($Proyecto.TrimEnd('\').Length + 1); linea = $n; texto = $l.Trim() }
        }
    }
}

$res | ConvertTo-Json -Depth 5
