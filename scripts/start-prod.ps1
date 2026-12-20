param([switch]$Build)
$ErrorActionPreference = 'Stop'
. "$PSScriptRoot/lifecycle-common.ps1"
Invoke-ChronixLifecycle -Mode prod -Action Start -Build:$Build
