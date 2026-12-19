param(
    [ValidateSet('Start', 'Stop', 'Status')]
    [string]$Action = 'Start'
)

$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$script = Join-Path $PSScriptRoot 'local-proxy.mjs'
$stateDir = Join-Path $repo '.local-proxy'
$stateFile = Join-Path $stateDir 'process.json'
$stdout = Join-Path $stateDir 'stdout.log'
$stderr = Join-Path $stateDir 'stderr.log'

function Get-ManagedProxy {
    if (-not (Test-Path -LiteralPath $stateFile)) { return }
    $state = Get-Content -LiteralPath $stateFile -Raw | ConvertFrom-Json
    $process = Get-Process -Id $state.ProcessId -ErrorAction SilentlyContinue
    # A recycled PID must never authorize stopping an unrelated process.
    if ($process -and $process.ProcessName -eq 'node' -and
        $process.StartTime.ToUniversalTime().Ticks -eq [long]$state.StartTicks) {
        return $process
    }
}

$managed = Get-ManagedProxy
if ($Action -eq 'Status') {
    if ($managed) { Write-Output "Chronix local proxy is running in the background (PID $($managed.Id))." }
    else { Write-Output 'No managed Chronix local proxy is running.' }
    return
}

if ($Action -eq 'Stop') {
    if ($managed) {
        Stop-Process -InputObject $managed
        $managed.WaitForExit()
        Write-Output 'Chronix local proxy stopped.'
    } else {
        Write-Output 'No managed Chronix local proxy to stop. Other processes were not stopped.'
    }
    if (Test-Path -LiteralPath $stateFile) { Remove-Item -LiteralPath $stateFile }
    return
}

if ($managed) {
    Write-Output "Chronix local proxy is already running (PID $($managed.Id))."
    return
}

New-Item -ItemType Directory -Path $stateDir -Force | Out-Null
$node = (Get-Command node.exe -ErrorAction Stop).Source
$process = Start-Process -FilePath $node -ArgumentList ('"' + $script + '"') `
    -WorkingDirectory $repo -WindowStyle Hidden -PassThru `
    -RedirectStandardOutput $stdout -RedirectStandardError $stderr

try {
    $ready = $false
    for ($attempt = 0; $attempt -lt 40; $attempt++) {
        Start-Sleep -Milliseconds 100
        $process.Refresh()
        if ($process.HasExited) { break }
        if ((Test-Path -LiteralPath $stdout) -and
            (Get-Content -LiteralPath $stdout -Raw -ErrorAction SilentlyContinue) -match 'Chronix local proxy:') {
            $ready = $true
            break
        }
    }
    if (-not $ready) {
        $details = Get-Content -LiteralPath $stderr -Raw -ErrorAction SilentlyContinue
        throw "Proxy failed to start. Stop the previous foreground proxy with Ctrl+C if port 80 is in use. $details"
    }
    @{
        ProcessId = $process.Id
        StartTicks = $process.StartTime.ToUniversalTime().Ticks
    } | ConvertTo-Json | Set-Content -LiteralPath $stateFile -Encoding UTF8
    Write-Output "Chronix local proxy started in the background (PID $($process.Id))."
    Write-Output 'DEV: http://chronix-dev/ | PROD: http://chronix/'
    Write-Output "Logs: $stateDir"
} catch {
    # Clean up only the child started by this invocation.
    if (-not $process.HasExited) { Stop-Process -InputObject $process }
    throw
}
