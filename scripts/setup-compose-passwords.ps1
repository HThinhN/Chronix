param(
    [ValidateSet('dev', 'prod')][string]$Environment = 'dev'
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$path = Join-Path $root ".env.compose.$Environment"

function New-Password {
    $bytes = New-Object byte[] 32
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
    return ([BitConverter]::ToString($bytes)).Replace('-', '').ToLowerInvariant()
}

# New-only creation: never replace credentials for an existing volume.
$stream = [IO.File]::Open($path, [IO.FileMode]::CreateNew, [IO.FileAccess]::Write)
try {
    $writer = [IO.StreamWriter]::new($stream, [Text.UTF8Encoding]::new($false))
    try {
        $writer.WriteLine("CHRONIX_COMPOSE_ADMIN_PASSWORD=$(New-Password)")
        $writer.WriteLine("CHRONIX_COMPOSE_APP_PASSWORD=$(New-Password)")
    } finally { $writer.Dispose() }
} finally { $stream.Dispose() }

Write-Host "Created .env.compose.$Environment. Keep it private; do not replace it while its volume exists."
