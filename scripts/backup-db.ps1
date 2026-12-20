param([ValidateSet('dev','prod')][string]$Environment = 'dev')
$ErrorActionPreference = 'Stop'
. "$PSScriptRoot/backup-common.ps1"
Assert-LocalDocker
$backup = New-ChronixBackup "chronix-$Environment" $Environment (Join-Path $ChronixRoot '.backups')
Write-Host "Backup complete: $backup"
Write-Host 'Contains private data. Keep an independent protected copy.'
