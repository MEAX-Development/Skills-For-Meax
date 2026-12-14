# MeaxStyleComun.ps1 — funciones compartidas de meax-style (se carga con ". .\MeaxStyleComun.ps1").
$ErrorActionPreference = 'Stop'
$script:SkillDir = Split-Path $PSScriptRoot -Parent
$script:Utf8 = New-Object System.Text.UTF8Encoding($false)

function Resolve-ProyectoWeb([string] $Ruta) {
    # Acepta el .csproj o una carpeta (busca el .csproj con Sdk.Web más cercano).
    $item = Get-Item -LiteralPath $Ruta
    $csprojs = if ($item.PSIsContainer) {
        Get-ChildItem $item.FullName -Recurse -Filter *.csproj -File | Where-Object { $_.FullName -notmatch '\\(bin|obj)\\' }
    } else { @($item) }
    $web = @($csprojs | Where-Object { (Get-Content $_.FullName -Raw) -match 'Sdk="Microsoft\.NET\.Sdk\.Web"' })
    if ($web.Count -eq 0) { throw "No hay un proyecto web (.csproj con Sdk=""Microsoft.NET.Sdk.Web"") en $Ruta." }
    if ($web.Count -gt 1) { throw "Hay varios proyectos web; pasa el .csproj: $($web.FullName -join ', ')" }
    $csproj = $web[0]; $dir = $csproj.Directory.FullName; $xml = Get-Content $csproj.FullName -Raw
    $tfm = if ($xml -match '<TargetFrameworks?>([^<]+)</') { ($Matches[1] -split ';')[0] } else { '?' }
    $razor = @(Get-ChildItem $dir -Recurse -Filter *.razor -File | Where-Object { $_.FullName -notmatch '\\(bin|obj)\\' })
    $cshtml = @(Get-ChildItem $dir -Recurse -Filter *.cshtml -File | Where-Object { $_.FullName -notmatch '\\(bin|obj)\\' })
    $program = Join-Path $dir 'Program.cs'
    $prog = if (Test-Path $program) { Get-Content $program -Raw } else { '' }
    $tipo = if ($razor.Count -and ($prog -match 'AddRazorComponents|AddServerSideBlazor' -or $razor.Count -gt $cshtml.Count)) { 'Blazor' }
            elseif (Test-Path (Join-Path $dir 'Views')) { 'MVC' }
            elseif ($cshtml.Count) { 'RazorPages' } else { 'Otro' }
    $layouts = @('Components\App.razor', 'Pages\_Host.cshtml', 'Pages\_Layout.cshtml', 'Views\Shared\_Layout.cshtml', 'Pages\Shared\_Layout.cshtml', 'wwwroot\index.html') |
        ForEach-Object { Join-Path $dir $_ } | Where-Object { Test-Path $_ }
    $mainLayout = Get-ChildItem $dir -Recurse -Filter MainLayout.razor -File | Where-Object { $_.FullName -notmatch '\\(bin|obj)\\' } | Select-Object -First 1
    [pscustomobject]@{
        Csproj = $csproj.FullName; Dir = $dir; Tfm = $tfm; Tipo = $tipo; Program = $program
        NetOk = ($tfm -match '^net(\d+)\.' -and [int]$Matches[1] -ge 8)
        Layouts = @($layouts); MainLayout = $(if ($mainLayout) { $mainLayout.FullName })
        WwwRoot = Join-Path $dir 'wwwroot'
    }
}

function Get-ArchivosUi($p) {
    # Lo que escribió el equipo del sistema: nada de bin/obj, ni librerías de terceros, ni VIMO.
    Get-ChildItem $p.Dir -Recurse -File -Include *.razor, *.cshtml, *.html, *.css, *.js, *.cs |
        Where-Object {
            $_.FullName -notmatch '\\(bin|obj|node_modules|\.git|Migrations)\\' -and
            $_.FullName -notmatch '\\wwwroot\\(vimo|lib)\\' -and
            $_.Name -notmatch '\.min\.(css|js)$' -and $_.Name -notmatch '\.(g|designer)\.cs$'
        }
}

$script:IconosVimo = @(Get-Content (Join-Path $SkillDir 'vimo\lib\lucide\iconos-vimo.txt') -Encoding UTF8 | Where-Object { $_.Trim() } | ForEach-Object { $_.Trim() })

# Reglas: Id, qué buscar, en qué archivos, gravedad y qué hacer. Una sola lista para el inventario y la revisión.
$script:Reglas = @(
    @{ Id = 'mo';         Sev = 'error'; Ext = 'razor|cshtml|html|js|css|cs'; Re = '(?<![\w-])(mo-[a-z][a-z0-9-]*|data-mo-[a-z-]+|Mo(Toast|Confirm|Shell|Grid|Chart|Modal|Select|Loader|Excel|Scanner|UI)\b|MO_CONFIG)'; Que = 'MEAX ON v2: pasar a vm-* / Vm* (equivalencias.md)' }
    @{ Id = 'bootstrap';  Sev = 'error'; Ext = 'razor|cshtml|html';  Re = '(?:class|Class)\s*=\s*"[^"]*?(?<![\w-])(btn(-[a-z-]+)?|form-(control|select|label|check[a-z-]*|switch|text|floating)|input-group[a-z-]*|row|col(-[a-z0-9-]+)?|container(-[a-z]+)?|d-(flex|none|block|inline[a-z-]*|grid)|justify-content-[a-z]+|align-items-[a-z]+|gap-\d|[mp][tbsexy]?-\d|fw-[a-z]+|fs-\d|bg-[a-z]+|text-(muted|primary|secondary|success|danger|warning|info|white|center|end|start)|rounded(-[a-z0-9]+)?|shadow(-[a-z]+)?|card(-[a-z]+)?|alert(-[a-z]+)?|badge|table(-[a-z]+)?|navbar[a-z-]*|nav-(link|item|tabs|pills)|dropdown[a-z-]*|modal(-[a-z]+)?|spinner-[a-z]+|list-group[a-z-]*|breadcrumb(-item)?|w-\d+|h-\d+|visually-hidden)(?![\w-])'; Que = 'Bootstrap: pasar a vm-* o al CSS del sistema con tokens' }
    @{ Id = 'iconos';     Sev = 'error'; Ext = 'razor|cshtml|html|js|cs'; Re = '(?<![\w-])(fa[srlbd]?\s+fa-[a-z-]+|fa-[a-z][a-z0-9-]+|bi-[a-z][a-z0-9-]+|bi\s+bi-|oi\s+oi-[a-z-]+|material-(icons|symbols)[a-z-]*)'; Que = 'Otro set de íconos: usar los 84 de Lucide de VIMO' }
    @{ Id = 'libui';      Sev = 'error'; Ext = 'razor|cshtml';      Re = '<(Mud|Radzen|Syncfusion|Telerik|Blazorise|Fluent)[A-Z]\w*'; Que = 'Librería de componentes ajena a VIMO' }
    @{ Id = 'cdn';        Sev = 'error'; Ext = 'razor|cshtml|html|css'; Re = '(?:href|src|@import\s+url\()\s*=?\s*["'']?(https?:)?//[^"''\s)]+'; Que = 'Recurso de internet: VIMO va local (planta sin internet)' }
    @{ Id = 'raiz';       Sev = 'error'; Ext = 'razor|cshtml|html|css|js'; Re = '(?:href|src|url\()\s*=?\s*["'']?/vimo/'; Que = 'Ruta con / inicial: rompe el PathBase (meax.one/SISTEMA). Usa vimo/… (Blazor) o ~/vimo/… (MVC)' }
    @{ Id = 'hex';        Sev = 'aviso'; Ext = 'css|razor|cshtml|html'; Re = '(?<![\w&])#[0-9a-fA-F]{3}(?:[0-9a-fA-F]{3}(?:[0-9a-fA-F]{2})?)?\b(?![\w-])|\b(rgba?|hsla?)\('; Que = 'Color escrito a mano: usar un token --vm-*' }
    @{ Id = 'fuente';     Sev = 'aviso'; Ext = 'css|razor|cshtml|html'; Re = 'font-family\s*:\s*(?!\s*var\(--vm-font)[^;"}]+'; Que = 'Fuente propia: Inter con var(--vm-font)' }
    @{ Id = 'mayusculas'; Sev = 'aviso'; Ext = 'css|razor|cshtml|html'; Re = 'text-transform\s*:\s*uppercase'; Que = 'Mayúsculas: VIMO usa tipo oración' }
    @{ Id = 'foco';       Sev = 'aviso'; Ext = 'css|razor|cshtml|html'; Re = 'outline\s*:\s*(none|0)\b'; Que = 'Quita el foco: deja el de VIMO (:focus-visible)' }
    @{ Id = 'divclick';   Sev = 'aviso'; Ext = 'razor|cshtml|html'; Re = '<(div|span|td|tr|li)\b[^>]*\s(@?onclick)\s*='; Que = 'Clic en un elemento que no es botón ni enlace (accesibilidad)' }
    @{ Id = 'alertjs';    Sev = 'aviso'; Ext = 'razor|cshtml|html|js|cs'; Re = '(?<![\w.])(window\.)?(alert|confirm)\s*\(|InvokeVoidAsync\(\s*"(alert|confirm)"|InvokeAsync<bool>\(\s*"confirm"'; Que = 'alert/confirm del navegador: IVmToast / IVmConfirm / data-vm-confirm' }
    @{ Id = 'avisos';     Sev = 'error'; Ext = 'razor|cshtml|html|js|cs|css'; Re = '(?<![\w-])(toastr|sweetalert2?|Swal\.fire|notyf|Notyf|izitoast|iziToast|noty)(?![\w-])'; Que = 'Librería de avisos ajena: el toast de VIMO es IVmToast / VmToast (abajo a la derecha, color sólido)' }
    @{ Id = 'important';  Sev = 'aviso'; Ext = 'css|razor|cshtml|html'; Re = '!\s*important'; Que = '!important en CSS propio: tapa el aspecto de VIMO (colores, marcos, insignias); quítalo o explícalo' }
    @{ Id = 'estilo';     Sev = 'aviso'; Ext = 'razor|cshtml|html'; Re = '\sstyle\s*=\s*"(?![^"]*--(dc|c)\s*:)[^"]*(color|background|font|border|margin|padding)[^"]*"'; Que = 'Estilo en línea: llevarlo al CSS con tokens' }
)

function Find-Reglas($p, [string[]] $Solo) {
    $archivos = @(Get-ArchivosUi $p)
    foreach ($r in $Reglas) {
        if ($Solo -and $Solo -notcontains $r.Id) { continue }
        $re = [regex]::new($r.Re, 'IgnoreCase')
        if ($r.Id -in 'mo', 'libui') { $re = [regex]::new($r.Re) }   # mo-/Mo* y <Mud… distinguen mayúsculas
        foreach ($f in $archivos) {
            if ($f.Extension.TrimStart('.') -notmatch "^($($r.Ext))$") { continue }
            if ($r.Id -eq 'bootstrap' -and $f.Name -match '\.cs$') { continue }
            $n = 0
            foreach ($linea in [IO.File]::ReadAllLines($f.FullName)) {
                $n++
                foreach ($m in $re.Matches($linea)) {
                    $txt = $m.Value
                    if ($r.Id -eq 'bootstrap') { $txt = $m.Groups[1].Value }
                    if ($r.Id -eq 'cdn' -and $txt -match 'xmlns|w3\.org') { continue }
                    if ($r.Id -eq 'hex' -and $linea -match 'theme-color') { continue }
                    if ($r.Id -eq 'foco' -and $linea -match ':not\(:focus-visible\)') { continue }   # foco por código (FocusOnNavigate), no por teclado
                    [pscustomobject]@{ Regla = $r.Id; Sev = $r.Sev; Que = $r.Que; Archivo = $f.FullName.Substring($p.Dir.Length + 1); Linea = $n; Texto = $txt.Trim() }
                }
            }
        }
    }
}

function Find-IconosDesconocidos($p) {
    # Nombres de ícono que VIMO no dibuja: los 84 de Lucide + los que el sistema registre con VmIcons.Register.
    $archivos = @(Get-ArchivosUi $p | Where-Object { $_.Extension -in '.razor', '.cshtml', '.html', '.cs', '.js' })
    $propios = foreach ($f in $archivos) { [regex]::Matches([IO.File]::ReadAllText($f.FullName), 'VmIcons\.Register\(\s*"([\w-]+)"') | ForEach-Object { $_.Groups[1].Value } }
    $deps = (Get-Content (Join-Path $SkillDir 'reference\departamentos.json') -Raw -Encoding UTF8 | ConvertFrom-Json).departamentos.icono
    $validos = @($IconosVimo) + @($propios) + @($deps)
    $re = [regex]'(?:data-lucide|\bIcon|<VmIcon[^>]*\bName)\s*=\s*"([a-z][a-z0-9_-]*)"|VmIcon\(\s*[''"]([a-z][a-z0-9_-]*)'
    foreach ($f in $archivos) {
        $n = 0
        foreach ($linea in [IO.File]::ReadAllLines($f.FullName)) {
            $n++
            foreach ($m in $re.Matches($linea)) {
                $nombre = if ($m.Groups[1].Success) { $m.Groups[1].Value } else { $m.Groups[2].Value }
                if ($validos -notcontains $nombre) {
                    [pscustomobject]@{ Regla = 'icono-fuera'; Sev = 'error'; Que = 'Ícono que VIMO no trae (ver equivalencias.md)'; Archivo = $f.FullName.Substring($p.Dir.Length + 1); Linea = $n; Texto = $nombre }
                }
            }
        }
    }
}

function Get-RecursosCargados($p) {
    foreach ($l in $p.Layouts) {
        $t = Get-Content $l -Raw
        foreach ($m in [regex]::Matches($t, '<link\b[^>]*rel\s*=\s*"?stylesheet[^>]*>|<script\b[^>]*\bsrc\s*=\s*"[^"]+"[^>]*>|<link\b[^>]*href\s*=\s*"[^"]+fonts\.google[^"]*"[^>]*>')) {
            $u = if ($m.Value -match '@Assets\[\s*"([^"]+)"\s*\]') { $Matches[1] }
                 elseif ($m.Value -match '(?:href|src)\s*=\s*"([^"]+)"') { $Matches[1] } else { $m.Value }
            [pscustomobject]@{ Layout = $l.Substring($p.Dir.Length + 1); Recurso = $u }
        }
    }
}
