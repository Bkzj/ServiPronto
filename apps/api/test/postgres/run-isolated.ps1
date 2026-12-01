$ErrorActionPreference = 'Stop'
$repositoryRoot = (Resolve-Path (Join-Path $PSScriptRoot '../../../..')).Path
$composeFile = Join-Path $repositoryRoot 'docker-compose.test.yml'
$testDatabaseUrl = 'postgresql://test_runner:disposable_test_only@127.0.0.1:55439/servipronto_isolated_test'

# Usa un proyecto Compose separado y almacenamiento tmpfs; no toca el volumen de desarrollo.
docker compose -f $composeFile up -d --wait postgres-test
if ($LASTEXITCODE -ne 0) { throw 'No se pudo iniciar PostgreSQL aislado.' }
$previousDatabaseUrl = $env:DATABASE_URL
try {
    $env:DATABASE_URL = $testDatabaseUrl
    Push-Location (Join-Path $repositoryRoot 'apps/api')
    try {
        npx prisma migrate deploy
        if ($LASTEXITCODE -ne 0) { throw 'Falló la aplicación de migraciones en la base aislada.' }
        npx vitest run --config vitest.config.postgres.ts
        if ($LASTEXITCODE -ne 0) { throw 'Fallaron las pruebas PostgreSQL aisladas.' }
    } finally { Pop-Location }
} finally {
    $env:DATABASE_URL = $previousDatabaseUrl
}
