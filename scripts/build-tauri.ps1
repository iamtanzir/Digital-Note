# Build the Tauri 2 desktop app on Windows and stage the downloads into
# release\native-desktop\ with Digital Note filenames.
#   powershell -ExecutionPolicy Bypass -File scripts\build-tauri.ps1
# Prerequisite: python tools\build_web.py (the window hosts web\dist), Rust
# (MSVC) and Node installed.
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$target = 'x86_64-pc-windows-msvc'
$out = Join-Path $root 'release\native-desktop'
New-Item -ItemType Directory -Force -Path $out | Out-Null

Push-Location (Join-Path $root 'platforms\tauri')
try {
    npm install --no-audit --no-fund
    if ($LASTEXITCODE -ne 0) { throw "npm install failed" }
    npx tauri build --target $target
    if ($LASTEXITCODE -ne 0) { throw "tauri build failed" }
    $build = "src-tauri\target\$target\release"
    $setup = Get-ChildItem "$build\bundle\nsis\*.exe" | Select-Object -First 1
    Copy-Item $setup.FullName (Join-Path $out 'DigitalNote-Setup.exe') -Force
    Copy-Item "$build\digital-note.exe" (Join-Path $out 'DigitalNote-Portable.exe') -Force
    python -c "import sys, zipfile; z = zipfile.ZipFile(sys.argv[2], 'w', zipfile.ZIP_DEFLATED); z.write(sys.argv[1], 'DigitalNote.exe'); z.close()" "$build\digital-note.exe" (Join-Path $out 'DigitalNote-Windows-x64.zip')
    if ($LASTEXITCODE -ne 0) { throw "zip failed" }
    Get-ChildItem $out | Select-Object Name, Length
}
finally {
    Pop-Location
}
