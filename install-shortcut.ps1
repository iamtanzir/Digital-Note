# Create a Start Menu + Desktop shortcut for Digital Note.
# Usage:  .\install-shortcut.ps1 -ExePath "C:\path\to\DigitalNote-Windows-x64.exe"
param(
    [Parameter(Mandatory = $true)]
    [string]$ExePath
)

$ExePath = (Resolve-Path $ExePath).Path
if (-not (Test-Path $ExePath)) { throw "Exe not found: $ExePath" }

$WshShell = New-Object -ComObject WScript.Shell

$targets = @(
    (Join-Path $env:APPDATA "Microsoft\Windows\Start Menu\Programs\Digital Note.lnk"),
    (Join-Path ([Environment]::GetFolderPath("Desktop")) "Digital Note.lnk")
)

foreach ($lnkPath in $targets) {
    $shortcut = $WshShell.CreateShortcut($lnkPath)
    $shortcut.TargetPath = $ExePath
    $shortcut.WorkingDirectory = (Split-Path $ExePath)
    $shortcut.Description = "Digital Note - offline notes + skills"
    $shortcut.Save()
    Write-Host "Created: $lnkPath"
}

Write-Host "Done. You can now launch Digital Note from the Start Menu or Desktop."
