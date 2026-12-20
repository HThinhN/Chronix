param([switch]$Build)
$ErrorActionPreference = 'Stop'
. "$PSScriptRoot/lifecycle-common.ps1"
Invoke-ChronixLifecycle -Mode dev -Action Start -Build:$Build
