#!/usr/bin/env bash
set -euo pipefail

# Bezpieczny skrypt publikacji Ekotone 3D na publiczne repozytorium GitHub.
# Użycie:
#   ./scripts/publish-github.sh                # Audyt + testy + build + inicjalizacja Git i commit
#   ./scripts/publish-github.sh <REMOTE_URL>   # Dodatkowo podpina remote origin i wypycha gałąź main

REMOTE_URL="${1:-}"
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

echo "=== 1/5 Audyt prywatności przed publikacją ==="
for secret_file in ".env" ".env.local" "OWNER_GUIDE.local.md"; do
  if [ -e "$secret_file" ]; then
    echo "INFO: Wykryto lokalny plik '$secret_file' — upewniam się, że jest ignorowany przez .gitignore."
    if ! grep -qxF "$secret_file" .gitignore && ! grep -qxF "*.local.md" .gitignore; then
      echo "BŁĄD: Plik '$secret_file' nie jest chroniony w .gitignore!"
      exit 1
    fi
  fi
done

# Sprawdź czy w kodzie źródłowym nie ma twardo wpisanych kluczy API Gemini/Google
if grep -rnE "AIzaSy[0-9A-Za-z_-]{20,}" src/ server.js vite.config.ts index.html 2>/dev/null; then
  echo "BŁĄD: Wykryto potencjalny klucz API w kodzie źródłowym! Usuń go przed publikacją."
  exit 1
fi

echo "=== 2/5 TypeScript Lint & Testy Automatyczne ==="
npm run lint
npm test

echo "=== 3/5 Testowy Build Produkcyjny (Edycja Publiczna) ==="
PUBLIC_RELEASE_MODE=true npm run build

echo "=== 4/5 Inicjalizacja Git i Bezpieczne Zatwierdzenie (Commit) ==="
if [ ! -d ".git" ]; then
  git init -b main
fi

# Usuń z indeksu ewentualne pliki prywatne gdyby kiedykolwiek zostały dodane
git rm --cached --ignore-unmatch .env .env.local OWNER_GUIDE.local.md >/dev/null 2>&1 || true

git add -A

# Podwójna weryfikacja zawartości staged przed commitem
if git diff --cached --name-only | grep -E "^(\.env|\.env\.local|OWNER_GUIDE\.local\.md)$"; then
  echo "BŁĄD KRYTYCZNY: Plik prywatny trafił do staged files! Przerywam."
  exit 1
fi

if ! git diff --cached --quiet; then
  git commit -m "chore: prepare public Ekotone 3D release (CI, Pages, UI & Voice)"
else
  echo "Brak nowych zmian do zatwierdzenia w Git."
fi

echo "=== 5/5 Wysyłka na GitHub ==="
if [ -n "$REMOTE_URL" ]; then
  if git remote get-url origin >/dev/null 2>&1; then
    git remote set-url origin "$REMOTE_URL"
  else
    git remote add origin "$REMOTE_URL"
  fi
  git push -u origin main
  echo "Gotowe! Kod wypchnięty na: $REMOTE_URL"
  echo "Włącz GitHub Pages w Settings -> Pages -> Source: GitHub Actions, aby aktywować demo online."
else
  echo "Lokalne repozytorium Git jest gotowe i zweryfikowane."
  echo "Aby wypchnąć je na GitHub, uruchom:"
  echo "  ./scripts/publish-github.sh https://github.com/<TWOJ_LOGIN>/<NAZWA_REPO>.git"
fi
