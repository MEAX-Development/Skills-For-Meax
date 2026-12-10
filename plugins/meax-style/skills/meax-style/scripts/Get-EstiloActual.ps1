# Get-EstiloActual.ps1 — inventario del estilo que tiene hoy un sistema (no edita nada).
#   .\Get-EstiloActual.ps1 -Ruta <carpeta de la solución o .csproj>
param([Parameter(Mandatory)] [string] $Ruta)
. (Join-Path $PSScriptRoot 'MeaxStyleComun.ps1')

$p = Resolve-ProyectoWeb $Ruta
$h = Get-ArchivosUi $p
$hallazgos = @(Find-Reglas $p) + @(Find-IconosDesconocidos $p)
function Cuenta($id) { @($hallazgos | Where-Object Regla -eq $id).Count }

"== Proyecto"
"  {0}  ({1}, {2}{3})" -f $p.Csproj.Substring($p.Dir.Length - (Split-Path $p.Dir -Leaf).Length), $p.Tipo, $p.Tfm, $(if (-not $p.NetOk) { ' — se necesita net8.0 o mayor' })
$ver = Join-Path $p.WwwRoot 'vimo\VERSION.txt'
"  VIMO instalada: " + $(if (Test-Path $ver) { (Get-Content $ver -TotalCount 1) + ' (modo actualización)' } else { 'no' })
"  Disponible en la skill: " + (Get-Content (Join-Path $SkillDir 'vimo\VERSION.txt') -TotalCount 1)

# Lo que es de otras skills: se mueve al marco nuevo tal cual, no se reescribe.
$otras = @()
if (Test-Path (Join-Path $p.Dir 'Localization')) { $otras += 'translate-system (Localization/, L["..."], selector de idioma)' }
if (Get-ChildItem $p.Dir -Recurse -Filter HubSso.cs -File -ErrorAction SilentlyContinue | Where-Object FullName -notmatch '\\(bin|obj)\\') { $otras += 'connect-meaxone (SSO, /salir, UsuarioActual)' }
if (Test-Path (Join-Path $p.Dir 'MeaxVault')) { $otras += 'meax-vault' }
"  Otras skills: " + $(if ($otras) { $otras -join ' · ' } else { 'ninguna' })

"`n== Estilo actual"
$familias = [ordered]@{
    'MEAX ON v2 (mo-*)' = Cuenta 'mo'; 'Bootstrap' = Cuenta 'bootstrap'; 'Otros íconos (fa/bi/oi)' = Cuenta 'iconos'
    'Librería de componentes' = Cuenta 'libui'; 'Colores a mano' = Cuenta 'hex'; 'Estilos en línea' = Cuenta 'estilo'
    'VIMO (vm-*)' = @($h | Where-Object { $_.Extension -in '.razor', '.cshtml', '.html' } | Select-String -Pattern '(?<![\w-])vm-[a-z]' -AllMatches | ForEach-Object { $_.Matches }).Count
}
$familias.GetEnumerator() | ForEach-Object { "  {0,-26} {1,6}" -f $_.Key, $_.Value }
$dom = ($familias.GetEnumerator() | Where-Object { $_.Key -in 'MEAX ON v2 (mo-*)', 'Bootstrap', 'Librería de componentes', 'VIMO (vm-*)' } | Sort-Object Value -Descending | Select-Object -First 1).Key
"  Dominante: $dom"

"`n== Lo que carga el layout"
Get-RecursosCargados $p | ForEach-Object { "  {0,-34} {1}" -f $_.Layout, $_.Recurso }

"`n== Hojas de estilo propias"
$h | Where-Object Extension -eq '.css' | ForEach-Object {
    $nota = if ($_.Name -match '^(meaxone|meax-one|mo)[-_.]?(template|v2)?.*\.css$') { '  ← plantilla MEAX ON: la reemplaza VIMO' } else { '' }
    "  {0,-60} {1,6} líneas{2}" -f $_.FullName.Substring($p.Dir.Length + 1), @([IO.File]::ReadAllLines($_.FullName)).Count, $nota
}

"`n== Colores más usados (para pasarlos a tokens)"
$hallazgos | Where-Object { $_.Regla -eq 'hex' -and $_.Texto -match '^#' } | Group-Object { $_.Texto.ToUpper() } | Sort-Object Count -Descending |
    Select-Object -First 15 | ForEach-Object { "  {0,-10} x{1}" -f $_.Name, $_.Count }

"`n== Fuentes declaradas"
$hallazgos | Where-Object Regla -eq 'fuente' | Group-Object Texto | Sort-Object Count -Descending | Select-Object -First 6 | ForEach-Object { "  x{0,-4} {1}" -f $_.Count, $_.Name }

"`n== Pantallas (para asignarles patrón)"
$pantallas = if ($p.Tipo -eq 'Blazor') {
    $h | Where-Object Extension -eq '.razor' | Where-Object { (Select-String -LiteralPath $_.FullName -Pattern '^\s*@page\s' -Quiet) }
} else {
    $h | Where-Object { $_.Extension -eq '.cshtml' -and $_.Name -notmatch '^_' -and $_.FullName -match '\\(Views|Pages)\\' }
}
foreach ($f in $pantallas | Sort-Object FullName) {
    $rel = $f.FullName.Substring($p.Dir.Length + 1)
    $t = [IO.File]::ReadAllText($f.FullName)
    $pistas = @()
    if ($t -match '<table|QuickGrid|Grid\b') { $pistas += 'tabla' }
    if ($t -match '<EditForm|<form\b') { $pistas += 'formulario' }
    if ($t -match 'chart|Chart|canvas') { $pistas += 'gráficas' }
    if ($t -match 'kpi|KPI|card') { $pistas += 'tarjetas' }
    $viejo = @($hallazgos | Where-Object { $_.Archivo -eq $rel -and $_.Sev -eq 'error' }).Count
    "  {0,-58} {1,5} líneas  viejo:{2,-4} {3}" -f $rel, @([IO.File]::ReadAllLines($f.FullName)).Count, $viejo, ($pistas -join ', ')
}

"`n== Para revisar con la guía (sin equivalencia directa o que piden decisión)"
$hallazgos | Where-Object { $_.Regla -in 'libui', 'icono-fuera' -or ($_.Regla -eq 'mo' -and $_.Texto -match '^(mo-(drawer|panel|pop|icon|scan|excel|kanban|agenda)|Mo(Excel|Scanner))') } |
    Group-Object Regla, Texto | Sort-Object Count -Descending | Select-Object -First 20 |
    ForEach-Object { "  x{0,-4} {1}" -f $_.Count, $_.Name }

"`n== Archivos con más estilo viejo"
$hallazgos | Where-Object Sev -eq 'error' | Group-Object Archivo | Sort-Object Count -Descending | Select-Object -First 12 |
    ForEach-Object { "  {0,5}  {1}" -f $_.Count, $_.Name }
