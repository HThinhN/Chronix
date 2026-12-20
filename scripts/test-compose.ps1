param([switch]$Interactive)

$ErrorActionPreference = 'Stop'
if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    throw 'Docker CLI is missing. Start Docker Desktop and run docker version.'
}
function Invoke-Docker {
    & docker @args
    if ($LASTEXITCODE -ne 0) { throw "Docker failed (exit $LASTEXITCODE)." }
}
function Assert-True($Condition, [string]$Message) {
    if (-not $Condition) { throw $Message }
}

Assert-True ((Invoke-Docker info --format '{{.OSType}}') -eq 'linux') 'Use Linux containers.'
Invoke-Docker compose version
$root = Split-Path -Parent $PSScriptRoot
$suffix = [guid]::NewGuid().ToString('N').Substring(0, 16)
# Explicit random project names protect persistent DEV/PROD volumes.
$projects = @()
$secretFiles = @()
$cleanupFailed = $false
$keys = @('CHRONIX_COMPOSE_ADMIN_PASSWORD', 'CHRONIX_COMPOSE_APP_PASSWORD')
$saved = @{}
foreach ($key in $keys) {
    $saved[$key] = [Environment]::GetEnvironmentVariable($key, 'Process')
    [Environment]::SetEnvironmentVariable($key, $null, 'Process')
}
$devApi = 'http://127.0.0.1:8082'
$prodApi = 'http://127.0.0.1:8080'

function Test-Stack([string]$Mode, [string]$Database, [string]$Role, [int]$ApiPort, [int]$UiPort) {
    $project = "chronix44-$Mode-$suffix"
    $envFile = Join-Path $root ".env.compose.smoke-$Mode-$suffix"
    [IO.File]::WriteAllLines($envFile, @(
        "CHRONIX_COMPOSE_ADMIN_PASSWORD=$([guid]::NewGuid().ToString('N'))$([guid]::NewGuid().ToString('N'))",
        "CHRONIX_COMPOSE_APP_PASSWORD=$([guid]::NewGuid().ToString('N'))$([guid]::NewGuid().ToString('N'))"
    ), [Text.UTF8Encoding]::new($false))
    $compose = @('compose', '-p', $project, '--env-file', $envFile, '-f', (Join-Path $root 'compose.yaml'))
    if ($Mode -eq 'prod') { $compose += @('-f', (Join-Path $root 'compose.prod.yaml')) }

    Invoke-Docker @compose config --quiet
    $config = (Invoke-Docker @compose config --format json | Out-String) | ConvertFrom-Json
    Assert-True ($null -eq $config.services.postgres.ports) 'PostgreSQL must not publish any port.'
    Assert-True ($config.networks.database.internal -eq $true) 'Database network must be internal.'
    Assert-True ($config.services.frontend.networks.PSObject.Properties.Name -notcontains 'database') 'Frontend must not join DB network.'
    foreach ($pair in @(@('frontend', $UiPort), @('backend', $ApiPort))) {
        $ports = @($config.services.($pair[0]).ports)
        Assert-True ($ports.Count -eq 1 -and $ports[0].host_ip -eq '127.0.0.1' -and [int]$ports[0].published -eq $pair[1]) "Unexpected published port for $($pair[0])."
    }

    Invoke-Docker @compose up --build -d --wait --wait-timeout 180
    $api = "http://127.0.0.1:$ApiPort"
    $ui = "http://localhost:$UiPort"
    $headers = @{'X-Chronix-Environment' = $Mode}
    function Test-Identity {
        $identity = (Invoke-RestMethod "$api/actuator/info" -TimeoutSec 10).chronix
        Assert-True ($identity.environment -eq $Mode -and $identity.database -eq $Database -and $identity.user -eq $Role) 'Incorrect database identity; no mutations allowed.'
        Assert-True ((Invoke-RestMethod "$api/actuator/health" -TimeoutSec 10).status -eq 'UP') 'Backend is unhealthy.'
    }
    Test-Identity
    $privileges = Invoke-Docker @compose exec -T postgres psql -X -U postgres -d postgres -Atqc "SELECT rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication FROM pg_roles WHERE rolname='$Role'"
    Assert-True ($privileges -eq 'f') 'Application role has unexpected admin privileges.'
    $migrations = Invoke-Docker @compose exec -T postgres psql -X -U postgres -d $Database -Atqc "SELECT count(*) FROM flyway_schema_history WHERE success AND version IN ('1','2','3')"
    Assert-True ($migrations -eq '3') 'Expected Flyway migrations V1 through V3.'
    $page = Invoke-WebRequest $ui -UseBasicParsing -TimeoutSec 10
    Assert-True ($page.Content -match '<div id="root">' -and $page.Content -match 'src="(/assets/[^"]+\.js)"') 'Built React entry point missing.'
    $asset = $Matches[1]
    Assert-True ((Invoke-WebRequest "$ui$asset" -UseBasicParsing -TimeoutSec 10).StatusCode -eq 200) 'Built JS missing.'
    $accountList = Invoke-WebRequest "$api/api/accounts" -UseBasicParsing -Headers $headers -TimeoutSec 10
    Assert-True ($accountList.Content.Trim() -eq '[]') 'Expected empty disposable database.'
    Assert-True ($accountList.Headers['X-Chronix-Environment'] -eq $Mode) 'Wrong response environment header.'

    $other = if ($Mode -eq 'dev') { 'prod' } else { 'dev' }
    $rejected = $false
    try {
        Invoke-WebRequest "$api/api/accounts" -UseBasicParsing -Headers @{'X-Chronix-Environment' = $other} -TimeoutSec 10 | Out-Null
    } catch {
        if ($_.Exception.Response -and [int]$_.Exception.Response.StatusCode -eq 409) { $rejected = $true } else { throw }
    }
    Assert-True $rejected 'Expected HTTP 409 for a mismatched environment.'
    $name = "T44-$Mode-$($suffix.Substring(0,6))"
    $created = Invoke-RestMethod "$api/api/accounts" -Method Post -Headers $headers -ContentType 'application/json' -Body (@{name=$name; avatar='default'} | ConvertTo-Json -Compress) -TimeoutSec 10
    Assert-True ($created.name -eq $name -and $created.status -eq 'ACTIVE') 'Registration failed.'

    # Normal down removes containers, not the named volume.
    Invoke-Docker @compose down
    Invoke-Docker volume inspect "${project}_postgres_${Mode}_data" --format '{{.Name}}' | Out-Null
    Invoke-Docker @compose up -d --wait --wait-timeout 180
    Test-Identity
    $restored = Invoke-RestMethod "$api/api/accounts/$($created.id)" -Headers $headers -TimeoutSec 10
    Assert-True ($restored.name -eq $name -and $restored.id -eq $created.id -and $restored.status -eq 'ACTIVE') 'Account did not survive container recreation.'
    Write-Host "PASS: $Mode topology, migrations, least-privilege role, HTTP, environment guard and persistence."
}

try {
    $emptyEnv = Join-Path $root ".env.compose.smoke-empty-$suffix"
    try {
        [IO.File]::WriteAllLines($emptyEnv, @('CHRONIX_COMPOSE_ADMIN_PASSWORD=', 'CHRONIX_COMPOSE_APP_PASSWORD='), [Text.UTF8Encoding]::new($false))
        # Native stderr can become a PowerShell error record in Windows PowerShell.
        $previousPreference = $ErrorActionPreference
        $ErrorActionPreference = 'Continue'
        try {
            & docker compose -p "chronix44-empty-$suffix" --env-file $emptyEnv -f (Join-Path $root 'compose.yaml') config --quiet 2>$null
            $missingSecretExit = $LASTEXITCODE
        } finally { $ErrorActionPreference = $previousPreference }
        Assert-True ($missingSecretExit -ne 0) 'Compose accepted missing credentials.'
        Write-Host 'PASS: missing credentials rejected before startup.'
    } finally {
        if (Test-Path -LiteralPath $emptyEnv) { Remove-Item -LiteralPath $emptyEnv }
    }
    foreach ($port in @(5173, 8082, 4173, 8080)) {
        if (Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue) {
            throw "Port $port is in use. Stop the corresponding app yourself before testing."
        }
    }
    foreach ($mode in @('dev', 'prod')) {
        $project = "chronix44-$mode-$suffix"
        $envFile = Join-Path $root ".env.compose.smoke-$mode-$suffix"
        $compose = @('compose', '-p', $project, '--env-file', $envFile, '-f', (Join-Path $root 'compose.yaml'))
        if ($mode -eq 'prod') { $compose += @('-f', (Join-Path $root 'compose.prod.yaml')) }
        $projects += ,$compose
        $secretFiles += $envFile
        if ($mode -eq 'dev') { Test-Stack dev chronix_dev chronix_dev_app 8082 5173 }
        else { Test-Stack prod chronix chronix_app 8080 4173 }
    }
    # Both fresh stacks are running; each has only its own registration.
    foreach ($mode in @('dev', 'prod')) {
        $api = if ($mode -eq 'dev') { $devApi } else { $prodApi }
        $accounts = @((Invoke-RestMethod "$api/api/accounts" -Headers @{'X-Chronix-Environment'=$mode}) | ForEach-Object { $_ })
        Assert-True ($accounts.Count -eq 1 -and $accounts[0].name -eq "T44-$mode-$($suffix.Substring(0,6))") 'DEV and PROD-shaped data are not isolated.'
    }
    Write-Host 'PASS: separate DEV and disposable PROD-shaped data.'
    if ($Interactive) {
        Write-Host 'Open http://localhost:5173 and http://localhost:4173 in private windows. Each has its own disposable profile.'
        Read-Host 'Press Enter to remove only these random smoke stacks and their volumes' | Out-Null
    }
} finally {
    for ($i = $projects.Count - 1; $i -ge 0; $i--) {
        $compose = $projects[$i]
        if (Test-Path -LiteralPath $secretFiles[$i]) {
            & docker @compose down --volumes --remove-orphans
            if ($LASTEXITCODE -ne 0) {
                $cleanupFailed = $true
                Write-Warning "Cleanup failed for $($compose[2]); preserved $($secretFiles[$i]) for retry."
                continue
            }
            Remove-Item -LiteralPath $secretFiles[$i]
        }
    }
    foreach ($key in $keys) { [Environment]::SetEnvironmentVariable($key, $saved[$key], 'Process') }
}
if ($cleanupFailed) { throw 'Smoke cleanup incomplete. See the project-specific warnings.' }
Write-Host 'TECHR-44 Compose smoke checks passed.'
