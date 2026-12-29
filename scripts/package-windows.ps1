<#
Build Fruit Terminal for Windows and pack it as a .zip.

  scripts\package-windows.ps1 [-Version X.Y.Z] [-Bin PATH] [-Out DIR]

-Bin packs an existing binary instead of building one.
Needs: blood, clang 16+, lld-link, and the MSVC libraries with a Windows 10/11 SDK.
#>
param([string]$Version = "", [string]$Bin = "", [string]$Out = "dist")
$ErrorActionPreference = "Stop"
Set-Location (Split-Path $PSScriptRoot -Parent)
if (-not $Version) {
    $line = Select-String -Path package.blood -Pattern '^\s*version: "(.*)"' | Select-Object -First 1
    $Version = $line.Matches[0].Groups[1].Value
}
New-Item -ItemType Directory -Force $Out | Out-Null
$Out = (Resolve-Path $Out).Path
if (-not $Bin) {
    $Bin = Join-Path $Out "fruit-terminal.exe"
    & blood build --release fruit.main -o $Bin
    if ($LASTEXITCODE -ne 0) { throw "blood build failed" }
}
$name = "fruit-terminal-$Version-windows-x86_64"
$work = Join-Path ([IO.Path]::GetTempPath()) ("ft-" + [guid]::NewGuid().ToString("N"))
$root = Join-Path $work $name
New-Item -ItemType Directory -Force $root | Out-Null
try {
    Copy-Item $Bin (Join-Path $root "fruit-terminal.exe")
    # The binary uses the Visual C++ runtime, which a fresh Windows does not have.
    $runtime = $null
    $redist = @($env:VCToolsRedistDir)
    $vswhere = "${env:ProgramFiles(x86)}\Microsoft Visual Studio\Installer\vswhere.exe"
    if (Test-Path $vswhere) { $redist += & $vswhere -all -products * -property installationPath | ForEach-Object { "$_\VC\Redist\MSVC" } }
    foreach ($dir in $redist) {
        if (-not $runtime -and $dir -and (Test-Path $dir)) {
            $runtime = Get-ChildItem $dir -Recurse -Filter vcruntime140.dll | Where-Object { $_.FullName -match "\\x64\\" -and $_.FullName -notmatch "onecore|debug" } | Select-Object -First 1
        }
    }
    if ($runtime) { Copy-Item $runtime.FullName $root }
    else { Write-Warning "vcruntime140.dll was not found, so this zip needs the Visual C++ Redistributable on the target computer." }
    foreach ($f in "LICENSE", "LICENSE-BLOOD.txt", "THIRD-PARTY-NOTICES.md", "README.md") {
        if (Test-Path $f) { Copy-Item $f $root }
    }
    if (Test-Path "assets\fruit-terminal.ico") { Copy-Item "assets\fruit-terminal.ico" $root }
    # Open-licence fonts offered in Settings: select them and choose Install.
    Copy-Item -Recurse "assets\fonts" (Join-Path $root "fonts")
    $zip = Join-Path $Out "$name.zip"
    if (Test-Path $zip) { Remove-Item $zip }
    Compress-Archive -Path $root -DestinationPath $zip
    $hash = (Get-FileHash $zip -Algorithm SHA256).Hash.ToLower()
    [IO.File]::WriteAllText("$zip.sha256", "$hash  $name.zip`n")
} finally {
    Remove-Item -Recurse -Force $work
}
Get-ChildItem $Out | Select-Object Name, Length
