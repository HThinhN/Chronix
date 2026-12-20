param([switch]$Interactive)

$ErrorActionPreference = 'Stop'
if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    throw 'Docker CLI is missing. Install/start Docker Desktop, then run docker version.'
}

function Invoke-Docker {
    & docker @args
    if ($LASTEXITCODE -ne 0) { throw "Docker command failed (exit $LASTEXITCODE)." }
}

function Wait-For([scriptblock]$Check, [string]$Description) {
    $deadline = (Get-Date).AddSeconds(120)
    do {
        try { if (& $Check) { return } } catch { }
        Start-Sleep -Seconds 2
    } while ((Get-Date) -lt $deadline)
    throw "Timed out waiting for $Description."
}

Invoke-Docker info --format '{{.OSType}}' | ForEach-Object {
    if ($_ -ne 'linux') { throw 'Switch Docker to Linux containers.' }
}

# Existing local apps must remain untouched. Fail rather than reuse their ports.
foreach ($port in @(5173, 8082)) {
    if (Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue) {
        throw "Port $port is already in use. Stop the corresponding native DEV app yourself."
    }
}

$root = Split-Path -Parent $PSScriptRoot
$suffix = [guid]::NewGuid().ToString('N').Substring(0, 12)
$network = "chronix43-$suffix"
$db = "chronix43-db-$suffix"
$backend = "chronix43-api-$suffix"
$frontend = "chronix43-ui-$suffix"
$wrong = "chronix43-wrong-$suffix"
$adminPassword = [guid]::NewGuid().ToString('N')
$appPassword = [guid]::NewGuid().ToString('N')
$backendUrl = 'http://127.0.0.1:8082'
$frontendUrl = 'http://localhost:5173'
$networkCreated = $false

try {
    Invoke-Docker build -t chronix-backend:techr43 (Join-Path $root 'backend')
    Invoke-Docker build -t chronix-frontend:techr43-dev (Join-Path $root 'frontend')
    Invoke-Docker build -t chronix-frontend:techr43-prod --build-arg CHRONIX_MODE=production (Join-Path $root 'frontend')
    Invoke-Docker build -t chronix-frontend:techr43-e2e --build-arg CHRONIX_MODE=e2e (Join-Path $root 'frontend')
    Invoke-Docker network create $network | Out-Null
    $networkCreated = $true

    # Disposable PostgreSQL, no host port and no bind mount of native data.
    Invoke-Docker run -d --name $db --network $network --env "POSTGRES_PASSWORD=$adminPassword" postgres:18 | Out-Null
    Wait-For {
        & docker exec $db pg_isready -h 127.0.0.1 -U postgres -d postgres 2>$null | Out-Null
        $LASTEXITCODE -eq 0
    } 'disposable PostgreSQL'
    Invoke-Docker exec $db psql -U postgres -d postgres -v ON_ERROR_STOP=1 -c "CREATE ROLE chronix_dev_app LOGIN PASSWORD '$appPassword';"
    Invoke-Docker exec $db psql -U postgres -d postgres -v ON_ERROR_STOP=1 -c 'CREATE DATABASE chronix_dev OWNER chronix_dev_app;'

    Invoke-Docker run -d --name $backend --network $network -p 127.0.0.1:8082:8082 `
        --env SPRING_PROFILES_ACTIVE=dev --env "SPRING_DATASOURCE_URL=jdbc:postgresql://${db}:5432/chronix_dev" `
        --env "CHRONIX_DEV_PASSWORD=$appPassword" chronix-backend:techr43 | Out-Null
    Wait-For { (Invoke-RestMethod "$backendUrl/actuator/health" -TimeoutSec 3).status -eq 'UP' } 'backend health'
    $identity = (Invoke-RestMethod "$backendUrl/actuator/info").chronix
    if ($identity.environment -ne 'dev' -or $identity.database -ne 'chronix_dev' -or $identity.user -ne 'chronix_dev_app') {
        throw 'Unexpected backend database identity.'
    }
    Write-Host 'PASS: backend health and DEV database identity'

    $accounts = Invoke-WebRequest "$backendUrl/api/accounts" -UseBasicParsing -Headers @{'X-Chronix-Environment'='dev'}
    if ($accounts.Content.Trim() -ne '[]' -or $accounts.Headers['X-Chronix-Environment'] -ne 'dev') {
        throw 'Expected empty disposable database and DEV API response header.'
    }
    $mismatch = $false
    try {
        Invoke-WebRequest "$backendUrl/api/accounts" -UseBasicParsing -Headers @{'X-Chronix-Environment'='prod'} | Out-Null
    } catch {
        if ($_.Exception.Response -and [int]$_.Exception.Response.StatusCode -eq 409) { $mismatch = $true } else { throw }
    }
    if (-not $mismatch) { throw 'Expected HTTP 409 from wrong environment header.' }
    Write-Host 'PASS: DEV API and mismatched environment rejection'

    Invoke-Docker run -d --name $frontend -p 127.0.0.1:5173:8080 chronix-frontend:techr43-dev | Out-Null
    Wait-For { (Invoke-WebRequest $frontendUrl -UseBasicParsing -TimeoutSec 3).StatusCode -eq 200 } 'frontend HTTP response'
    $page = Invoke-WebRequest $frontendUrl -UseBasicParsing
    if ($page.Content -notmatch '<div id="root">' -or $page.Content -notmatch 'src="(/assets/[^"]+\.js)"') {
        throw 'Frontend did not serve the built React entry point.'
    }
    $asset = $Matches[1]
    if ((Invoke-WebRequest "$frontendUrl$asset" -UseBasicParsing).StatusCode -ne 200) { throw 'Built JS asset is unavailable.' }
    Write-Host 'PASS: static frontend HTML and JS asset'

    # Same disposable server/role, intentionally wrong database. No host port.
    Invoke-Docker run -d --name $wrong --network $network `
        --env SPRING_PROFILES_ACTIVE=dev --env "SPRING_DATASOURCE_URL=jdbc:postgresql://${db}:5432/postgres" `
        --env "CHRONIX_DEV_PASSWORD=$appPassword" chronix-backend:techr43 | Out-Null
    Wait-For { (Invoke-Docker inspect --format '{{.State.Status}}' $wrong) -eq 'exited' } 'wrong-database startup refusal'
    $wrongLog = (& docker logs $wrong 2>&1 | Out-String)
    if ((Invoke-Docker inspect --format '{{.State.ExitCode}}' $wrong) -eq '0' -or $wrongLog -notmatch 'Database identity mismatch') {
        throw 'Expected startup refusal due to database identity mismatch.'
    }
    Write-Host 'PASS: wrong database rejected before migration'

    if ($Interactive) {
        Write-Host "Open $frontendUrl in a private window. Use only the disposable DEV data."
        Read-Host 'Press Enter after manual browser checks to remove all temporary containers and their data' | Out-Null
    }
    Write-Host 'TECHR-43 container smoke checks passed.'
} catch {
    foreach ($name in @($backend, $frontend, $wrong)) {
        & docker logs --tail 60 $name 2>$null
    }
    throw
} finally {
    if ($networkCreated) {
        # Only exact randomly generated names belonging to this invocation.
        $existingNames = & docker ps -a --format '{{.Names}}'
        foreach ($name in @($wrong, $frontend, $backend, $db)) {
            if ($name -notin $existingNames) { continue }
            & docker rm -f -v $name 2>$null | Out-Null
        }
        & docker network rm $network | Out-Null
    }
}
