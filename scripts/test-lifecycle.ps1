# Offline command and guard verification. No Docker, network or real data access.
$ErrorActionPreference = 'Stop'
. "$PSScriptRoot/lifecycle-common.ps1"
function Assert-True($Condition, [string]$Message) {
    if (-not $Condition) { throw $Message }
}
function Expect-Rejection([scriptblock]$Action, [string]$Pattern) {
    try { & $Action | Out-Null } catch {
        if ($_.Exception.Message -match $Pattern) { return }
        throw
    }
    throw 'Expected rejection did not occur.'
}
$dev = Get-ChronixLifecyclePlan dev
$prod = Get-ChronixLifecyclePlan prod
Assert-True ($dev.Project -ceq 'chronix-dev' -and $dev.EnvFile -ceq (Join-Path $ChronixRoot '.env.compose.dev')) 'Invalid DEV identity.'
Assert-True ($prod.Project -ceq 'chronix-prod' -and $prod.EnvFile -ceq (Join-Path $ChronixRoot '.env.compose.prod')) 'Invalid PROD identity.'
Assert-True ($dev.Compose[-1] -ceq (Join-Path $ChronixRoot 'compose.dev.ingress.yaml') -and $dev.Compose -notcontains (Join-Path $ChronixRoot 'compose.prod.yaml')) 'Invalid DEV Compose files.'
Assert-True ($prod.Compose[-1] -ceq (Join-Path $ChronixRoot 'compose.prod.ingress.yaml') -and $prod.Compose[-3] -ceq (Join-Path $ChronixRoot 'compose.prod.yaml')) 'Invalid PROD Compose files.'
Assert-True ($dev.Url -ceq 'http://chronix-dev/' -and $prod.Url -ceq 'http://chronix/') 'Invalid short URLs.'
Assert-True ($dev.Direct -ceq 'http://localhost:5173/' -and $prod.Direct -ceq 'http://localhost:4173/') 'Invalid direct URLs.'
Assert-ChronixReleaseBranch dev TECHR-46
Assert-ChronixReleaseBranch prod main
Expect-Rejection { Assert-ChronixReleaseBranch prod dev } 'requires the approved main'
Expect-Rejection { Assert-ChronixReleaseBranch prod TECHR-46 } 'requires the approved main'

# Mock the Docker invocation and use an isolated temp credential placeholder.
# No persistent credentials, Git or Docker resources are changed.
$temp = Join-Path ([IO.Path]::GetTempPath()) "chronix-lifecycle-$([guid]::NewGuid().ToString('N'))"
[IO.Directory]::CreateDirectory($temp) | Out-Null
$placeholder = Join-Path $temp '.env.compose.dev'
try {
    $ChronixRoot = $temp
    function Assert-LocalDocker { }
    function Assert-ChronixLifecycleEnvironment([string]$EnvFile) { }
    function Invoke-ChronixDocker { $script:CapturedDocker = @($args) }
    Expect-Rejection { Invoke-ChronixLifecycle -Mode dev -Action Stop } 'Missing .env.compose.dev'
    [IO.File]::WriteAllText($placeholder, '')
    Invoke-ChronixLifecycle -Mode dev -Action Stop | Out-Null
    Assert-True ($CapturedDocker[-1] -ceq 'stop' -and $CapturedDocker[2] -ceq 'chronix-dev' -and $CapturedDocker -notcontains '--volumes' -and $CapturedDocker -notcontains 'down') 'Unsafe stop command.'
} finally {
    if (Test-Path -LiteralPath $placeholder) { Remove-Item -LiteralPath $placeholder }
    Remove-Item -LiteralPath $temp
}
function docker {
    $global:LASTEXITCODE = 0
    if ($args[0] -eq 'info') { return 'linux' }
    if ($args[0] -eq 'network' -and $args[1] -eq 'ls') { return @('chronix-dev-ingress','chronix-prod-ingress') }
    if ($args[0] -eq 'network' -and $args[1] -eq 'inspect') {
        if ($args[-1] -cne '{{json .}}') { throw 'Unsafe network inspect template.' }
        if ($WrongNetwork) { return '{"Driver":"bridge","Labels":{}}' }
        return '{"Driver":"bridge","Labels":{"com.chronix.purpose":"ingress"}}'
    }
    throw 'Unexpected mocked Docker command.'
}
& "$PSScriptRoot/setup-ingress-networks.ps1" | Out-Null
$WrongNetwork = $true
Expect-Rejection { & "$PSScriptRoot/setup-ingress-networks.ps1" } 'Unexpected existing network'
Write-Host 'PASS: lifecycle plans, release branch guard, missing credentials and safe stop command.'
Write-Host 'PASS: existing ingress network validation accepts labeled bridge networks and rejects unrelated networks.'
