param([switch]$FromSession)

$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$dir = Join-Path $root '.env.local'
if (-not (Test-Path -LiteralPath $dir)) {
    throw 'Run setup-local-passwords.ps1 first to create the private directory.'
}
$key = 'CHRONIX_DEV_PASSWORD'
$file = Join-Path $dir $key
if (Test-Path -LiteralPath $file) { throw 'DEV password already configured; refusing to overwrite.' }
git -C $root check-ignore -q -- ".env.local/$key"
if ($LASTEXITCODE -ne 0) { throw 'Git does not ignore the DEV password.' }
if ($FromSession) {
    $value = $env:CHRONIX_DEV_PASSWORD
} else {
    $secret = Read-Host 'Password for chronix_dev_app' -AsSecureString
    $value = [pscredential]::new('chronix_dev_app', $secret).GetNetworkCredential().Password
}
if ([string]::IsNullOrEmpty($value)) { throw 'Missing DEV password.' }
[IO.File]::WriteAllText($file, $value, [Text.UTF8Encoding]::new($false))
Write-Output 'DEV database password configured. Existing secrets were preserved.'
