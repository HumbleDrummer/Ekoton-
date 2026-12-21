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

# Skan sekretów (klucze API, tokeny, klucze prywatne) przez scripts/check-secrets.mjs
if [ -f "scripts/check-secrets.mjs" ]; then
  node scripts/check-secrets.mjs
else
  echo "BŁĄD: Brak skryptu scripts/check-secrets.mjs!"
  exit 1
fi

echo "=== 2/5 TypeScript Lint & Testy Automatyczne ==="
npm run lint
npm test

echo "=== 3/5 Testowy Build Produkcyjny (Edycja Publiczna) ==="
PUBLIC_RELEASE_MODE=true npm run build

echo "=== 4/5 Weryfikacja Staged Files (bez git add -A) ==="
if [ ! -d ".git" ]; then
  git init -b main
fi

# Usuń z indeksu ewentualne pliki prywatne gdyby kiedykolwiek zostały dodane
git rm --cached --ignore-unmatch .env .env.local OWNER_GUIDE.local.md >/dev/null 2>&1 || true

# Nie używaj `git add -A`: wymagaj wcześniejszego jawnego `git add <plik...>` przez właściciela
if git diff --cached --quiet; then
  echo "INFO: Brak jawnie dodanych (staged) plików. Użyj ręcznie: git add <pliki> przed publikacją (skrypt nie wykonuje git add -A)."
  exit 0
fi

# Podwójna weryfikacja zawartości staged przed commitem
if git diff --cached --name-only | grep -E "^(\.env(\..+)?|OWNER_GUIDE\.local\.md|.*\.(pem|key|p12|pfx)|id_rsa.*)$" | grep -v "^\.env\.example$"; then
  echo "BŁĄD KRYTYCZNY: Plik prywatny lub klucz trafił do staged files! Przerywam."
  exit 1
fi

git commit -m "chore: prepare public Ekotone 3D release (CI, Pages, UI & Voice)"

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
