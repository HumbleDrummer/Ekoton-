@echo off
setlocal enabledelayedexpansion
chcp 65001 >nul
cd /d "%~dp0"

title Ekotone 3D - Lokalne Uruchomienie PC
echo ========================================================================
echo   EKOTONE 3D - LOKALNE WDROZENIE I URUCHOMIENIE NA TWOIM KOMPUTERZE
echo   Licencja: MIT (2026 Sovereign Architect Ekotone) + Dual-Signature
echo ========================================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [BLAD] Nie znaleziono Node.js w systemie PATH.
  echo Zainstaluj Node.js LTS (https://nodejs.org/) i uruchom ponownie ten plik.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo [1/3] Instalowanie zaleznosci npm (pierwsze uruchomienie)...
  call npm install
  if errorlevel 1 (
    echo [BLAD] Instalacja zaleznosci nie powiodla sie.
    pause
    exit /b 1
  )
)

if /I "%~1"=="--rebuild" (
  echo [2/3] Przebudowywanie paczki produkcyjnej (vite build)...
  call npm run build
) else if not exist "dist\index.html" (
  echo [2/3] Budowanie paczki lokalnej (dist/index.html)...
  call npm run build
  if errorlevel 1 (
    echo [BLAD] Budowanie aplikacji nie powiodlo sie.
    pause
    exit /b 1
  )
)

echo [3/3] Uruchamianie serwera Ekotone pod adresem http://localhost:3000/ ...
echo       (Aby zatrzymac serwer, nacisnij Ctrl+C lub zamknij to okno.)
echo.
start "" cmd /c "timeout /t 2 /nobreak >nul && start http://localhost:3000/"
node server.js
pause
