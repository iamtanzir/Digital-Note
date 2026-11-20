# Copy the built web app into both mobile shells.
# Run after: python tools\build_web.py

$dist = Join-Path $PSScriptRoot "web\dist"
if (-not (Test-Path $dist)) { throw "web\dist not found — run: python tools\build_web.py" }

$targets = @(
    (Join-Path $PSScriptRoot "android\app\src\main\assets\web"),
    (Join-Path $PSScriptRoot "ios\DigitalNote\dist")
)

foreach ($target in $targets) {
    New-Item -ItemType Directory -Force -Path $target | Out-Null
    Get-ChildItem $target -Force | Where-Object { $_.Name -ne ".gitkeep" } | Remove-Item -Recurse -Force
    Copy-Item -Path (Join-Path $dist "*") -Destination $target -Recurse -Force
    Write-Host "Synced -> $target"
}
