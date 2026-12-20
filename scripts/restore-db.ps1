param(
    [Parameter(Mandatory=$true)][string]$BackupDirectory,
    [Parameter(Mandatory=$true)][ValidateSet('dev','prod')][string]$Environment
)
$ErrorActionPreference = 'Stop'
. "$PSScriptRoot/backup-common.ps1"
. "$PSScriptRoot/recovery-common.ps1"
$dump = Read-ChronixBackup $BackupDirectory $Environment
Assert-LocalDocker
Assert-NoComposePasswordOverrides
$target = New-RecoveryProject $Environment
Write-Host "Recovery project: $($target.Project)"
Write-Host "Private credentials: $($target.EnvFile)"
try {
    Restore-ChronixBackup $dump $target
    Write-Host 'Recovery completed in a NEW isolated PostgreSQL volume; original stack unchanged.'
} catch {
    Write-Warning 'Recovery did not complete. Retained the isolated project and credentials for diagnosis; do not start its backend.'
    throw
}
