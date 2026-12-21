# EKOTONE 3D — Specyfikacja Systemu Pobierania i Portalu Klienta

- **Architektura:** `MY ACCOUNT → MY ORDERS → MY LICENSES → MY DOWNLOADS`
- **Moduły:** `src/shop/commercePortalModal.js`, `server.js` (`/api/commerce/account`, `/api/commerce/downloads/token`, `/api/commerce/downloads/:token`), `commerceStore.cjs`, `releaseAuthCore.cjs`.

---

## 1. Status instalatorów binarnych (uczciwa weryfikacja repozytorium)

> **WAŻNE:** W repozytorium `/app/applet` **NIE ISTNIEJE** żaden gotowy instalator desktopowy (`.exe`, `.msi`, `.dmg`, `.AppImage` ani podpisane archiwum `.zip` wydania).

- Rzeczywiste zasoby w repozytorium:
  - `src/`: `2.4M` (80 plików `.js`)
  - `public/`: `1.6M`
  - `dist/`: `11M` (zbudowana aplikacja WebGL2 / PWA)
  - `win11ZeroInstallPackager.js`: generuje wyłącznie opis/specyfikację launchera w przeglądarce (nie jest podpisanym binarium Windows).
- Z tego powodu wpis w `commerceConfig.cjs` ma jawny status **`artifactStatus: "SPEC_ONLY_NO_INSTALLER"`**, **`availableBinary: false`**, **`sha256: null`**.
- Endpoint pobierania serwuje aktualnie **podpisany manifest licencyjny JSON** (`ekotone-3d-release-manifest-1.0.0.json`) z nagłówkiem `X-Ekotone-Manifest-SHA256`.

---

## 2. Format i weryfikacja podpisanych tokenów pobierania

1. **Żądanie tokenu:** `POST /api/commerce/downloads/token` (wymaga Bearer tokenu klienta lub właściciela).
   - Sprawdza, czy licencja istnieje, należy do uwierzytelnionego `customerEmail` (brak dostępu między kontami), ma status `ACTIVE`, a powiązane zamówienie ma status `DOWNLOAD_AVAILABLE`.
   - Sprawdza ważność subskrypcji (`expiresAt`).
2. **Podpis kryptograficzny:** `base64url(payload).hmacSha256Hex` z prefiksem domenowym `dl:` przy użyciu `SESSION_SIGNING_SECRET`.
   - **Fail-closed:** jeśli w trybie `PUBLIC_RELEASE_MODE=true` klucz `SESSION_SIGNING_SECRET` jest nieustawiony lub krótszy niż 32 znaki, wydanie i weryfikacja tokenu zwracają `503 Service Unavailable`.
3. **Czas życia (TTL):** domyślnie **15 minut** (`DOWNLOAD_TOKEN_TTL_MS`).
4. **Weryfikacja na żywo (`GET /api/commerce/downloads/:token`):**
   - Weryfikuje podpis HMAC (`timingSafeEqual`).
   - Weryfikuje wygaśnięcie (`410 Gone`).
   - Ponownie odpytuje stan zamówienia i licencji w `commerceStore.cjs` — dlatego zwrot (`REFUNDED`), zawieszenie (`SUSPENDED`) lub cofnięcie (`REVOKED`) **natychmiast unieważniają** nawet wcześniej wydany, niewygasły token!
   - Ustawia `Cache-Control: no-store`, `Content-Disposition: attachment` oraz zapisuje zdarzenie `DOWNLOAD_MANIFEST_SERVED` w `auditLog[]`.

---

## 3. Wymagania przed wydaniem prawdziwych paczek binarnych

1. Zbudować instalator/archiwum produkcyjne w odizolowanym pipeline CI.
2. Wyliczyć i opublikować prawdziwą sumę `SHA-256` artefaktu (oraz podpis kodu Authenticode / Apple Notarization dla binariów desktopowych).
3. Zaktualizować `PACKAGES` w `commerceConfig.cjs` i przenieść przechowywanie dużych plików na prywatny obiekt storage (np. GCS / S3 z presigned URL).
