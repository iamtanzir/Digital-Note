# Cross-platform build helper (Windows)
# Usage: .\build.ps1
# Optional: set $env:MINGW_BIN to your MinGW bin folder if gcc is not on PATH.

$cargoBin = Join-Path $env:USERPROFILE ".cargo\bin"
$env:PATH = "$cargoBin;$env:PATH"

if ($env:MINGW_BIN) {
    $env:PATH = "$env:MINGW_BIN;$env:PATH"
} else {
    $auto = "C:\Users\User\AppData\Local\Temp\opencode\mingw\mingw64\bin"
    if (Test-Path $auto) { $env:PATH = "$auto;$env:PATH" }
}

Write-Host "== Native build (Windows) =="
cargo build --release
if ($LASTEXITCODE -ne 0) { throw "native build failed" }

Write-Host "== Web / WASM build =="
trunk build --release --public-url ./
if ($LASTEXITCODE -ne 0) { throw "web build failed" }

Write-Host "== PWA post-processing (icons, manifest, service worker) =="
python tools\make_pwa.py web\dist
if ($LASTEXITCODE -ne 0) { throw "PWA step failed" }

Write-Host "Done."
Write-Host "Native: target\release\digital_note.exe"
Write-Host "Web:    web\dist\  (offline PWA)"
