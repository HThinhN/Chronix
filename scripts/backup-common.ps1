# Shared backup/recovery helpers. Dot-sourced by the public scripts and smoke test.
$ErrorActionPreference = 'Stop'
$script:ChronixRoot = Split-Path -Parent $PSScriptRoot

function Invoke-ChronixDocker {
    & docker @args
    if ($LASTEXITCODE -ne 0) {
        $caller = Get-PSCallStack | Select-Object -Skip 1 -First 1
        throw "Docker $($args[0]) command failed (exit $LASTEXITCODE) at $($caller.Location). Check the Docker error above."
    }
}

function Get-ChronixIdentity([string]$Mode) {
    if ($Mode -eq 'dev') { return @{Database='chronix_dev'; Role='chronix_dev_app'} }
    if ($Mode -eq 'prod') { return @{Database='chronix'; Role='chronix_app'} }
    throw 'Unexpected environment.'
}

function Assert-LocalDocker {
    if ($env:DOCKER_HOST -or $env:DOCKER_CONTEXT) { throw 'Clear Docker host/context overrides before running recovery commands.' }
    $endpoint = Invoke-ChronixDocker context inspect --format '{{.Endpoints.docker.Host}}'
    if ($endpoint -notmatch '^(npipe|unix)://') { throw 'A local Docker context is required.' }
    if ((Invoke-ChronixDocker info --format '{{.OSType}}') -ne 'linux') { throw 'Use Linux containers.' }
}

function Get-ChronixPostgres([string]$Project, [string]$Mode) {
    if ($Project -ne "chronix-$Mode" -and $Project -notmatch '^chronix46-(source|recovery)-[a-f0-9]{32}$') {
        throw 'Unexpected Compose project.'
    }
    $ids = @(Invoke-ChronixDocker ps --filter "label=com.docker.compose.project=$Project" --filter 'label=com.docker.compose.service=postgres' --format '{{.ID}}')
    if ($ids.Count -ne 1) { throw "Expected one running PostgreSQL container in $Project." }
    $id = $ids[0]
    # Parse JSON instead of passing quoted Go template expressions through Windows PowerShell.
    $mountJson = Invoke-ChronixDocker inspect --format '{{json .Mounts}}' $id
    Assert-ChronixDatabaseMount $mountJson $Project $Mode
    if ((Invoke-ChronixDocker inspect --format '{{.State.Health.Status}}' $id) -ne 'healthy') { throw 'PostgreSQL is not healthy.' }
    $identity = Get-ChronixIdentity $Mode
    $actual = Invoke-ChronixDocker exec $id psql -X -U $identity.Role -d $identity.Database -Atqc "SELECT current_database() || '/' || current_user || '/' || (current_setting('server_version_num')::int / 10000)"
    if ($actual -ne "$($identity.Database)/$($identity.Role)/18") { throw 'Unexpected database, application role or PostgreSQL major version.' }
    return $id
}

function Assert-ChronixDatabaseMount([string]$MountJson, [string]$Project, [string]$Mode) {
    $mounts = @((ConvertFrom-Json -InputObject $MountJson) | Where-Object { $_.Destination -ceq '/var/lib/postgresql' })
    if ($mounts.Count -ne 1 -or $mounts[0].Type -cne 'volume' -or $mounts[0].Name -cne "${Project}_postgres_${Mode}_data") {
        throw 'Unexpected database volume; refusing operation.'
    }
}

function New-ChronixBackup([string]$Project, [string]$Mode, [string]$Destination) {
    $id = Get-ChronixPostgres $Project $Mode
    $identity = Get-ChronixIdentity $Mode
    $migrations = Invoke-ChronixDocker exec $id psql -X -U $identity.Role -d $identity.Database -Atqc "SELECT count(*) FROM flyway_schema_history WHERE success"
    if ([int]$migrations -lt 2) { throw 'Expected initialized Chronix schema.' }
    $token = [guid]::NewGuid().ToString('N')
    $base = [IO.Path]::GetFullPath($Destination)
    [IO.Directory]::CreateDirectory($base) | Out-Null
    $name = "chronix-$Mode-$([DateTime]::UtcNow.ToString('yyyyMMddTHHmmssZ'))-$token"
    $partial = Join-Path $base "$name.partial"
    $final = Join-Path $base $name
    [IO.Directory]::CreateDirectory($partial) | Out-Null
    $remote = "/tmp/chronix-$token.dump"
    try {
        # Custom-format binary is written inside PostgreSQL, then copied byte-for-byte.
        Invoke-ChronixDocker exec $id pg_dump -U $identity.Role -d $identity.Database -Fc --no-owner --no-privileges -f $remote | Out-Null
        Invoke-ChronixDocker exec $id pg_restore --list $remote | Out-Null
        $dump = Join-Path $partial 'database.dump'
        Invoke-ChronixDocker cp "${id}:$remote" $dump | Out-Null
        if ((Get-Item -LiteralPath $dump).Length -le 0) { throw 'Backup file is empty.' }
        $manifest = [ordered]@{
            formatVersion=1; environment=$Mode; database=$identity.Database; role=$identity.Role
            postgresMajor=18; createdUtc=[DateTime]::UtcNow.ToString('o')
            sha256=(Get-FileHash -LiteralPath $dump -Algorithm SHA256).Hash
            bytes=(Get-Item -LiteralPath $dump).Length
        }
        $manifest | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $partial 'manifest.json') -Encoding UTF8
        [IO.Directory]::Move($partial, $final)
        return $final
    } finally {
        # Only the uniquely named temporary file created by this invocation.
        & docker exec $id rm -f -- $remote | Out-Null
        if ($LASTEXITCODE -ne 0) { Write-Warning "Could not remove temporary dump $remote in $id." }
        if (Test-Path -LiteralPath $partial) { Write-Warning "Incomplete backup retained at $partial; do not restore it." }
    }
}
