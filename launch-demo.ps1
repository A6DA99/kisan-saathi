[CmdletBinding()]
param(
    [switch]$NoBrowser,
    [switch]$SkipBuild,
    [switch]$Stop
)

$ErrorActionPreference = "Stop"
$projectRoot = $PSScriptRoot
$appUrl = "http://localhost:8787"
$healthUrl = "$appUrl/api/health"

function Find-DockerCli {
    $command = Get-Command docker.exe -ErrorAction SilentlyContinue
    if ($command) { return $command.Source }

    $candidates = @(
        "$env:ProgramFiles\Docker\Docker\resources\bin\docker.exe",
        "$env:LOCALAPPDATA\Programs\DockerDesktop\resources\bin\docker.exe",
        "$env:LOCALAPPDATA\Docker\resources\bin\docker.exe"
    )
    return $candidates | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
}

function Find-DockerDesktop {
    $candidates = @(
        "$env:ProgramFiles\Docker\Docker\Docker Desktop.exe",
        "$env:LOCALAPPDATA\Programs\DockerDesktop\Docker Desktop.exe",
        "$env:LOCALAPPDATA\Docker\Docker Desktop.exe"
    )
    return $candidates | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
}

function Test-DockerEngine([string]$DockerCli) {
    & $DockerCli info *> $null
    return $LASTEXITCODE -eq 0
}

Write-Host ""
Write-Host "Kisan Saathi demo launcher" -ForegroundColor Green
Write-Host "Project: $projectRoot"

$dockerCli = Find-DockerCli
if (-not $dockerCli) {
    throw "Docker CLI was not found. Install or repair Docker Desktop, then run this script again."
}

$dockerBin = Split-Path -Parent $dockerCli
if (($env:Path -split ";") -notcontains $dockerBin) {
    $env:Path = "$dockerBin;$env:Path"
}

if (-not (Test-DockerEngine $dockerCli)) {
    $desktop = Find-DockerDesktop
    if (-not $desktop) {
        throw "Docker Desktop is installed but its engine is not running and the launcher was not found."
    }

    Write-Host "Starting Docker Desktop..." -ForegroundColor Yellow
    Start-Process -FilePath $desktop -WindowStyle Hidden

    $ready = $false
    for ($attempt = 1; $attempt -le 60; $attempt += 1) {
        Start-Sleep -Seconds 2
        if (Test-DockerEngine $dockerCli) {
            $ready = $true
            break
        }
        Write-Progress -Activity "Starting Docker Desktop" -Status "Waiting for engine" -PercentComplete (($attempt / 60) * 100)
    }
    Write-Progress -Activity "Starting Docker Desktop" -Completed
    if (-not $ready) { throw "Docker Desktop did not become ready within two minutes." }
}

Write-Host "Docker engine is ready." -ForegroundColor Green

if ($Stop) {
    Push-Location $projectRoot
    try {
        & $dockerCli compose down
        if ($LASTEXITCODE -ne 0) { throw "docker compose down failed with exit code $LASTEXITCODE." }
        Write-Host "Kisan Saathi is stopped. Saved demo data is preserved." -ForegroundColor Green
        return
    } finally {
        Pop-Location
    }
}

$envFile = Join-Path $projectRoot ".env"
$exampleFile = Join-Path $projectRoot ".env.example"
if (-not (Test-Path -LiteralPath $envFile)) {
    Copy-Item -LiteralPath $exampleFile -Destination $envFile
    Write-Host "Created .env from .env.example."
}

Push-Location $projectRoot
try {
    $arguments = @("compose", "up", "-d", "--wait")
    if (-not $SkipBuild) { $arguments += "--build" }

    Write-Host "Launching Kisan Saathi..." -ForegroundColor Cyan
    & $dockerCli @arguments
    if ($LASTEXITCODE -ne 0) { throw "docker compose up failed with exit code $LASTEXITCODE." }

    $health = Invoke-RestMethod -Uri $healthUrl -TimeoutSec 15
    if ($health.status -ne "ok") { throw "Health check returned an unexpected response." }

    Write-Host ""
    Write-Host "Kisan Saathi is ready" -ForegroundColor Green
    Write-Host "App:       $appUrl"
    Write-Host "Help desk: $appUrl/admin"
    Write-Host "Mode:      $($health.data_mode)"
    Write-Host ""
    Write-Host "Demo order" -ForegroundColor Cyan
    Write-Host "1. Scheme:       mere liye kaun si yojana hai"
    Write-Host "2. Fertilizer:   gehun ki khaad kab daalun"
    Write-Host "3. Weather:      aaj gehun mein chhidkaav karun"
    Write-Host "4. Mandi:        gehun ka mandi bhav bataen"
    Write-Host "5. Alert:        bhav alert lagao"
    Write-Host "6. Human help:   Talk to a person, then open /admin"
    Write-Host "7. Persistence:  Refresh to show restored chat"
    Write-Host "8. Privacy:      Open profile, show consent and Delete my data"
    Write-Host ""
    Write-Host "Stop later with: powershell -ExecutionPolicy Bypass -File .\launch-demo.ps1 -Stop"

    if (-not $NoBrowser) {
        Start-Process $appUrl
    }
} catch {
    Write-Host ""
    Write-Host "Launch failed. Recent container logs:" -ForegroundColor Red
    & $dockerCli compose logs --no-color --tail 80
    throw
} finally {
    Pop-Location
}
