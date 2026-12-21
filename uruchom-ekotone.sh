#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

PORT="${PORT:-3000}"
REBUILD=0
if [[ "${1:-}" == "--rebuild" ]]; then
  REBUILD=1
fi

echo "========================================================================"
echo "  EKOTONE 3D - LOKALNE WDROZENIE PC (LINUX / MACOS)"
echo "  Licencja: MIT (2026 Sovereign Architect Ekotone) · Port $PORT"
echo "========================================================================"

if ! command -v node >/dev/null 2>&1; then
  echo "[BLAD] Nie znaleziono Node.js w systemie PATH."
  exit 1
fi

if [[ ! -d "node_modules" ]]; then
  echo "[1/3] Instalowanie zaleznosci npm..."
  npm ci --ignore-scripts
fi

if [[ "$REBUILD" -eq 1 || ! -f "dist/index.html" ]]; then
  echo "[2/3] Budowanie paczki produkcyjnej (npm run build)..."
  npm run build
fi

URL="http://localhost:${PORT}/"
echo "[3/3] Uruchamianie serwera pod adresem $URL"
(
  sleep 2
  if command -v xdg-open >/dev/null 2>&1; then
    xdg-open "$URL" >/dev/null 2>&1 || true
  elif command -v open >/dev/null 2>&1; then
    open "$URL" >/dev/null 2>&1 || true
  fi
) &

PORT="$PORT" node server.js
