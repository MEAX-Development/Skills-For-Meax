# Install-Vimo.ps1 — copia la librería VIMO dentro del sistema (versión fija, sin depender del hub).
#   .\Install-Vimo.ps1 -Ruta <carpeta de la solución o .csproj>
# Hace:
#   wwwroot/vimo/        la librería (CSS, JS, fuente Inter, Lucide, logotipos, iconos-vimo.json). Se reemplaza entera al actualizar.
#   Blazor además:       paquetes/Vimo.Blazor.*.nupkg + nuget.config + PackageReference + "Vimo": { "Url": "vimo/" } en appsettings.json
# No toca layouts, pantallas, Program.cs ni nada de conexión (SSO, usuario, idioma): eso lo hace la skill a mano o las otras skills.
param([Parameter(Mandatory)] [string] $Ruta)
. (Join-Path $PSScriptRoot 'MeaxStyleComun.ps1')

$p = Resolve-ProyectoWeb $Ruta
if (-not $p.NetOk) { throw "El proyecto es $($p.Tfm); VIMO necesita net8.0 o mayor." }
if ($p.Tipo -notin 'Blazor', 'MVC', 'RazorPages') { throw "Tipo de proyecto no soportado: $($p.Tipo). meax-style cubre Blazor y MVC/Razor Pages." }

# 1) Librería
$dest = Join-Path $p.WwwRoot 'vimo'
$antes = if (Test-Path (Join-Path $dest 'VERSION.txt')) { Get-Content (Join-Path $dest 'VERSION.txt') -TotalCount 1 }
if (Test-Path $dest) { Remove-Item $dest -Recurse -Force }
robocopy (Join-Path $SkillDir 'vimo') $dest /E /XD guia /NFL /NDL /NJH /NJS /NP | Out-Null
if ($LASTEXITCODE -ge 8) { throw "robocopy falló ($LASTEXITCODE)" }
$ahora = Get-Content (Join-Path $dest 'VERSION.txt') -TotalCount 1
"Librería: wwwroot\vimo  " + $(if ($antes) { "$antes -> $ahora" } else { $ahora })

if ($p.Tipo -ne 'Blazor') { "Listo (MVC/Razor Pages: sin paquete; el marcado va con clases vm-*)."; exit 0 }

# 2) Paquete local de Blazor, igual que VIMO: carpeta paquetes/ junto a la solución + nuget.config
$raiz = $p.Dir
$d = Get-Item $p.Dir
while ($d) {
    if (Get-ChildItem $d.FullName -Filter *.sln* -File -ErrorAction SilentlyContinue) { $raiz = $d.FullName; break }
    if (Test-Path (Join-Path $d.FullName '.git')) { break }
    $d = $d.Parent
}
$nupkg = Get-ChildItem (Join-Path $SkillDir 'paquetes') -Filter 'Vimo.Blazor.*.nupkg' | Sort-Object Name | Select-Object -Last 1
$version = $nupkg.BaseName -replace '^Vimo\.Blazor\.', ''
$paq = Join-Path $raiz 'paquetes'
New-Item -ItemType Directory -Force $paq | Out-Null
Copy-Item $nupkg.FullName $paq -Force
"Paquete: $($paq.Substring($raiz.Length + 1))\$($nupkg.Name)"

$nc = Get-ChildItem $raiz -Filter nuget.config -File -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $nc) {
    [IO.File]::WriteAllText((Join-Path $raiz 'nuget.config'), @"
<?xml version="1.0" encoding="utf-8"?>
<configuration>
  <packageSources>
    <add key="nuget.org" value="https://api.nuget.org/v3/index.json" />
    <add key="vimo" value="paquetes" />
  </packageSources>
</configuration>
"@, $Utf8)
    "nuget.config: creado con la fuente local 'vimo'"
} else {
    $x = [xml](Get-Content $nc.FullName -Raw)
    $src = $x.configuration.packageSources
    if (-not $src) { throw "$($nc.FullName) no tiene <packageSources>: agrega a mano <add key=""vimo"" value=""paquetes"" />." }
    if (-not ($src.add | Where-Object { $_.value -eq 'paquetes' })) {
        $n = $x.CreateElement('add'); $n.SetAttribute('key', 'vimo'); $n.SetAttribute('value', 'paquetes'); [void]$src.AppendChild($n)
        $x.Save($nc.FullName); "nuget.config: agregada la fuente local 'vimo'"
    } else { "nuget.config: ya tenía la fuente local" }
    if ($x.configuration.packageSourceMapping) { "  OJO: hay packageSourceMapping; agrega Vimo.Blazor a la fuente 'vimo' o no se restaurará." }
}

$out = & dotnet add $p.Csproj package Vimo.Blazor --version $version --no-restore 2>&1
if ($LASTEXITCODE -ne 0) { throw "dotnet add package falló:`n$out" }
"PackageReference: Vimo.Blazor $version"

# 3) appsettings.json: la librería se sirve del propio sistema, relativa al PathBase.
#    Lang "es" si el sistema no tiene translate-system (si no, los textos de los componentes salen en el idioma de Windows).
#    HubUrl = Hub:BaseUrl si connect-meaxone ya lo dejó (el logotipo regresa al hub); si no, no se inventa.
$as = Join-Path $p.Dir 'appsettings.json'
$conIdiomas = Test-Path (Join-Path $p.Dir 'Localization')
if (Test-Path $as) {
    $t = [IO.File]::ReadAllText($as)
    $hub = if ($t -match '"Hub"\s*:\s*\{[^}]*"BaseUrl"\s*:\s*"([^"]+)"') { $Matches[1].TrimEnd('/') + '/' }
    if ($t -notmatch '"Vimo"\s*:') {
        $sec = '"Url": "vimo/"' + $(if (-not $conIdiomas) { ', "Lang": "es"' }) + $(if ($hub) { ", ""HubUrl"": ""$hub""" })
        $i = $t.IndexOf('{')
        $t = $t.Substring(0, $i + 1) + "`r`n  ""Vimo"": { $sec }," + $t.Substring($i + 1)
        [IO.File]::WriteAllText($as, $t, $Utf8); "appsettings.json: ""Vimo"": { $sec }"
    } else { 'appsettings.json: ya hay sección "Vimo"; revisa que tenga "Url": "vimo/"' + $(if (-not $conIdiomas) { ', "Lang": "es"' }) + $(if ($hub) { " y ""HubUrl"": ""$hub""" }) + '.' }
    if (-not $hub -and $t -notmatch '"HubUrl"') { '  Sin Hub:BaseUrl: el logotipo de VIMO no lleva a ningún lado hasta que se conecte con connect-meaxone.' }
} else { 'Sin appsettings.json: crea "Vimo": { "Url": "vimo/", "Lang": "es" }.' }
"Listo. Siguiente: Program.cs, App.razor y el marco (SKILL.md, paso 3)."
exit 0
