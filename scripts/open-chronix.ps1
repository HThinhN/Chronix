param(
    [ValidateSet('dev','prod')][string]$Environment = 'dev',
    [ValidateSet('Start','Stop')][string]$Action = 'Start',
    [switch]$PauseOnError
)
$ErrorActionPreference = 'Stop'
. "$PSScriptRoot/lifecycle-common.ps1"

function Get-DockerEngineType {
    # Docker emits stderr while starting; return null until the engine is ready.
    $ErrorActionPreference = 'SilentlyContinue'
    $result = & docker info --format '{{.OSType}}' 2>$null
    if ($LASTEXITCODE -eq 0) { return ($result | Select-Object -Last 1) }
}

function Wait-ChronixDocker {
    if ($env:DOCKER_HOST -or $env:DOCKER_CONTEXT) { throw 'Clear Docker host/context overrides before opening Chronix.' }
    $docker = Get-Command docker.exe -ErrorAction Stop
    $endpoint = & docker context inspect --format '{{.Endpoints.docker.Host}}'
    if ($LASTEXITCODE -ne 0 -or $endpoint -notmatch '^npipe://') { throw 'Select the local Docker Desktop context first.' }
    $engine = Get-DockerEngineType
    if ($engine -eq 'linux') { return }
    if ($engine) { throw 'Switch Docker Desktop to Linux containers.' }
    if (-not (Get-Process -Name 'Docker Desktop' -ErrorAction SilentlyContinue)) {
        $installRoot = Split-Path -Parent (Split-Path -Parent (Split-Path -Parent $docker.Source))
        $candidates = @(
            (Join-Path $installRoot 'Docker Desktop.exe'),
            (Join-Path $env:LOCALAPPDATA 'Programs\DockerDesktop\Docker Desktop.exe'),
            (Join-Path $env:ProgramFiles 'Docker\Docker\Docker Desktop.exe')
        )
        $desktop = $candidates | Where-Object { Test-Path -LiteralPath $_ -PathType Leaf } | Select-Object -First 1
        if (-not $desktop) { throw 'Docker Desktop executable not found. Start Docker Desktop manually and try again.' }
        Write-Host 'Starting Docker Desktop...'
        Start-Process -FilePath $desktop -WindowStyle Hidden
    }
    Write-Host 'Waiting for Docker Linux Engine (up to 180 seconds)...'
    $deadline = [DateTime]::UtcNow.AddSeconds(180)
    do {
        Start-Sleep -Seconds 2
        $engine = Get-DockerEngineType
        if ($engine -eq 'linux') { return }
        if ($engine) { throw 'Switch Docker Desktop to Linux containers.' }
    } while ([DateTime]::UtcNow -lt $deadline)
    throw 'Docker Linux Engine is not ready. Open Docker Desktop, resolve its startup issue and try again.'
}

$mutex = [System.Threading.Mutex]::new($false, 'Local\ChronixDesktopLauncher')
$locked = $false
$failed = $false
try {
    $locked = $mutex.WaitOne(0)
    if (-not $locked) { throw 'Another Chronix shortcut is running. Wait for it to finish and try again.' }
    if ($Action -eq 'Stop') {
        # Never launch Docker Desktop or open a browser when stopping.
        # The existing stop wrapper targets only the corresponding Compose stack.
        Write-Host "Stopping Chronix $Environment..."
        & "$PSScriptRoot/stop-$Environment.ps1"
        return
    }
    $plan = Get-ChronixLifecyclePlan $Environment
    # Refuse invalid PROD releases or missing credentials before starting Docker.
    if ($Environment -eq 'prod') {
        $branch = & git -C $ChronixRoot branch --show-current
        if ($LASTEXITCODE -ne 0) { throw 'Could not verify the PROD release branch.' }
        Assert-ChronixReleaseBranch $Environment $branch
    }
    if (-not (Test-Path -LiteralPath $plan.EnvFile -PathType Leaf)) { throw "Missing .env.compose.$Environment. Follow TECHR-44 credential setup; never replace credentials for existing volumes." }
    Assert-ChronixLifecycleEnvironment $plan.EnvFile
    Wait-ChronixDocker
    # Both shortcuts build the current checkout. PROD backs up before building.
    & "$PSScriptRoot/start-$Environment.ps1" -Build

    # Do not open a non-local or unresolved short hostname.
    $url = $plan.Direct
    try {
        $addresses = @([System.Net.Dns]::GetHostAddresses(([uri]$plan.Url).Host))
        if ($addresses.Count -gt 0 -and @($addresses | Where-Object { $_.IPAddressToString -cne '127.0.0.1' }).Count -eq 0) {
            $url = $plan.Url
        }
    } catch { Write-Warning 'Short hostname not configured; using the direct local URL.' }
    Write-Host "Opening $url"
    Start-Process -FilePath $url
} catch {
    $failed = $true
    Write-Host "Chronix could not $($Action.ToLowerInvariant()): $($_.Exception.Message)" -ForegroundColor Red
} finally {
    if ($locked) { $mutex.ReleaseMutex() }
    $mutex.Dispose()
}
if ($failed) {
    if ($PauseOnError) { Read-Host 'Press Enter to close' | Out-Null }
    exit 1
}
