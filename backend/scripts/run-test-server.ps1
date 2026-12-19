# Start a dedicated local backend for TECHR-40; never use the development database.
$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')
if (-not $env:CHRONIX_TEST_PASSWORD -and -not (Test-Path '.env.local/CHRONIX_TEST_PASSWORD')) {
    throw 'Configure CHRONIX_TEST_PASSWORD using backend/README.md first.'
}
$arguments = '--server.address=127.0.0.1 --server.port=8081 --spring.profiles.active=dev,e2e --management.endpoints.web.exposure.include=health,info --spring.datasource.url=jdbc:postgresql://localhost:5432/chronix_test --spring.datasource.username=chronix_test_app --spring.datasource.password=${CHRONIX_TEST_PASSWORD} --spring.flyway.url=jdbc:postgresql://localhost:5432/chronix_test --spring.flyway.user=chronix_test_app --spring.flyway.password=${CHRONIX_TEST_PASSWORD} --spring.flyway.clean-disabled=true'
Write-Host 'Starting test backend on 127.0.0.1:8081 (chronix_test only).'
& .\mvnw.cmd "-Dspring-boot.run.arguments=$arguments" spring-boot:run
if ($LASTEXITCODE -ne 0) { throw 'Test backend failed to start.' }
