$ErrorActionPreference = "Stop"
Set-Location (Resolve-Path (Join-Path $PSScriptRoot ".."))

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    $dockerBin = Join-Path $env:LocalAppData "Programs\DockerDesktop\resources\bin"
    if (Test-Path (Join-Path $dockerBin "docker.exe")) {
        $env:PATH = "$dockerBin;$env:PATH"
    } else {
        throw "Docker не найден. Установи Docker Desktop и открой терминал заново."
    }
}

$compose = @("-f", "compose.yaml", "-f", "compose.container.yaml")

docker compose @compose build api
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

docker compose @compose up -d --no-build
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "Qamelot: http://localhost:5173"
