# Offline Windows shell-link verification; never writes to the actual Desktop.
$ErrorActionPreference = 'Stop'
$test = Join-Path ([IO.Path]::GetTempPath()) "chronix-shortcuts-$([guid]::NewGuid().ToString('N'))"
[IO.Directory]::CreateDirectory($test) | Out-Null
$prodPath = Join-Path $test 'Chronix.lnk'
$devPath = Join-Path $test 'start-dev.lnk'
$prodStopPath = Join-Path $test 'stop-prod.lnk'
$devStopPath = Join-Path $test 'stop-dev.lnk'
$oldDevPath = Join-Path $test 'Chronix-dev.lnk'
$oldProdStopPath = Join-Path $test 'Chronix-stop.lnk'
$oldDevStopPath = Join-Path $test 'Chronix-dev-stop.lnk'
$dispatchPath = Join-Path $test 'check-start-dispatch.ps1'
$stubDevPath = Join-Path $test 'start-dev.ps1'
$stubProdPath = Join-Path $test 'start-prod.ps1'
try {
    $installer = Join-Path $PSScriptRoot 'install-shortcuts.ps1'
    $shell = New-Object -ComObject WScript.Shell
    $launcher = Join-Path $PSScriptRoot 'open-chronix.ps1'
    # Exercise the launcher's actual start dispatch with temporary wrappers,
    # without starting Docker, opening a browser or using real credentials.
    $tokens = $null
    $parseErrors = $null
    $ast = [System.Management.Automation.Language.Parser]::ParseFile($launcher, [ref]$tokens, [ref]$parseErrors)
    if ($parseErrors.Count -gt 0) { throw 'Launcher has PowerShell syntax errors.' }
    $dispatch = @($ast.FindAll({ param($node)
        $node -is [System.Management.Automation.Language.CommandAst] -and
        $node.CommandElements[0].Extent.Text -ceq '"$PSScriptRoot/start-$Environment.ps1"'
    }, $true))
    if ($dispatch.Count -ne 1) { throw 'Expected exactly one launcher start dispatch.' }
    Set-Content -LiteralPath $dispatchPath -Value @('param([string]$Environment)', $dispatch[0].Extent.Text) -Encoding UTF8
    Set-Content -LiteralPath $stubDevPath -Value @('param([switch]$Build)', "'dev:' + `$Build.IsPresent") -Encoding UTF8
    Set-Content -LiteralPath $stubProdPath -Value @('param([switch]$Build)', "'prod:' + `$Build.IsPresent") -Encoding UTF8
    if ((& $dispatchPath -Environment dev) -cne 'dev:True' -or (& $dispatchPath -Environment prod) -cne 'prod:True') {
        throw 'Both desktop shortcuts must request a rebuild.'
    }
    Write-Host 'PASS: both desktop start shortcuts request -Build.'
    # Simulate links installed by the previous four-shortcut installer.
    foreach ($item in @(@{Path=$prodPath; Mode='prod'; Action=''}, @{Path=$oldDevPath; Mode='dev'; Action=''}, @{Path=$oldProdStopPath; Mode='prod'; Action=' -Action Stop'}, @{Path=$oldDevStopPath; Mode='dev'; Action=' -Action Stop'})) {
        $old = $shell.CreateShortcut($item.Path)
        $old.TargetPath = (Get-Command powershell.exe -ErrorAction Stop).Source
        $old.Arguments = "-NoProfile -ExecutionPolicy Bypass -File `"$launcher`" -Environment $($item.Mode)$($item.Action) -PauseOnError"
        $old.Save()
    }
    & $installer -Destination $test
    foreach ($path in @($oldDevPath,$oldProdStopPath,$oldDevStopPath)) {
        if (Test-Path -LiteralPath $path) { throw 'Managed old shortcut was not removed.' }
    }
    # A different shortcut using an old name must not be removed.
    $unrelated = $shell.CreateShortcut($oldDevPath)
    $unrelated.TargetPath = Join-Path $env:WINDIR 'notepad.exe'
    $unrelated.Save()
    $oldHash = (Get-FileHash -LiteralPath $oldDevPath).Hash
    & $installer -Destination $test
    if ((Get-FileHash -LiteralPath $oldDevPath).Hash -ne $oldHash) { throw 'Unrelated old shortcut was changed.' }
    $prod = $shell.CreateShortcut($prodPath)
    $dev = $shell.CreateShortcut($devPath)
    $prodStop = $shell.CreateShortcut($prodStopPath)
    $devStop = $shell.CreateShortcut($devStopPath)
    $icon = Join-Path $PSScriptRoot 'assets\chronix.ico'
    if ($prod.Arguments -notlike "*`"$launcher`" -Environment prod -PauseOnError" -or
        $dev.Arguments -notlike "*`"$launcher`" -Environment dev -PauseOnError" -or
        $prodStop.Arguments -notlike "*`"$launcher`" -Environment prod -Action Stop -PauseOnError" -or
        $devStop.Arguments -notlike "*`"$launcher`" -Environment dev -Action Stop -PauseOnError" -or
        $prod.IconLocation -ne "$icon,0" -or $dev.IconLocation -ne "$icon,0" -or
        $prodStop.IconLocation -ne "$icon,0" -or $devStop.IconLocation -ne "$icon,0") {
        throw 'Unexpected shortcut target, mode or icon.'
    }
    $originalProd = (Get-FileHash -LiteralPath $prodPath).Hash
    $devStop.TargetPath = Join-Path $env:WINDIR 'notepad.exe'
    $devStop.Arguments = ''
    $devStop.Save()
    $originalDevStop = (Get-FileHash -LiteralPath $devStopPath).Hash
    $rejected = $false
    try { & $installer -Destination $test } catch {
        if ($_.Exception.Message -notmatch 'unrelated shortcut') { throw }
        $rejected = $true
    }
    if (-not $rejected -or (Get-FileHash -LiteralPath $prodPath).Hash -ne $originalProd -or
        (Get-FileHash -LiteralPath $devStopPath).Hash -ne $originalDevStop) { throw 'Unrelated shortcut protection failed.' }
    Write-Host 'PASS: four renamed Windows shortcuts, managed old-name migration, correct Start/Stop targets and icons, repeat install and unrelated shortcut protection.'
} finally {
    foreach ($file in @($prodPath,$devPath,$prodStopPath,$devStopPath,$oldDevPath,$oldProdStopPath,$oldDevStopPath,$dispatchPath,$stubDevPath,$stubProdPath)) { if (Test-Path -LiteralPath $file) { Remove-Item -LiteralPath $file } }
    Remove-Item -LiteralPath $test
}
