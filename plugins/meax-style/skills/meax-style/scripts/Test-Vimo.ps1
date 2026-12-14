# Test-Vimo.ps1 — revisa que un sistema ya se vea y se arme como VIMO (no edita nada).
#   .\Test-Vimo.ps1 -Ruta <carpeta de la solución o .csproj> [-Todo]
# Sale con el número de errores. "aviso" no bloquea, pero cada uno se arregla o se explica en la entrega.
param([Parameter(Mandatory)] [string] $Ruta, [switch] $Todo)
. (Join-Path $PSScriptRoot 'MeaxStyleComun.ps1')

$p = Resolve-ProyectoWeb $Ruta
$h = @(Find-Reglas $p) + @(Find-IconosDesconocidos $p)

# Instalación
$base = @()
function Falta($que) { $script:base += [pscustomobject]@{ Regla = 'instalacion'; Sev = 'error'; Que = $que; Archivo = ''; Linea = 0; Texto = '' } }
if (-not (Test-Path (Join-Path $p.WwwRoot 'vimo\vimo-template.css'))) { Falta 'Falta wwwroot\vimo (corre Install-Vimo.ps1)' }
$layoutTxt = ($p.Layouts | ForEach-Object { Get-Content $_ -Raw }) -join "`n"
if ($p.Tipo -eq 'Blazor') {
    if ((Get-Content $p.Csproj -Raw) -notmatch 'Include="Vimo\.Blazor"') { Falta 'Falta el PackageReference de Vimo.Blazor' }
    if ($layoutTxt -notmatch '<VmAssets\b[^>]*Head') { Falta 'App.razor no tiene <VmAssets Part="VmAssetsPart.Head" />' }
    if ($layoutTxt -notmatch '<VmAssets\b[^>]*Scripts') { Falta 'App.razor no tiene <VmAssets Part="VmAssetsPart.Scripts" … />' }
    $prog = if (Test-Path $p.Program) { Get-Content $p.Program -Raw } else { '' }
    if ($prog -notmatch 'AddVimo\(') { Falta 'Program.cs no llama builder.Services.AddVimo()' }
    if ($prog -notmatch 'iconos-vimo\.json') { Falta 'Program.cs no registra vimo/iconos-vimo.json con VmIcons.Register (sin eso, varios íconos no se dibujan)' }
    $bundle = [regex]::Match($layoutTxt, '[\w.]+\.styles\.css').Value
    $aislados = @(Get-ChildItem $p.Dir -Recurse -Filter *.razor.css -File | Where-Object { $_.FullName -notmatch '\\(bin|obj)\\' })
    if ($bundle -and $aislados.Count -eq 0) { Falta "App.razor carga $bundle pero ya no hay .razor.css (da 404): quita el link" }
    if ($p.MainLayout -and (Get-Content $p.MainLayout -Raw) -notmatch '<VmShell\b') { Falta 'MainLayout.razor no usa <VmShell>' }
} else {
    if ($layoutTxt -notmatch 'vimo/vimo-template\.css') { Falta '_Layout no carga vimo/vimo-template.css' }
    if ($layoutTxt -notmatch 'vimo/vimo-ui\.js') { Falta '_Layout no carga vimo/vimo-ui.js' }
    if ($layoutTxt -notmatch 'vm-body') { Falta '<body> sin class="vm-body"' }
}
if ($layoutTxt -notmatch 'vimo/fonts/vimo-fonts\.css' -and $p.Tipo -ne 'Blazor') { Falta 'No se carga la fuente Inter (vimo/fonts/vimo-fonts.css)' }
$h = @($base) + $h

$errores = @($h | Where-Object Sev -eq 'error')
$avisos = @($h | Where-Object Sev -eq 'aviso')
foreach ($g in $h | Group-Object Regla) {
    $x = $g.Group[0]
    "`n[{0}] {1} — {2} ({3})" -f $x.Sev.ToUpper(), $g.Name, $x.Que, $g.Count
    $lista = if ($Todo) { $g.Group } else { $g.Group | Select-Object -First 12 }
    foreach ($i in $lista) { if ($i.Archivo) { "  {0}:{1}  {2}" -f $i.Archivo, $i.Linea, $i.Texto } }
    if (-not $Todo -and $g.Count -gt 12) { "  … y $($g.Count - 12) más (usa -Todo)" }
}
"`nResultado: $($errores.Count) errores, $($avisos.Count) avisos." + $(if ($errores.Count -eq 0) { ' Se ve como VIMO.' } else { '' })
exit [Math]::Min($errores.Count, 255)   # el código de salida es de 0 a 255: 256 errores darían 0
