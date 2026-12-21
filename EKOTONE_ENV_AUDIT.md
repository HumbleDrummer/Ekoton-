# EKOTONE 3D — Rejestr Zmiennych Środowiskowych (Audyt i Konfiguracja)

- **Data weryfikacji:** `2026-12-21`
- **Zakres:** `envLoader.cjs`, `server.js`, `releaseAuthCore.cjs`, `securityMiddlewareCore.cjs`, `vite.config.ts`, `commerceConfig.cjs`, `commerceStore.cjs`, `ownerConfigStore.cjs`, `.env.example`, `.env` (lokalny, wykluczony przez `.gitignore`).
- **Bezpieczeństwo:** Żadna wartość tajna nie jest zapisana w Git ani ujawniona w tym dokumencie; istniejące zmienne procesu (`GEMINI_API_KEY`, `PORT`) są zachowane bez zmian.

| VARIABLE | REQUIRED | PURPOSE | SECRET | CONFIGURED | TESTED |
| --- | --- | --- | --- | --- | --- |
| `PORT` | NIE (domyślnie `3000`) | Port nasłuchu serwera HTTP Node.js | NIE | `SET (8080 w procesie)` | `YES` |
| `PUBLIC_RELEASE_MODE` | TAK | Tryb bezpieczny / produkcyjny (`true`) | NIE | `SET (true w .env + fallback kodu)` | `YES` |
| `SESSION_SIGNING_SECRET` | TAK (prod) | Podpis HMAC sesji, manifestów i tokenów pobierania (min. 32 znaki) | **TAK** | **`BLOCKED — brak uprawnień do zapisu w Secret Managerze`** | `YES (fail-closed 503 + valid/wrong/restart)` |
| `ADMIN_UNLOCK_SECRET` | TAK (prod) | Tajny klucz logowania właściciela (`Panel Administratora`, `EKOTONE OWNER SETUP`) | **TAK** | **`BLOCKED — brak uprawnień do zapisu w Secret Managerze`** | `YES` |
| `REQUIRE_AUTH_FOR_AI` | TAK (bezpieczeństwo AI) | Wymusza autoryzację właściciela na `/api/gemini/*` i `/api/browser/extract` | NIE | **`SET (true w .env + fail-closed w kodzie)`** | `YES` |
| `TRUST_PROXY` | TAK (bezpieczeństwo IP) | Blokuje ufanie nagłówkowi `X-Forwarded-For` bez zaufanego proxy | NIE | **`SET (false w .env + fail-closed w kodzie)`** | `YES` |
| `TRUSTED_PROXY_IPS` | OPCJONALNIE (tylko gdy `TRUST_PROXY=true`) | Jawna lista IP zaufanego reverse proxy | NIE | `POMINIĘTE (TRUST_PROXY=false)` | `YES` |
| `VITE_ALLOWED_HOSTS` | TAK (Vite dev) | Dozwolone hosty serwera deweloperskiego (bez wildcardów) | NIE | **`SET (localhost, 127.0.0.1 oraz oba potwierdzone hosty podglądu środowiska w .env)`** | `YES` |
| `GEMINI_API_KEY` | OPCJONALNIE (dla AI) | Klucz API Gemini po stronie serwera | **TAK** | `SET (zachowany w procesie, len=46, nieujawniony)` | `YES (zachowanie wartości)` |
| `PUBLIC_SALES_ENABLED` | TAK (bramka sprzedaży) | Utrzymuje sprzedaż publiczną wyłączoną (`false`) | NIE | **`SET (false w .env + domyślnie w kodzie)`** | `YES` |
| `VITE_BASE_PATH` | OPCJONALNIE (domyślnie `/`) | Ścieżka bazowa bundla (używana m.in. przez GitHub Pages workflow) | NIE | `DOMYŚLNA (/)` | `YES (build)` |
| `COMMERCE_LOCAL_MODE` | OPCJONALNIE (testy) | Lokalny tryb testowy zamówień | NIE | `DOMYŚLNA (false)` | `YES` |
| `COMMERCE_DATA_PATH` / `OWNER_CONFIG_PATH` | OPCJONALNIE | Ścieżki plików `.commerce-data/*.json` (w `.gitignore`) | NIE | `DOMYŚLNE (.commerce-data/)` | `YES` |
| `BANK_*` (przelew) | NIE w `.env` | Dane rachunku bankowego (wypełniane w `EKOTONE OWNER SETUP`) | **TAK** | `POZOSTAWIONE DLA WŁAŚCICIELA W PANELU` | `YES` |

## Czynności wymagane wyłącznie od właściciela (Secret Manager)

Ponieważ to środowisko nie udostępnia zapisu do produkcyjnego Secret Managera, wykonaj lokalnie na własnym komputerze (bez wklejania wyników do czatu ani do Git) i wklej do panelu **Secrets**:

```bash
# 1. Wygeneruj SESSION_SIGNING_SECRET (256-bit hex):
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

# 2. Wygeneruj ADMIN_UNLOCK_SECRET (np. 192-bit hex lub własne silne hasło min. 12 znaków):
node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"
```

Upewnij się także w docelowym środowisku produkcyjnym, że `REQUIRE_AUTH_FOR_AI=true`, `TRUST_PROXY=false`, `PUBLIC_RELEASE_MODE=true`, `PUBLIC_SALES_ENABLED=false` oraz `VITE_ALLOWED_HOSTS` zawiera wyłącznie zatwierdzone domeny.
