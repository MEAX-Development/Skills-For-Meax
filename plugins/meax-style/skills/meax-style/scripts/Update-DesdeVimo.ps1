# Update-DesdeVimo.ps1 — SOLO PARA EL MANTENEDOR de Skills-For-Meax.
# Trae a la skill la librería VIMO tal como está en el repo de VIMO y regenera las tablas
# que la skill usa para migrar. Correrlo cada vez que cambie wwwroot/vimo/ o el paquete.
#
#   .\Update-DesdeVimo.ps1 -Vimo C:\...\repos\Vimo
#
# Deja:
#   vimo/                       la librería (sin vimo-legacy.*, la skill migra de verdad; sin *.map, sólo sirven para depurar)
#   vimo/iconos-vimo.json       los íconos del recorte de Lucide, para VmIcons.Register
#   paquetes/Vimo.Blazor.*.nupkg
#   reference/blazor-api.md     parámetros de cada componente Vm* (necesita el .NET SDK)
#   reference/mo-a-vm.json      clases, atributos y objetos de MEAX ON v2 → VIMO
#   reference/departamentos.json  clave, nombre es/en/ja, color (token) e ícono de cada departamento
param(
    [Parameter(Mandatory)] [string] $Vimo
)
$ErrorActionPreference = 'Stop'
$skill = Split-Path $PSScriptRoot -Parent
$web   = Join-Path $Vimo 'Vimo'
$lib   = Join-Path $web 'wwwroot\vimo'
if (-not (Test-Path (Join-Path $lib 'vimo-template.css'))) { throw "No encuentro $lib\vimo-template.css" }
$utf8 = New-Object System.Text.UTF8Encoding($false)
function Write-Json($path, $obj) { [IO.File]::WriteAllText($path, ($obj | ConvertTo-Json -Depth 6), $utf8) }

# 1) Librería
$dest = Join-Path $skill 'vimo'
if (Test-Path $dest) { Remove-Item $dest -Recurse -Force }
robocopy $lib $dest /E /XF vimo-legacy.css vimo-legacy.js *.map /NFL /NDL /NJH /NJS /NP | Out-Null
if ($LASTEXITCODE -ge 8) { throw "robocopy falló ($LASTEXITCODE)" }
$ver = if ((Get-Content (Join-Path $lib 'vimo-template.css') -TotalCount 3 -Encoding UTF8) -join ' ' -match 'VIMO v([\d.]+)') { $Matches[1] } else { '?' }
$commit = (git -C $Vimo log -1 --format='%h %cs' -- Vimo/wwwroot/vimo) 2>$null
[IO.File]::WriteAllText((Join-Path $dest 'VERSION.txt'), "VIMO $ver`r`nfuente: repo Vimo $commit`r`n", $utf8)

# 1b) Íconos: VIMO trae un recorte de Lucide (iconos-vimo.txt). Se sacan sus SVG a
#     vimo/iconos-vimo.json para registrarlos en Blazor (VmIcons.Register): el paquete 1.0.0
#     trae menos y un ícono que no conoce no se dibuja.
$luc = Get-Content (Join-Path $lib 'lib\lucide\1.56.0\lucide.min.js') -Raw -Encoding UTF8
$exports = @{}
foreach ($m in [regex]::Matches($luc, 'exports\.(\w+)\s*=\s*(\w+);')) { $exports[$m.Groups[1].Value] = $m.Groups[2].Value }
$lucIconos = [ordered]@{}
foreach ($nombre in Get-Content (Join-Path $lib 'lib\lucide\iconos-vimo.txt') -Encoding UTF8 | Where-Object { $_.Trim() }) {
    $pascal = -join ($nombre.Trim() -split '-' | ForEach-Object { $_.Substring(0,1).ToUpper() + $_.Substring(1) })
    $const = $exports[$pascal]; if (-not $const) { throw "lucide.min.js no exporta $pascal ($nombre)" }
    # Hasta el primer "];": con "\n\]" un ícono de una sola línea se comía los trazos del siguiente
    if ($luc -notmatch "(?s)const $const = (\[.*?\]);") { throw "No encuentro const $const" }
    $svg = foreach ($el in [regex]::Matches($Matches[1], '(?s)\[\s*"(\w+)",\s*\{(.*?)\}\s*\]')) {
        $attrs = foreach ($a in [regex]::Matches($el.Groups[2].Value, '"?([\w-]+)"?\s*:\s*"([^"]*)"')) { '{0}="{1}"' -f $a.Groups[1].Value, $a.Groups[2].Value }
        '<{0} {1}/>' -f $el.Groups[1].Value, ($attrs -join ' ')
    }
    $lucIconos[$nombre.Trim()] = -join $svg
}
Write-Json (Join-Path $dest 'iconos-vimo.json') $lucIconos

# 2) Paquete de Blazor
$paq = Join-Path $skill 'paquetes'
New-Item -ItemType Directory -Force $paq | Out-Null
Get-ChildItem $paq -Filter *.nupkg | Remove-Item
Copy-Item (Join-Path $Vimo 'paquetes\Vimo.Blazor.*.nupkg') $paq

# 2b) API de los componentes (parámetros por reflexión; el XML del paquete no la trae completa)
$tmp = Join-Path ([IO.Path]::GetTempPath()) ('vimo-api-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory $tmp | Out-Null
try {
    $nupkg = Get-ChildItem $paq -Filter 'Vimo.Blazor.*.nupkg' | Select-Object -First 1
    Copy-Item $nupkg.FullName "$tmp\p.zip"; Expand-Archive "$tmp\p.zip" "$tmp\p"
    $dll = Get-ChildItem "$tmp\p\lib" -Recurse -Filter Vimo.Blazor.dll | Select-Object -First 1
    [IO.File]::WriteAllText("$tmp\api.csproj", '<Project Sdk="Microsoft.NET.Sdk"><PropertyGroup><OutputType>Exe</OutputType><TargetFramework>net8.0</TargetFramework><RollForward>LatestMajor</RollForward><ImplicitUsings>enable</ImplicitUsings></PropertyGroup><ItemGroup><FrameworkReference Include="Microsoft.AspNetCore.App" /></ItemGroup></Project>', $utf8)
    [IO.File]::WriteAllText("$tmp\Program.cs", @'
using System.Reflection;
var a = Assembly.LoadFrom(args[0]);
static string N(Type t) => t.IsGenericType ? $"{t.Name.Split('`')[0]}<{string.Join(",", t.GetGenericArguments().Select(N))}>" : t.Name;
foreach (var t in a.GetExportedTypes().OrderBy(t => t.Name))
{
    if (t.IsEnum) { Console.WriteLine($"| `{t.Name}` (enum) | {string.Join(", ", Enum.GetNames(t))} |"); continue; }
    if (t.IsInterface) { Console.WriteLine($"| `{t.Name}` | {string.Join(", ", t.GetMethods().Select(m => m.Name + "()"))} |"); continue; }
    var ps = t.GetProperties().Where(p => p.GetCustomAttributes().Any(x => x.GetType().Name == "ParameterAttribute") && p.Name != "AdditionalAttributes")
              .Select(p => $"{p.Name}: {N(p.PropertyType)}").ToList();
    if (ps.Count > 0) Console.WriteLine($"| `{t.Name.Split('`')[0]}` | {string.Join(" · ", ps)} |");
}
'@, $utf8)
    $filas = & dotnet run --project "$tmp\api.csproj" -v q -- $dll.FullName
    if ($LASTEXITCODE -ne 0) { throw "No se pudo leer la API del paquete:`n$filas" }
    $md = @("# API de Vimo.Blazor $($nupkg.BaseName -replace '^Vimo\.Blazor\.','')", '',
        'Generado por `scripts/Update-DesdeVimo.ps1` (reflexión sobre el paquete). No editar a mano.',
        'Los componentes de captura (`VmInput*`, `VmSelect`, `VmCheck`, `VmTextArea`) van dentro de `EditForm` con `@bind-Value`.', '',
        '| Tipo | Parámetros |', '|---|---|') + $filas
    [IO.File]::WriteAllText((Join-Path $skill 'reference\blazor-api.md'), ($md -join "`n") + "`n", $utf8)
} finally { Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue }

# 3) MEAX ON v2 → VIMO, sacado del puente vimo-legacy.js (la tabla oficial)
$js = Get-Content (Join-Path $lib 'vimo-legacy.js') -Raw -Encoding UTF8
if ($js -notmatch '/\*MAPA\*/(\{.*?\})/\*FIN\*/') { throw 'No encuentro /*MAPA*/ en vimo-legacy.js' }
$clases = $Matches[1] | ConvertFrom-Json
$atributos = [ordered]@{}
foreach ($m in [regex]::Matches($js, "'(data-mo-[a-z-]+)'\s*:\s*'(data-vm-[a-z-]+)'")) { $atributos[$m.Groups[1].Value] = $m.Groups[2].Value }
$todoJs = (Get-ChildItem $lib -Filter 'vimo-*.js' | Where-Object Name -ne 'vimo-legacy.js' | Get-Content -Raw -Encoding UTF8) -join "`n"
$objetos = [ordered]@{}
foreach ($n in ([regex]::Matches($js, 'window\.(Mo[A-Z]\w*)\s*=') | ForEach-Object { $_.Groups[1].Value } | Sort-Object -Unique)) {
    $vm = 'Vm' + $n.Substring(2)
    $objetos[$n] = if ($todoJs -match "window\.$vm\b") { $vm } else { $null }
}
# Clases mo-* que el puente no traduce: las encuentra la skill y decide con la guía
$css = Get-Content (Join-Path $lib 'vimo-legacy.css') -Raw -Encoding UTF8
$sinPar = [regex]::Matches($css, '\.(mo-[a-z0-9-]+)') | ForEach-Object { $_.Groups[1].Value } | Sort-Object -Unique |
    Where-Object { -not $clases.PSObject.Properties[$_] }
Write-Json (Join-Path $skill 'reference\mo-a-vm.json') ([ordered]@{
    nota       = "Generado por scripts/Update-DesdeVimo.ps1 desde vimo-legacy.js de VIMO $ver. No editar a mano."
    clases     = $clases
    atributos  = $atributos
    objetosJs  = $objetos
    sinEquivalenteDirecto = @($sinPar)
})

# 4) Departamentos: los mismos del menú del hub (DepartamentosHub.cs) con su texto y su ícono
$cs = Get-Content (Join-Path $web 'Models\Home\DepartamentosHub.cs') -Raw -Encoding UTF8
$iconos = (Get-Content (Join-Path $web 'Datos\iconos.json') -Raw -Encoding UTF8 | ConvertFrom-Json).iconos
$textos = @{}
foreach ($l in 'es', 'en', 'ja') { $textos[$l] = Get-Content (Join-Path $web "Resources\hub\$l.json") -Raw -Encoding UTF8 | ConvertFrom-Json }
$deps = foreach ($m in [regex]::Matches($cs, 'new\((?:"(\w+)"|Otros),\s*"([\w-]+)",\s*"([^"]+)"\)')) {
    $clave = if ($m.Groups[1].Success) { $m.Groups[1].Value } else { 'otros' }
    $ico = $m.Groups[2].Value
    $p = $iconos.PSObject.Properties[$ico]
    [ordered]@{
        clave  = $clave
        nombre = [ordered]@{ es = $textos.es."hub.dep.$clave"; en = $textos.en."hub.dep.$clave"; ja = $textos.ja."hub.dep.$clave" }
        color  = $m.Groups[3].Value
        icono  = $ico
        svg    = if ($p) { $p.Value } else { $null }   # null = es un nombre de Lucide
    }
}
# Los íconos propios de departamento (d_*) también van a iconos-vimo.json, para la barra superior en Blazor
foreach ($dep in $deps) { if ($dep.svg -and -not $lucIconos.Contains($dep.icono)) { $lucIconos[$dep.icono] = $dep.svg } }
Write-Json (Join-Path $dest 'iconos-vimo.json') $lucIconos
Write-Json (Join-Path $skill 'reference\departamentos.json') ([ordered]@{
    nota = "Generado por scripts/Update-DesdeVimo.ps1 desde DepartamentosHub.cs de VIMO. No editar a mano."
    departamentos = @($deps)
})

"VIMO $ver copiada ($commit). Iconos: $($lucIconos.Count). Clases mo-*: $(@($clases.PSObject.Properties).Count), atributos: $($atributos.Count), objetos JS: $($objetos.Count), sin par directo: $(@($sinPar).Count), departamentos: $(@($deps).Count)"
