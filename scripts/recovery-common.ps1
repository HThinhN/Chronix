# Validate a complete bundle before starting any recovery resources.
function Read-ChronixBackup([string]$BackupDirectory, [string]$Mode) {
    $directory = (Resolve-Path -LiteralPath $BackupDirectory).Path
    if ($directory -match '\.partial[\\/]?$') { throw 'Incomplete backup.' }
    $manifest = Get-Content -LiteralPath (Join-Path $directory 'manifest.json') -Raw | ConvertFrom-Json
    $identity = Get-ChronixIdentity $Mode
    if ($manifest.formatVersion -ne 1 -or $manifest.environment -cne $Mode -or
        $manifest.database -cne $identity.Database -or $manifest.role -cne $identity.Role -or
        $manifest.postgresMajor -ne 18 -or $manifest.sha256 -notmatch '^[0-9a-fA-F]{64}$') {
        throw 'Backup environment or format does not match the requested recovery.'
    }
    $dump = Get-Item -LiteralPath (Join-Path $directory 'database.dump')
    if ($dump.PSIsContainer -or $dump.Length -le 0 -or $dump.Length -ne $manifest.bytes -or
        (Get-FileHash -LiteralPath $dump.FullName -Algorithm SHA256).Hash -ne $manifest.sha256) {
        throw 'Backup size or SHA-256 mismatch.'
    }
    return $dump.FullName
}

function New-ChronixPassword {
    $bytes = New-Object byte[] 32
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
    return ([BitConverter]::ToString($bytes)).Replace('-', '').ToLowerInvariant()
}

function New-RecoveryProject([string]$Mode, [string]$Kind = 'recovery') {
    if ($Kind -notin @('source','recovery')) { throw 'Unexpected recovery project kind.' }
    $project = "chronix46-$Kind-$([guid]::NewGuid().ToString('N'))"
    $file = Join-Path $ChronixRoot ".env.compose.$project"
    $stream = [IO.File]::Open($file, [IO.FileMode]::CreateNew, [IO.FileAccess]::Write)
    try {
        $writer = [IO.StreamWriter]::new($stream, [Text.UTF8Encoding]::new($false))
        try {
            $writer.WriteLine("CHRONIX_COMPOSE_ADMIN_PASSWORD=$(New-ChronixPassword)")
            $writer.WriteLine("CHRONIX_COMPOSE_APP_PASSWORD=$(New-ChronixPassword)")
        } finally { $writer.Dispose() }
    } finally { $stream.Dispose() }
    $compose = @('compose','-p',$project,'--env-file',$file,'-f',(Join-Path $ChronixRoot 'compose.yaml'))
    if ($Mode -eq 'prod') { $compose += @('-f',(Join-Path $ChronixRoot 'compose.prod.yaml')) }
    return @{Project=$project; EnvFile=$file; Compose=$compose; Mode=$Mode}
}

function Assert-NoComposePasswordOverrides {
    foreach ($key in @('CHRONIX_COMPOSE_ADMIN_PASSWORD','CHRONIX_COMPOSE_APP_PASSWORD')) {
        if ([Environment]::GetEnvironmentVariable($key,'Process') -ne $null) { throw "Clear process variable $key first." }
    }
}

function Restore-ChronixBackup([string]$Dump, [hashtable]$Target) {
    if ($Target.Project -notmatch '^chronix46-recovery-[a-f0-9]{32}$' -or $Target.Compose[2] -cne $Target.Project) {
        throw 'Restore requires a new isolated recovery project.'
    }
    # No exposed port and no backend/Flyway until the restore completes.
    $compose = $Target.Compose
    Invoke-ChronixDocker @compose up -d --wait --wait-timeout 180 postgres | Out-Host
    $id = Get-ChronixPostgres $Target.Project $Target.Mode
    $identity = Get-ChronixIdentity $Target.Mode
    $objects = Invoke-ChronixDocker exec $id psql -X -U $identity.Role -d $identity.Database -Atqc "SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public'"
    if ($objects -ne '0') { throw 'Recovery database is not empty; refusing restore.' }
    $remote = "/tmp/chronix-$([guid]::NewGuid().ToString('N')).dump"
    try {
        Invoke-ChronixDocker cp $Dump "${id}:$remote" | Out-Host
        Invoke-ChronixDocker exec $id pg_restore --list $remote | Out-Null
        Invoke-ChronixDocker exec $id pg_restore -U $identity.Role -d $identity.Database --no-owner --no-privileges --exit-on-error --single-transaction $remote | Out-Host
        $tables = Invoke-ChronixDocker exec $id psql -X -U $identity.Role -d $identity.Database -Atqc "SELECT count(*) FROM flyway_schema_history WHERE success"
        if ([int]$tables -lt 2) { throw 'Restored database is missing expected migration history.' }
    } finally {
        & docker exec $id rm -f -- $remote | Out-Null
        if ($LASTEXITCODE -ne 0) { Write-Warning "Could not remove temporary dump $remote in $id." }
    }
}
