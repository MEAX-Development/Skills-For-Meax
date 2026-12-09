<#
.SYNOPSIS
    MEAX Vault · copia la librería (templates\MeaxVault) a la carpeta MeaxVault\ del proyecto .NET.
.DESCRIPTION
    Requiere .NET 8 o superior. Si la carpeta ya existe, la actualiza solo con -Actualizar.
.OUTPUTS
    JSON: { estado: copiada|actualizada|existente, destino, archivos, targetFramework, web }
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory)] [string]$Csproj,
    [switch]$Actualizar
)
$ErrorActionPreference = 'Stop'

if (-not (Test-Path -LiteralPath $Csproj -PathType Leaf)) { throw "No existe $Csproj" }
[xml]$x = Get-Content -LiteralPath $Csproj -Raw
$tf = @($x.Project.PropertyGroup | ForEach-Object { $_.TargetFramework, $_.TargetFrameworks } | Where-Object { $_ }) -join ';'
$versiones = @([regex]::Matches($tf, 'net(\d+)\.\d+') | ForEach-Object { [int]$_.Groups[1].Value })
if (-not $versiones.Count -or ($versiones | Measure-Object -Minimum).Minimum -lt 8) {
    throw "MEAX Vault necesita .NET 8 o superior; el proyecto es '$tf'."
}
$sdk = [string]$x.Project.Sdk

$origen = Join-Path (Split-Path $PSScriptRoot -Parent) 'templates\MeaxVault'
$destino = Join-Path (Split-Path -Parent (Resolve-Path -LiteralPath $Csproj).Path) 'MeaxVault'
$estado = 'copiada'
if (Test-Path -LiteralPath $destino) {
    if (-not $Actualizar) {
        [ordered]@{ estado = 'existente'; destino = $destino; archivos = @(); targetFramework = $tf; web = ($sdk -match 'Web') } | ConvertTo-Json
        return
    }
    $estado = 'actualizada'
}
New-Item -ItemType Directory -Path $destino -Force | Out-Null
$copiados = @()
$web = $sdk -match 'Web'
foreach ($f in Get-ChildItem -LiteralPath $origen -File) {
    # La migración desde el navegador usa ASP.NET Core: en un proyecto que no es web no compilaría.
    if (-not $web -and $f.Name -eq 'MeaxVaultMigracionRemota.cs') { continue }
    Copy-Item -LiteralPath $f.FullName -Destination (Join-Path $destino $f.Name) -Force
    $copiados += $f.Name
}
[ordered]@{ estado = $estado; destino = $destino; archivos = $copiados; targetFramework = $tf; web = ($sdk -match 'Web') } | ConvertTo-Json
