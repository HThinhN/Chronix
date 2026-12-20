$ErrorActionPreference = 'Stop'
& docker info --format '{{.OSType}}' | ForEach-Object {
    if ($_ -ne 'linux') { throw 'Use Docker Linux containers.' }
}
if ($LASTEXITCODE -ne 0) { throw 'Start Docker Desktop first.' }

foreach ($name in @('chronix-dev-ingress', 'chronix-prod-ingress')) {
    $networks = @(& docker network ls --format '{{.Name}}')
    if ($LASTEXITCODE -ne 0) { throw 'Could not list Docker networks.' }
    if ($name -in $networks) {
        $identity = & docker network inspect $name --format '{{.Driver}}/{{index .Labels "com.chronix.purpose"}}'
        if ($LASTEXITCODE -ne 0 -or $identity -ne 'bridge/ingress') {
            throw "Unexpected existing network $name. Inspect it before proceeding."
        }
        Write-Host "Network already exists: $name"
    } else {
        & docker network create --driver bridge --label com.chronix.purpose=ingress $name | Out-Null
        if ($LASTEXITCODE -ne 0) { throw "Could not create $name." }
        Write-Host "Created network: $name"
    }
}
