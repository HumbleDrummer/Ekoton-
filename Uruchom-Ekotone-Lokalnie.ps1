param(
  [switch]$Rebuild,
  [int]$Port = 3000
)

$ErrorActionPreference = "Stop"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location -Path $ScriptDir

Write-Host ""
Write-Host "  ================================================================" -ForegroundColor Cyan
Write-Host "    EKOTONE 3D - LOKALNE URUCHOMIENIE PC (WINDOWS / POWERSHELL)" -ForegroundColor Cyan
Write-Host "    Licencja: MIT (2026 Sovereign Architect Ekotone) · Port $Port" -ForegroundColor Gray
Write-Host "  ================================================================" -ForegroundColor Cyan
Write-Host ""

$nodeCmd = Get-Command node -ErrorAction SilentlyContinue
if (-not $nodeCmd) {
  Write-Host "  [BLAD] Nie znaleziono Node.js. Zainstaluj Node.js LTS ze strony https://nodejs.org/" -ForegroundColor Red
  exit 1
}

if (-not (Test-Path (Join-Path $ScriptDir "node_modules"))) {
  Write-Host "  [1/3] Instalowanie zaleznosci npm..." -ForegroundColor Yellow
  npm install
}

$distIndex = Join-Path $ScriptDir "dist\index.html"
if ($Rebuild -or -not (Test-Path $distIndex)) {
  Write-Host "  [2/3] Budowanie paczki aplikacji (npm run build)..." -ForegroundColor Yellow
  npm run build
}

$env:PORT = "$Port"
$targetUrl = "http://localhost:$Port/"

Write-Host "  [3/3] Otwieram $targetUrl i uruchamiam serwer Node.js..." -ForegroundColor Green
Start-Job -ScriptBlock {
  param($url)
  Start-Sleep -Seconds 2
  Start-Process $url
} -ArgumentList $targetUrl | Out-Null

node server.js
