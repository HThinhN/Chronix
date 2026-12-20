param([switch]$Interactive)
$ErrorActionPreference = 'Stop'

function Invoke-Docker {
    & docker @args
    if ($LASTEXITCODE -ne 0) { throw "Docker command failed (exit $LASTEXITCODE)." }
}
function Assert-True($Condition, [string]$Message) {
    if (-not $Condition) { throw $Message }
}
function Request([string]$Url, [string]$Mode = '', [string]$Method = 'GET', [string]$Body = '') {
    # Force local DNS for named URLs; no Windows hosts changes required by automated checks.
    $curlArgs = @('--silent', '--show-error', '--noproxy', '*', '--http1.1', '--max-time', '25',
        '--resolve', 'chronix-dev:80:127.0.0.1', '--resolve', 'chronix:80:127.0.0.1',
        '--resolve', 'chronix-unknown:80:127.0.0.1', '--include', '--request', $Method)
    if ($Mode) { $curlArgs += @('--header', "X-Chronix-Environment: $Mode") }
    if ($Body) {
        $curlArgs += @('--header', 'Content-Type: application/json', '--data-binary', '@-')
        $lines = @($Body | & curl.exe @curlArgs $Url)
    } else { $lines = @(& curl.exe @curlArgs $Url) }
    if ($LASTEXITCODE -ne 0) { throw "HTTP request failed: $Url" }
    $raw = $lines -join "`n"
    $parts = $raw -split "\r?\n\r?\n", 2
    Assert-True ($parts.Count -eq 2 -and $parts[0] -match '^HTTP/1\.1 (\d{3})') "Invalid HTTP response: $Url"
    $status = [int]$Matches[1]
    $header = if ($parts[0] -match '(?im)^X-Chronix-Environment:\s*([^\r\n]+)') { $Matches[1].Trim() } else { '' }
    [pscustomobject]@{ Status = $status; Environment = $header; Body = $parts[1] }
}
function Test-Account([string]$Url, [string]$Mode, [string]$Name) {
    $response = Request "$Url/api/accounts" $Mode
    Assert-True ($response.Status -eq 200 -and $response.Environment -eq $Mode) "Incorrect API response: $Url"
    $accounts = @($response.Body | ConvertFrom-Json | ForEach-Object { $_ })
    Assert-True ($accounts.Count -eq 1 -and $accounts[0].name -eq $Name) "Cross-environment data or unexpected account: $Url"
}

Assert-True ((Invoke-Docker info --format '{{.OSType}}') -eq 'linux') 'Start Docker Desktop in Linux container mode.'
foreach ($port in @(80, 5173, 8082, 4173, 8080)) {
    # A bind probe also works if Get-NetTCPConnection is restricted.
    $listener = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback, $port)
    $listener.ExclusiveAddressUse = $true
    try { $listener.Start() } catch { throw "Port $port is in use. Stop the corresponding app yourself." } finally { $listener.Stop() }
}
$root = Split-Path -Parent $PSScriptRoot
$suffix = [guid]::NewGuid().ToString('N').Substring(0, 12)
$devNetwork = "chronix45-dev-$suffix"
$prodNetwork = "chronix45-prod-$suffix"
$networks = @()
$projects = @()
$envFiles = @()
$cleanupFailed = $false
$keys = @('CHRONIX_COMPOSE_ADMIN_PASSWORD','CHRONIX_COMPOSE_APP_PASSWORD','CHRONIX_DEV_INGRESS_NETWORK','CHRONIX_PROD_INGRESS_NETWORK')
$saved = @{}
foreach ($key in $keys) {
    $saved[$key] = [Environment]::GetEnvironmentVariable($key, 'Process')
    [Environment]::SetEnvironmentVariable($key, $null, 'Process')
}
$env:CHRONIX_DEV_INGRESS_NETWORK = $devNetwork
$env:CHRONIX_PROD_INGRESS_NETWORK = $prodNetwork
$gateway = @('compose','-p',"chronix45-gateway-$suffix",'-f',(Join-Path $root 'compose.gateway.yaml'))
$gatewayAttempted = $false
$stacks = @{}
try {
    foreach ($name in @($devNetwork, $prodNetwork)) {
        Invoke-Docker network create $name | Out-Null
        $networks += $name
    }
    $gatewayAttempted = $true
    Invoke-Docker @gateway up -d --wait --wait-timeout 90
    Assert-True ((Request 'http://chronix-unknown/').Status -eq 404) 'Unknown hostname must be rejected.'
    Assert-True ((Request 'http://chronix-dev/').Status -eq 502) 'Absent DEV must return 502.'
    Assert-True ((Request 'http://chronix/').Status -eq 502) 'Absent PROD must return 502.'
    Write-Host 'PASS: gateway starts before either stack and rejects unknown hosts.'

    foreach ($mode in @('dev','prod')) {
        $project = "chronix45-$mode-$suffix"
        $envFile = Join-Path $root ".env.compose.smoke-$mode-$suffix"
        [IO.File]::WriteAllLines($envFile, @(
            "CHRONIX_COMPOSE_ADMIN_PASSWORD=$([guid]::NewGuid().ToString('N'))",
            "CHRONIX_COMPOSE_APP_PASSWORD=$([guid]::NewGuid().ToString('N'))"
        ), [Text.UTF8Encoding]::new($false))
        $compose = @('compose','-p',$project,'--env-file',$envFile,'-f',(Join-Path $root 'compose.yaml'))
        if ($mode -eq 'prod') { $compose += @('-f',(Join-Path $root 'compose.prod.yaml')) }
        $compose += @('-f',(Join-Path $root "compose.$mode.ingress.yaml"))
        $projects += ,$compose
        $envFiles += $envFile
        $stacks[$mode] = $compose
        $hostUrl = if ($mode -eq 'dev') { 'http://chronix-dev' } else { 'http://chronix' }
        $direct = if ($mode -eq 'dev') { 'http://localhost:5173' } else { 'http://localhost:4173' }
        $api = if ($mode -eq 'dev') { 'http://127.0.0.1:8082' } else { 'http://127.0.0.1:8080' }
        $db = if ($mode -eq 'dev') { 'chronix_dev' } else { 'chronix' }
        $cfg = (Invoke-Docker @compose config --format json | Out-String) | ConvertFrom-Json
        Assert-True ($cfg.services.frontend.networks.ingress.aliases -contains "chronix-$mode-ui") 'Incorrect frontend alias.'
        Assert-True ($null -eq $cfg.services.backend.networks.ingress -and $null -eq $cfg.services.postgres.networks.ingress -and $null -eq $cfg.services.postgres.ports) 'Ingress must not access the DB/backend network.'
        Assert-True ($cfg.services.frontend.build.args.CHRONIX_API_ROUTING -eq 'same-origin') 'Frontend must use same-origin API routing.'
        Invoke-Docker @compose up --build -d --wait --wait-timeout 240
        $identity = (Invoke-RestMethod "$api/actuator/info").chronix
        Assert-True ($identity.environment -eq $mode -and $identity.database -eq $db -and $identity.user -eq "${db}_app") 'Wrong database identity; no test writes allowed.'
        # Gateway may have cached a missing DNS lookup before the stack started.
        Start-Sleep -Seconds 6
        foreach ($url in @($hostUrl,$direct)) {
            $page = Request "$url/"
            Assert-True ($page.Status -eq 200 -and $page.Body -match 'src="(/assets/[^"]+\.js)"') "Missing built page: $url"
            $asset = $Matches[1]
            Assert-True ((Request "$url$asset").Status -eq 200) "Missing JS asset: $url"
            $empty = Request "$url/api/accounts" $mode
            Assert-True ($empty.Status -eq 200 -and $empty.Environment -eq $mode -and $empty.Body.Trim() -eq '[]') 'Expected empty isolated API.'
            Assert-True ((Request "$url/api/accounts" $(if ($mode -eq 'dev') { 'prod' } else { 'dev' })).Status -eq 409) 'Wrong environment must return 409.'
            Assert-True ((Request "$url/actuator/info").Status -eq 404) 'Actuator must not be proxied.'
        }
        $name = "T45-$mode-$($suffix.Substring(0,6))"
        $created = Request "$hostUrl/api/accounts" $mode POST (@{name=$name;avatar='default'} | ConvertTo-Json -Compress)
        Assert-True ($created.Status -in @(200,201) -and ($created.Body | ConvertFrom-Json).name -eq $name) 'Gateway POST failed.'
        Test-Account $hostUrl $mode $name
        Test-Account $direct $mode $name
        Write-Host "PASS: $mode HTML, assets, API, header guard, POST and private diagnostics."
    }
    Test-Account 'http://chronix-dev' dev "T45-dev-$($suffix.Substring(0,6))"
    Test-Account 'http://chronix' prod "T45-prod-$($suffix.Substring(0,6))"
    $dev = $stacks['dev']
    Invoke-Docker @dev stop backend
    $unavailable = Request 'http://chronix-dev/api/accounts' dev
    Assert-True ($unavailable.Status -eq 502 -and $unavailable.Environment -eq 'dev') 'Unavailable DEV API must return 502 with its environment.'
    Test-Account 'http://chronix' prod "T45-prod-$($suffix.Substring(0,6))"
    Invoke-Docker @dev up -d --no-deps --force-recreate --wait --wait-timeout 150 backend
    Start-Sleep -Seconds 6
    Test-Account 'http://chronix-dev' dev "T45-dev-$($suffix.Substring(0,6))"
    Invoke-Docker @dev stop frontend
    Assert-True ((Request 'http://chronix-dev/').Status -eq 502) 'Stopped DEV frontend must not fall back to PROD.'
    Test-Account 'http://chronix' prod "T45-prod-$($suffix.Substring(0,6))"
    Invoke-Docker @dev up -d --no-deps --force-recreate --wait --wait-timeout 90 frontend
    Start-Sleep -Seconds 6
    Test-Account 'http://chronix-dev' dev "T45-dev-$($suffix.Substring(0,6))"
    Write-Host 'PASS: independent outage handling, Docker DNS recovery and retained data.'
    if ($Interactive) {
        Write-Host 'Open http://chronix-dev and http://chronix in private browser windows. Verify the distinct test profiles, tab labels, and same-origin API in Network.'
        Read-Host 'Press Enter to remove only these random disposable projects and networks' | Out-Null
    }
} finally {
    if ($gatewayAttempted) {
        & docker @gateway down
        if ($LASTEXITCODE -ne 0) { $cleanupFailed = $true; Write-Warning "Gateway cleanup failed: $($gateway[2])" }
    }
    for ($i = $projects.Count - 1; $i -ge 0; $i--) {
        $compose = $projects[$i]
        & docker @compose down --volumes --remove-orphans
        if ($LASTEXITCODE -ne 0) {
            $cleanupFailed = $true
            Write-Warning "Cleanup failed for $($compose[2]); preserved $($envFiles[$i]) and network names $devNetwork / $prodNetwork for retry."
        } else { Remove-Item -LiteralPath $envFiles[$i] }
    }
    foreach ($name in $networks) {
        & docker network rm $name | Out-Null
        if ($LASTEXITCODE -ne 0) { $cleanupFailed = $true; Write-Warning "Disposable network cleanup failed: $name" }
    }
    foreach ($key in $keys) { [Environment]::SetEnvironmentVariable($key, $saved[$key], 'Process') }
}
if ($cleanupFailed) { throw 'Smoke cleanup incomplete. See warnings.' }
Write-Host 'TECHR-45 gateway smoke checks passed.'
