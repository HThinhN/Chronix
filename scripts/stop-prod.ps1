$ErrorActionPreference = 'Stop'
. "$PSScriptRoot/lifecycle-common.ps1"
Invoke-ChronixLifecycle -Mode prod -Action Stop
