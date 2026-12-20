# Daily lifecycle for the fixed local Compose stacks; no volume deletion.
$ErrorActionPreference = 'Stop'
. "$PSScriptRoot/backup-common.ps1"
. "$PSScriptRoot/recovery-common.ps1"

function Get-ChronixLifecyclePlan([ValidateSet('dev','prod')][string]$Mode) {
    $project = "chronix-$Mode"
    $envFile = Join-Path $ChronixRoot ".env.compose.$Mode"
    $compose = @('compose','-p',$project,'--project-directory',$ChronixRoot,'--env-file',$envFile,'-f',(Join-Path $ChronixRoot 'compose.yaml'))
    if ($Mode -eq 'prod') { $compose += @('-f',(Join-Path $ChronixRoot 'compose.prod.yaml')) }
    $compose += @('-f',(Join-Path $ChronixRoot "compose.$Mode.ingress.yaml"))
    $url = if ($Mode -eq 'dev') { 'http://chronix-dev/' } else { 'http://chronix/' }
    $direct = if ($Mode -eq 'dev') { 'http://localhost:5173/' } else { 'http://localhost:4173/' }
    $api = if ($Mode -eq 'dev') { 'http://127.0.0.1:8082' } else { 'http://127.0.0.1:8080' }
    return @{Project=$project; EnvFile=$envFile; Compose=$compose; Url=$url; Direct=$direct; Api=$api}
}

function Assert-ChronixReleaseBranch([string]$Mode, [string]$Branch) {
    if ($Mode -eq 'prod' -and $Branch -cne 'main') {
        throw 'PROD startup requires the approved main release. Use start-dev.ps1 for development.'
    }
}

function Assert-ChronixLifecycleEnvironment([string]$EnvFile) {
    Assert-NoComposePasswordOverrides
    foreach ($key in @('CHRONIX_DEV_INGRESS_NETWORK','CHRONIX_PROD_INGRESS_NETWORK')) {
        if ([Environment]::GetEnvironmentVariable($key,'Process')) { throw "Clear process variable $key first." }
        foreach ($file in @($EnvFile, (Join-Path $ChronixRoot '.env'))) {
            if ((Test-Path -LiteralPath $file) -and (Select-String -LiteralPath $file -Pattern "^\s*(?:export\s+)?$key\s*=" -Quiet)) {
                throw "Remove the $key override in the local env file before starting the fixed ingress networks."
            }
        }
    }
}

function Invoke-ChronixProdPreBuildBackup {
    # Only the fixed existing PROD stack can be backed up by this upgrade path.
    $project = 'chronix-prod'
    $volume = 'chronix-prod_postgres_prod_data'
    $volumes = @(Invoke-ChronixDocker volume ls --format '{{.Name}}')
    $ids = @(Invoke-ChronixDocker ps -a --filter "label=com.docker.compose.project=$project" --filter 'label=com.docker.compose.service=postgres' --format '{{.ID}}')
    if ($volumes -cnotcontains $volume) {
        $projectIds = @(Invoke-ChronixDocker ps -a --filter "label=com.docker.compose.project=$project" --format '{{.ID}}')
        if ($ids.Count -ne 0 -or $projectIds.Count -ne 0) { throw 'PROD containers exist but the expected database volume is missing. Refusing upgrade.' }
        Write-Host 'First PROD startup: no existing PROD containers or database volume; no database to back up.'
        return
    }
    if ($ids.Count -ne 1) { throw 'Existing PROD database volume requires exactly one existing PostgreSQL container. Recover the original stack before upgrading.' }
    $id = $ids[0]
    $mountJson = Invoke-ChronixDocker inspect --format '{{json .Mounts}}' $id
    Assert-ChronixDatabaseMount $mountJson $project prod
    $state = Invoke-ChronixDocker inspect --format '{{.State.Status}}' $id
    if ($state -in @('created','exited')) {
        # Start the old database container without Compose recreation or new images.
        Write-Host 'Starting existing PROD PostgreSQL for backup...'
        Invoke-ChronixDocker start $id | Out-Host
    } elseif ($state -ne 'running') { throw "Unexpected PROD PostgreSQL state: $state. Refusing upgrade." }
    $deadline = [DateTime]::UtcNow.AddSeconds(180)
    do {
        $health = Invoke-ChronixDocker inspect --format '{{.State.Health.Status}}' $id
        if ($health -eq 'healthy') { break }
        if ($health -ne 'starting') { throw "PROD PostgreSQL is not healthy ($health). Refusing upgrade." }
        if ((Invoke-ChronixDocker inspect --format '{{.State.Status}}' $id) -ne 'running') { throw 'PROD PostgreSQL stopped before backup. Refusing upgrade.' }
        Start-Sleep -Seconds 2
    } while ([DateTime]::UtcNow -lt $deadline)
    if ($health -ne 'healthy') { throw 'Timed out waiting for PROD PostgreSQL. Refusing upgrade.' }
    Write-Host 'Backing up PROD before build...'
    $backup = New-ChronixBackup $project prod (Join-Path $ChronixRoot '.backups')
    Read-ChronixBackup $backup prod | Out-Null
    Write-Host "Verified PROD backup: $backup"
    Write-Host 'Contains private data. Keep an independent protected copy.'
}

function Invoke-ChronixLifecycle([ValidateSet('dev','prod')][string]$Mode, [ValidateSet('Start','Stop')][string]$Action, [switch]$Build) {
    $plan = Get-ChronixLifecyclePlan $Mode
    if ($Action -eq 'Start' -and $Mode -eq 'prod') {
        $branch = & git -C $ChronixRoot branch --show-current
        if ($LASTEXITCODE -ne 0) { throw 'Could not verify the PROD release branch.' }
        Assert-ChronixReleaseBranch $Mode $branch
    }
    if (-not (Test-Path -LiteralPath $plan.EnvFile -PathType Leaf)) {
        throw "Missing .env.compose.$Mode. If the volume already exists, recover its original credentials. For a new stack only, follow the first-time password setup in TECHR_44_DOCKER_COMPOSE.md."
    }
    Assert-ChronixLifecycleEnvironment $plan.EnvFile
    Assert-LocalDocker
    $compose = $plan.Compose
    if ($Action -eq 'Stop') {
        # Preserve the containers, data volumes and shared gateway.
        Invoke-ChronixDocker @compose stop | Out-Host
        Write-Host "$($plan.Project) stopped. Data and shared gateway retained."
        return
    }
    if ($Mode -eq 'prod' -and $Build) {
        # Any error aborts before Compose can build/recreate the application.
        Invoke-ChronixProdPreBuildBackup
    }
    & "$PSScriptRoot/setup-ingress-networks.ps1" | Out-Host
    $up = @('up','-d','--wait','--wait-timeout','240')
    if ($Build) {
        $up += '--build'
    }
    Invoke-ChronixDocker @compose @up | Out-Host
    $identity = Get-ChronixIdentity $Mode
    $actual = (Invoke-RestMethod "$($plan.Api)/actuator/info" -TimeoutSec 15).chronix
    if ($actual.environment -cne $Mode -or $actual.database -cne $identity.Database -or $actual.user -cne $identity.Role) {
        throw 'Unexpected backend identity. Check the selected environment.'
    }
    # Replace only the managed legacy Node proxy; never stop unknown port owners.
    & "$PSScriptRoot/local-proxy.ps1" -Action Stop | Out-Host
    $gateway = @('compose','-p','chronix-gateway','--project-directory',$ChronixRoot,'-f',(Join-Path $ChronixRoot 'compose.gateway.yaml'))
    Invoke-ChronixDocker @gateway up -d --wait --wait-timeout 90 | Out-Host
    $hostName = ([uri]$plan.Url).Host
    & curl.exe --noproxy '*' --resolve "${hostName}:80:127.0.0.1" --fail --silent --show-error --retry 5 --retry-delay 2 --max-time 15 --output NUL $plan.Url
    if ($LASTEXITCODE -ne 0) { throw "Gateway could not reach $($plan.Project). Direct URL: $($plan.Direct)" }
    Write-Host "$($plan.Project) is ready: $($plan.Url)"
    Write-Host "Direct URL: $($plan.Direct)"
    try {
        $addresses = @([System.Net.Dns]::GetHostAddresses($hostName))
        if ($addresses.Count -eq 0 -or @($addresses | Where-Object { $_.IPAddressToString -cne '127.0.0.1' }).Count -gt 0) {
            Write-Warning 'Check the one-time Windows hosts mapping to 127.0.0.1 (TECHR-42), or use the direct URL.'
        }
    } catch { Write-Warning 'Short hostname not resolved. Check Windows hosts (TECHR-42), or use the direct URL.' }
}
