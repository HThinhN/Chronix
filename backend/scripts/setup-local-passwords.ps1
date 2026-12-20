param([switch]$FromSession)

$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$dir = Join-Path $root '.env.local'
if (Test-Path -LiteralPath $dir) {
    throw 'Local configuration already exists. Move it aside before reconfiguring.'
}
$keys = @('CHRONIX_DB_PASSWORD', 'CHRONIX_TEST_PASSWORD')
foreach ($key in $keys) {
    git -C $root check-ignore -q -- ".env.local/$key"
    if ($LASTEXITCODE -ne 0) { throw "Git does not ignore $key. Aborting." }
}

$roles = @('chronix_app', 'chronix_test_app')
$values = foreach ($i in 0, 1) {
    if ($FromSession) {
        $value = [Environment]::GetEnvironmentVariable($keys[$i])
    } else {
        $secret = Read-Host "Password for $($roles[$i])" -AsSecureString
        $value = [pscredential]::new($roles[$i], $secret).GetNetworkCredential().Password
    }
    if ([string]::IsNullOrEmpty($value)) { throw "Missing password for $($roles[$i])." }
    $value
}

# Restrict the new directory before writing either plaintext file.
$acl = [System.Security.AccessControl.DirectorySecurity]::new()
$acl.SetAccessRuleProtection($true, $false)
$user = [System.Security.Principal.WindowsIdentity]::GetCurrent().User
$acl.AddAccessRule([System.Security.AccessControl.FileSystemAccessRule]::new(
    $user, 'FullControl', 'ContainerInherit,ObjectInherit', 'None', 'Allow'))
$folder = [System.IO.DirectoryInfo]::new($dir)
if ($PSVersionTable.PSVersion.Major -ge 7) {
    [System.IO.FileSystemAclExtensions]::Create($folder, $acl)
} else {
    $folder.Create($acl)
}
foreach ($i in 0, 1) {
    [IO.File]::WriteAllText((Join-Path $dir $keys[$i]), $values[$i], [Text.UTF8Encoding]::new($false))
}
Write-Output 'Local database passwords configured.'
