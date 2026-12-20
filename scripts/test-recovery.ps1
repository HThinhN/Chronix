param([switch]$Interactive)
$ErrorActionPreference = 'Stop'
. "$PSScriptRoot/backup-common.ps1"
. "$PSScriptRoot/recovery-common.ps1"

function Assert-True($Condition, [string]$Message) {
    if (-not $Condition) { throw $Message }
}
function Assert-Rejected([scriptblock]$Action, [string]$Pattern) {
    try { & $Action | Out-Null } catch {
        if ($_.Exception.Message -match $Pattern) { return }
        throw
    }
    throw 'Expected rejection did not occur.'
}
function Get-Snapshot([string]$Project, [string]$Mode) {
    $id = Get-ChronixPostgres $Project $Mode
    $identity = Get-ChronixIdentity $Mode
    $result = [ordered]@{}
    foreach ($table in @('accounts','archives','study_dates','tickets','challenge_weeks','storage_transactions','flyway_schema_history')) {
        $order = if ($table -eq 'flyway_schema_history') { 'installed_rank' } else { 'id' }
        $result[$table] = Invoke-ChronixDocker exec $id psql -X -U $identity.Role -d $identity.Database -Atqc "SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY $order),'[]'::jsonb) FROM $table t"
    }
    return ($result | ConvertTo-Json -Compress)
}
function Invoke-Api([string]$Path, [string]$Method = 'Get', $Body = $null) {
    $params = @{Uri="$api$Path"; Method=$Method; Headers=@{'X-Chronix-Environment'=$mode}; TimeoutSec=15}
    if ($null -ne $Body) { $params.ContentType='application/json'; $params.Body=$Body | ConvertTo-Json -Compress }
    Invoke-RestMethod @params
}
function Assert-ApiIdentity {
    $expected = Get-ChronixIdentity $mode
    $actual = (Invoke-RestMethod "$api/actuator/info" -TimeoutSec 10).chronix
    Assert-True ($actual.environment -eq $mode -and $actual.database -eq $expected.Database -and $actual.user -eq $expected.Role) 'Unexpected API identity.'
    Assert-True ((Invoke-RestMethod "$api/actuator/health").status -eq 'UP') 'Backend is not healthy.'
}

Assert-LocalDocker
Assert-NoComposePasswordOverrides
foreach ($port in @(5173,8082,4173,8080)) {
    if (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue) {
        throw "Port $port is occupied. Stop the corresponding stack yourself; never remove its volume."
    }
}
$testRoot = Join-Path $ChronixRoot ".backups/smoke-$([guid]::NewGuid().ToString('N'))"
$projects = @()
$cleanupFailed = $false
try {
    foreach ($mode in @('dev','prod')) {
        $source = New-RecoveryProject $mode 'source'
        $projects += $source
        $compose = $source.Compose
        Invoke-ChronixDocker @compose up --build -d --wait --wait-timeout 240
        $api = if ($mode -eq 'dev') { 'http://127.0.0.1:8082' } else { 'http://127.0.0.1:8080' }
        $ui = if ($mode -eq 'dev') { 'http://localhost:5173' } else { 'http://localhost:4173' }
        Assert-ApiIdentity
        Assert-True (@(Invoke-Api '/api/accounts' | ForEach-Object { $_ }).Count -eq 0) 'Expected empty disposable source.'
        $account = Invoke-Api '/api/accounts' Post @{name="TECHR46-$mode"; avatar='default'}
        $path = "/api/accounts/$($account.id)"
        $range = @{startDate='2026-01-01';endDate='2026-01-07'}
        Invoke-Api "$path/archive" Put $range | Out-Null
        $day = Invoke-Api "$path/dates" Post @{studyDate='2026-01-01'}
        $ticket = Invoke-Api "$path/dates/$($day.id)/tickets" Post @{name='Backup archive';hours='12.50'}
        Invoke-Api "$path/archive/complete" Post | Out-Null
        $week = Invoke-Api "$path/weeks" Post @{startDate='2026-01-08';endDate='2026-01-14'}
        $weekDay = Invoke-Api "$path/dates?weekId=$($week.id)" Post @{studyDate='2026-01-08'}
        Invoke-Api "$path/dates/$($weekDay.id)/tickets" Post @{name='Backup challenge';hours='2.25'} | Out-Null
        Invoke-Api "$path/weeks/$($week.id)/close" Post | Out-Null
        $before = Get-Snapshot $source.Project $mode
        $statement = Invoke-Api "$path/storage"
        Assert-True ([decimal]$statement.balance -eq 4.75) 'Unexpected source Storage balance.'
        $storage = $statement | ConvertTo-Json -Depth 20 -Compress
        $backup = New-ChronixBackup $source.Project $mode $testRoot
        $dump = Read-ChronixBackup $backup $mode
        $other = if ($mode -eq 'dev') {'prod'} else {'dev'}
        Assert-Rejected { Read-ChronixBackup $backup $other } 'environment or format'
        $corrupt = Join-Path $testRoot "corrupt-$mode"
        New-Item -ItemType Directory -Path $corrupt | Out-Null
        Copy-Item -LiteralPath (Join-Path $backup 'manifest.json') -Destination $corrupt
        Copy-Item -LiteralPath $dump -Destination $corrupt
        Add-Content -LiteralPath (Join-Path $corrupt 'database.dump') -Value 'corruption'
        Assert-Rejected { Read-ChronixBackup $corrupt $mode } 'size or SHA-256'
        Write-Host "PASS: $mode backup and wrong-environment/corrupt-file rejection."

        # Change only the disposable source after backup, then free app ports.
        Invoke-Api "$path/dates/$($day.id)/tickets/$($ticket.id)" Put @{name='After backup';hours='13.50'} | Out-Null
        $after = Get-Snapshot $source.Project $mode
        Assert-True ($after -ne $before) 'Source mutation did not change snapshot.'
        Invoke-ChronixDocker @compose down
        $target = New-RecoveryProject $mode
        $projects += $target
        Restore-ChronixBackup $dump $target
        Assert-True ((Get-Snapshot $target.Project $mode) -ceq $before) 'Restored rows do not match backup point.'
        $targetCompose = $target.Compose
        Invoke-ChronixDocker @targetCompose up --build -d --wait --wait-timeout 240
        Assert-ApiIdentity
        Assert-True ((Invoke-Api "$path/storage" | ConvertTo-Json -Depth 20 -Compress) -ceq $storage) 'Storage changed after recovery.'
        Assert-True ((Invoke-WebRequest "$ui/" -UseBasicParsing -TimeoutSec 10).Content -match '<div id="root">') 'Frontend not available.'
        $proxy = Invoke-WebRequest "$ui/api/accounts" -Headers @{'X-Chronix-Environment'=$mode} -UseBasicParsing
        Assert-True ($proxy.Content -match "TECHR46-$mode") 'Same-origin API does not return recovered account.'
        # Insert after restoring to test identity sequence continuity.
        $newDay = Invoke-Api "$path/dates" Post @{studyDate='2026-01-02'}
        Assert-True ([long]$newDay.id -gt [long]$weekDay.id) 'Identity sequence did not resume.'
        Write-Host "PASS: $mode restored all rows, migration history, Storage, frontend routing and identity sequence."
        if ($Interactive) {
            Write-Host "Open $ui in a private window; select TECHR46-$mode, inspect Archive, Challenge and Storage (4.75 hours)."
            Read-Host 'Press Enter to continue and stop this disposable recovery stack' | Out-Null
        }
        Invoke-ChronixDocker @targetCompose down
        Invoke-ChronixDocker @compose up -d --wait --wait-timeout 180 postgres
        Assert-True ((Get-Snapshot $source.Project $mode) -ceq $after) 'Original source changed during recovery.'
        Write-Host "PASS: $mode original source retains post-backup changes."
        Invoke-ChronixDocker @compose down
    }
} finally {
    foreach ($target in $projects) {
        $compose = $target.Compose
        if ($target.Project -notmatch '^chronix46-(source|recovery)-[a-f0-9]{32}$') { throw 'Refusing unexpected cleanup project.' }
        & docker @compose down --volumes
        if ($LASTEXITCODE -eq 0) { Remove-Item -LiteralPath $target.EnvFile }
        else { $cleanupFailed = $true; Write-Warning "Cleanup failed for $($target.Project); retained $($target.EnvFile)." }
    }
    if (Test-Path -LiteralPath $testRoot) { Write-Host "Disposable synthetic backup test files retained at $testRoot." }
}
if ($cleanupFailed) { throw 'Recovery smoke cleanup incomplete.' }
Write-Host 'TECHR-46 backup and recovery smoke checks passed.'
