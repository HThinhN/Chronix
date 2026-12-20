param(
    [string]$Destination = [Environment]::GetFolderPath('DesktopDirectory')
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$launcher = Join-Path $PSScriptRoot 'open-chronix.ps1'
$icon = Join-Path $PSScriptRoot 'assets\chronix.ico'
$powerShell = (Get-Command powershell.exe -ErrorAction Stop).Source
if (-not (Test-Path -LiteralPath $Destination -PathType Container)) { throw 'Shortcut destination must be an existing folder.' }
if (-not (Test-Path -LiteralPath $launcher -PathType Leaf) -or -not (Test-Path -LiteralPath $icon -PathType Leaf)) { throw 'Chronix launcher or icon is missing.' }
$shell = New-Object -ComObject WScript.Shell
$plans = @(
    @{Name='Chronix'; Mode='prod'; Action='Start'},
    @{Name='start-dev'; PreviousName='Chronix-dev'; Mode='dev'; Action='Start'},
    @{Name='stop-prod'; PreviousName='Chronix-stop'; Mode='prod'; Action='Stop'},
    @{Name='stop-dev'; PreviousName='Chronix-dev-stop'; Mode='dev'; Action='Stop'}
)
# Preflight all names. Never overwrite an unrelated shortcut.
foreach ($plan in $plans) {
    $plan.Path = Join-Path $Destination "$($plan.Name).lnk"
    # Keep original Start arguments unchanged so existing links can be upgraded.
    $actionArgument = if ($plan.Action -eq 'Stop') { ' -Action Stop' } else { '' }
    $plan.Arguments = "-NoProfile -ExecutionPolicy Bypass -File `"$launcher`" -Environment $($plan.Mode)$actionArgument -PauseOnError"
    if (Test-Path -LiteralPath $plan.Path) {
        $existing = $shell.CreateShortcut($plan.Path)
        if ($existing.TargetPath -ine $powerShell -or $existing.Arguments -cne $plan.Arguments) {
            throw "An unrelated shortcut already exists at $($plan.Path). Rename it before installing."
        }
    }
}
foreach ($plan in $plans) {
    $shortcut = $shell.CreateShortcut($plan.Path)
    $shortcut.TargetPath = $powerShell
    $shortcut.Arguments = $plan.Arguments
    $shortcut.WorkingDirectory = $root
    $shortcut.IconLocation = "$icon,0"
    $shortcut.Description = if ($plan.Action -eq 'Stop') { "Stop local Chronix $($plan.Mode) and preserve data" } else { "Start local Chronix $($plan.Mode) and open the browser" }
    $shortcut.WindowStyle = 1
    $shortcut.Save()
    Write-Host "Created shortcut: $($plan.Path)"
}
# Remove an old name only after all new shortcuts exist and only if it is
# the exact launcher/mode/action previously installed by this checkout.
foreach ($plan in $plans) {
    if (-not $plan.PreviousName) { continue }
    $previousPath = Join-Path $Destination "$($plan.PreviousName).lnk"
    if (-not (Test-Path -LiteralPath $previousPath -PathType Leaf)) { continue }
    $previous = $shell.CreateShortcut($previousPath)
    if ($previous.TargetPath -ine $powerShell -or $previous.Arguments -cne $plan.Arguments) {
        Write-Warning "Leaving unrelated shortcut unchanged: $previousPath"
        continue
    }
    Remove-Item -LiteralPath $previousPath
    Write-Host "Replaced old shortcut: $($plan.PreviousName) -> $($plan.Name)"
}
Write-Host 'Double-click start-dev for DEV. Chronix requires the approved main release and PROD credentials.'
Write-Host 'Double-click stop-dev or stop-prod to stop the matching stack without deleting data.'
