# Offline validation: no Docker calls, no database access.
$ErrorActionPreference = 'Stop'
. "$PSScriptRoot/backup-common.ps1"
. "$PSScriptRoot/recovery-common.ps1"
function Expect-Rejection([scriptblock]$Action, [string]$Pattern) {
    try { & $Action | Out-Null } catch {
        if ($_.Exception.Message -match $Pattern) { return }
        throw
    }
    throw 'Expected rejection did not occur.'
}
$root = Join-Path ([IO.Path]::GetTempPath()) "chronix46-validation-$([guid]::NewGuid().ToString('N'))"
[IO.Directory]::CreateDirectory($root) | Out-Null
$dump = Join-Path $root 'database.dump'
$manifestFile = Join-Path $root 'manifest.json'
try {
    [IO.File]::WriteAllBytes($dump, [byte[]](0,128,255,10,13))
    $manifest = @{formatVersion=1;environment='dev';database='chronix_dev';role='chronix_dev_app';postgresMajor=18;bytes=5;sha256=(Get-FileHash $dump).Hash}
    function Save-Manifest { $manifest | ConvertTo-Json | Set-Content -LiteralPath $manifestFile -Encoding UTF8 }
    Save-Manifest
    if ((Read-ChronixBackup $root 'dev') -ne $dump) { throw 'Valid bundle not accepted.' }
    Expect-Rejection { Read-ChronixBackup $root 'prod' } 'environment or format'
    $manifest.role='chronix_app'; Save-Manifest
    Expect-Rejection { Read-ChronixBackup $root 'dev' } 'environment or format'
    $manifest.role='chronix_dev_app'; $manifest.postgresMajor=17; Save-Manifest
    Expect-Rejection { Read-ChronixBackup $root 'dev' } 'environment or format'
    $manifest.postgresMajor=18; Save-Manifest
    [IO.File]::WriteAllBytes($dump, [byte[]](0,128,254,10,13))
    Expect-Rejection { Read-ChronixBackup $root 'dev' } 'SHA-256'
    [IO.File]::WriteAllBytes($dump, [byte[]](0,128,255))
    Expect-Rejection { Read-ChronixBackup $root 'dev' } 'size or SHA-256'
    Expect-Rejection { Get-ChronixPostgres 'unrelated-project' 'dev' } 'Unexpected Compose project'
    Expect-Rejection { Restore-ChronixBackup $dump @{Project='chronix-prod';Compose=@('compose','-p','chronix-prod')} } 'new isolated recovery project'
    Assert-ChronixDatabaseMount '[{"Type":"volume","Name":"chronix-dev_postgres_dev_data","Destination":"/var/lib/postgresql"},{"Type":"bind","Destination":"/docker-entrypoint-initdb.d/01-app-role.sh"}]' 'chronix-dev' 'dev'
    Expect-Rejection { Assert-ChronixDatabaseMount '[{"Type":"volume","Name":"chronix-prod_postgres_prod_data","Destination":"/var/lib/postgresql"}]' 'chronix-dev' 'dev' } 'Unexpected database volume'
    Expect-Rejection { Assert-ChronixDatabaseMount '[{"Type":"bind","Destination":"/var/lib/postgresql"}]' 'chronix-dev' 'dev' } 'Unexpected database volume'
    Expect-Rejection { Assert-ChronixDatabaseMount '[]' 'chronix-dev' 'dev' } 'Unexpected database volume'
    Write-Host 'PASS: JSON mount validation accepts only the expected named database volume.'
    Write-Host 'PASS: valid manifest; wrong environment, role, major version, same-size corruption, truncation, unrelated project and in-place restore rejected.'
} finally {
    Remove-Item -LiteralPath $dump,$manifestFile -ErrorAction SilentlyContinue
    Remove-Item -LiteralPath $root -ErrorAction SilentlyContinue
}
