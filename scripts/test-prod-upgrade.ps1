# Offline PROD upgrade orchestration tests. No actual Docker or database access.
$ErrorActionPreference = 'Stop'
. "$PSScriptRoot/lifecycle-common.ps1"
function Assert-True($Condition, [string]$Message) { if (-not $Condition) { throw $Message } }
function Expect-Rejection([scriptblock]$Action, [string]$Pattern) {
    try { & $Action | Out-Null } catch {
        if ($_.Exception.Message -match $Pattern) { return }
        throw
    }
    throw 'Expected rejection did not occur.'
}
function Reset-Scenario {
    $script:Events = @()
    $script:HasVolume = $true
    $script:HasPostgres = $true
    $script:HasOtherContainer = $false
    $script:State = 'running'
    $script:Health = 'healthy'
    $script:WrongMount = $false
    $script:BackupFails = $false
    $script:VerificationFails = $false
    $script:Branch = 'main'
}
function Assert-LocalDocker { }
function Assert-ChronixLifecycleEnvironment([string]$EnvFile) { }
function git { $global:LASTEXITCODE = 0; return $Branch }
function docker {
    $global:LASTEXITCODE = 0
    if ($args[0] -eq 'info') { return 'linux' }
    if ($args[0] -eq 'network' -and $args[1] -eq 'ls') { return @('chronix-dev-ingress','chronix-prod-ingress') }
    if ($args[0] -eq 'network' -and $args[1] -eq 'inspect') { return '{"Driver":"bridge","Labels":{"com.chronix.purpose":"ingress"}}' }
    throw 'Unexpected mock Docker command.'
}
function Invoke-ChronixDocker {
    if ($args[0] -eq 'volume' -and $args[1] -eq 'ls') { if ($HasVolume) { return 'chronix-prod_postgres_prod_data' }; return }
    if ($args[0] -eq 'ps') {
        if ($HasPostgres) { return 'prod-db-id' }
        if ($HasOtherContainer -and $args -notcontains 'label=com.docker.compose.service=postgres') { return 'other-prod-id' }
        return
    }
    if ($args[0] -eq 'inspect') {
        Assert-True ($args[-1] -ceq 'prod-db-id') 'Wrong container targeted.'
        switch ($args[2]) {
            '{{json .Mounts}}' { if ($WrongMount) { return '[{"Destination":"/var/lib/postgresql","Type":"volume","Name":"chronix-dev_postgres_dev_data"}]' }; return '[{"Destination":"/var/lib/postgresql","Type":"volume","Name":"chronix-prod_postgres_prod_data"}]' }
            '{{.State.Status}}' { return $State }
            '{{.State.Health.Status}}' { return $Health }
        }
    }
    if ($args[0] -eq 'start') { Assert-True ($args[1] -ceq 'prod-db-id') 'Wrong container started.'; $script:Events += 'start-existing'; $script:State = 'running'; return }
    if ($args[0] -eq 'compose' -and $args -contains 'up') {
        $script:Events += $(if ($args -contains '--build') { 'build' } else { 'no-build' })
        throw 'Reached mock Compose up'
    }
    throw 'Unexpected mock lifecycle Docker command.'
}
function New-ChronixBackup([string]$Project, [string]$Mode, [string]$Destination) {
    Assert-True ($Project -ceq 'chronix-prod' -and $Mode -ceq 'prod' -and $Destination -ceq (Join-Path $ChronixRoot '.backups')) 'Wrong backup destination or identity.'
    $script:Events += 'backup'
    if ($BackupFails) { throw 'Simulated backup error' }
    return 'mock-backup'
}
function Read-ChronixBackup([string]$BackupDirectory, [string]$Mode) {
    Assert-True ($BackupDirectory -ceq 'mock-backup' -and $Mode -ceq 'prod') 'Wrong backup verification.'
    $script:Events += 'verify'
    if ($VerificationFails) { throw 'Simulated verification error' }
    return 'mock-dump'
}

$temp = Join-Path ([IO.Path]::GetTempPath()) "chronix-prod-upgrade-$([guid]::NewGuid().ToString('N'))"
[IO.Directory]::CreateDirectory($temp) | Out-Null
$prodEnv = Join-Path $temp '.env.compose.prod'
$devEnv = Join-Path $temp '.env.compose.dev'
try {
    $ChronixRoot = $temp
    [IO.File]::WriteAllText($prodEnv, '')
    [IO.File]::WriteAllText($devEnv, '')
    Reset-Scenario
    Expect-Rejection { Invoke-ChronixLifecycle -Mode prod -Action Start -Build } 'Reached mock Compose up'
    Assert-True (($Events -join ',') -ceq 'backup,verify,build') 'Backup must complete before build.'
    Reset-Scenario; $State = 'exited'
    Expect-Rejection { Invoke-ChronixLifecycle -Mode prod -Action Start -Build } 'Reached mock Compose up'
    Assert-True (($Events -join ',') -ceq 'start-existing,backup,verify,build') 'Stopped PROD must use its old DB for backup.'
    Reset-Scenario; $HasVolume = $false; $HasPostgres = $false
    Expect-Rejection { Invoke-ChronixLifecycle -Mode prod -Action Start -Build } 'Reached mock Compose up'
    Assert-True (($Events -join ',') -ceq 'build') 'First startup should not need a backup.'
    Reset-Scenario; $HasVolume = $false; $HasPostgres = $false; $HasOtherContainer = $true
    Expect-Rejection { Invoke-ChronixLifecycle -Mode prod -Action Start -Build } 'volume is missing'
    Assert-True ($Events.Count -eq 0) 'Missing volume must block upgrade.'
    Reset-Scenario; $HasPostgres = $false
    Expect-Rejection { Invoke-ChronixLifecycle -Mode prod -Action Start -Build } 'requires exactly one'
    Assert-True ($Events.Count -eq 0) 'Orphan volume must block upgrade.'
    Reset-Scenario; $WrongMount = $true
    Expect-Rejection { Invoke-ChronixLifecycle -Mode prod -Action Start -Build } 'Unexpected database volume'
    Assert-True ($Events.Count -eq 0) 'Wrong mount must block upgrade.'
    Reset-Scenario; $Health = 'unhealthy'
    Expect-Rejection { Invoke-ChronixLifecycle -Mode prod -Action Start -Build } 'not healthy'
    Assert-True ($Events.Count -eq 0) 'Unhealthy database must block upgrade.'
    Reset-Scenario; $BackupFails = $true
    Expect-Rejection { Invoke-ChronixLifecycle -Mode prod -Action Start -Build } 'Simulated backup error'
    Assert-True (($Events -join ',') -ceq 'backup') 'Failed backup must block build.'
    Reset-Scenario; $VerificationFails = $true
    Expect-Rejection { Invoke-ChronixLifecycle -Mode prod -Action Start -Build } 'Simulated verification error'
    Assert-True (($Events -join ',') -ceq 'backup,verify') 'Failed verification must block build.'
    Reset-Scenario; $Branch = 'dev'
    Expect-Rejection { Invoke-ChronixLifecycle -Mode prod -Action Start -Build } 'requires the approved main'
    Assert-True ($Events.Count -eq 0) 'Non-main branch must block backup and build.'
    Reset-Scenario
    Expect-Rejection { Invoke-ChronixLifecycle -Mode dev -Action Start -Build } 'Reached mock Compose up'
    Assert-True (($Events -join ',') -ceq 'build') 'DEV must build without PROD backup.'
    Reset-Scenario
    Expect-Rejection { Invoke-ChronixLifecycle -Mode prod -Action Start } 'Reached mock Compose up'
    Assert-True (($Events -join ',') -ceq 'no-build') 'Explicit PROD start without -Build should stay unchanged.'
    Write-Host 'PASS: PROD backup and verification precede build; stopped DB, first startup, fail-closed checks, non-main guard and DEV isolation.'
} finally {
    foreach ($file in @($prodEnv,$devEnv)) { if (Test-Path -LiteralPath $file) { Remove-Item -LiteralPath $file } }
    Remove-Item -LiteralPath $temp
}
