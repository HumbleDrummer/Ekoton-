# EKOTONE 3D — Specyfikacja Systemu Licencyjnego (11-stanowa maszyna stanów)

- **Implementacja:** `commerceStore.cjs` + `releaseAuthCore.cjs` + `server.js`
- **Magazyn lokalny:** atomowy zapis JSON (plik tymczasowy w tym samym katalogu + `fs.renameSync`), domyślnie `.commerce-data/store.json` (objęty `.gitignore`), z uprawnieniami `0o600`/`0o700`.
- **Dziennik audytowy:** append-only `auditLog[]` (zapisuje zdarzenie, aktora, `orderId`, `licenseId`, znacznik czasu ISO-8601 i szczegóły).

---

## 1. Maszyna stanów zamówienia i licencji

| Stan | Znaczenie | Dozwolone następne stany | Dostęp do pobierania |
| --- | --- | --- | --- |
| `PENDING_PAYMENT` | Zamówienie utworzone, oczekuje na przelew | `PAYMENT_REVIEW`, `PAID`, `CANCELLED`, `EXPIRED` | ZABLOKOWANY |
| `PAYMENT_REVIEW` | Klient zgłosił wykonanie przelewu | `PAID`, `CANCELLED`, `EXPIRED` | ZABLOKOWANY |
| `PAID` | Płatność zweryfikowana (kwota + waluta + ref) | `LICENSE_ISSUED` (atomowo) | ZABLOKOWANY |
| `LICENSE_ISSUED` | Wygenerowano `licenseId` i `licenseKey` | `DOWNLOAD_AVAILABLE` (atomowo), `REFUND_PENDING`, `SUSPENDED`, `REVOKED` | ZABLOKOWANY |
| `DOWNLOAD_AVAILABLE` | Licencja `ACTIVE`, pobieranie odblokowane | `REFUND_PENDING`, `SUSPENDED`, `REVOKED` | **DOZWOLONY (token HMAC)** |
| `REFUND_PENDING` | Rozpoczęto procedurę zwrotu (licencja `SUSPENDED`) | `REFUNDED`, `DOWNLOAD_AVAILABLE` | ZABLOKOWANY |
| `REFUNDED` | Zwrot zakończony (licencja `REVOKED`, stan końcowy) | brak | ZABLOKOWANY |
| `EXPIRED` | Przekroczono 7-dniowy termin płatności | brak | ZABLOKOWANY |
| `CANCELLED` | Anulowano przed płatnością | brak | ZABLOKOWANY |
| `SUSPENDED` | Tymczasowe zawieszenie licencji przez admina | `DOWNLOAD_AVAILABLE`, `REVOKED` | ZABLOKOWANY |
| `REVOKED` | Trwałe cofnięcie licencji (stan końcowy) | brak | ZABLOKOWANY |

---

## 2. Operacje cyklu życia licencji

- **Wydanie (`confirmPaymentAndIssueLicense`):** format klucza `EKOTONE-<TIER>-XXXX-XXXX-XXXX`, limity `seats`/`maxDevices` pobierane z `commerceConfig.cjs`.
- **Aktywacja urządzenia (`POST /api/commerce/licenses/:id/activate-device`):** idempotentna dla tego samego `deviceId`; blokuje przekroczenie `maxDevices` (`409`).
- **Transfer urządzenia (`POST /api/commerce/licenses/:id/transfer-device`):** podmienia wskazany `oldDeviceId` na `newDeviceId` w ramach tego samego limitu.
- **Recovery (`POST /api/commerce/licenses/:id/recovery`):** rejestruje zgłoszenie `PENDING_OWNER_REVIEW` w kolejce administratora.
- **Zawieszenie / cofnięcie / reaktywacja (`POST /api/commerce/admin/licenses/:id/status`):** wyłącznie dla właściciela (Bearer token). Reaktywacja dozwolona tylko z `SUSPENDED` — `REVOKED` jest nieodwracalny.

---

## 3. Ograniczenia obecnej wersji lokalnej

- Lokalny plik JSON **nie zastępuje** docelowej produkcyjnej bazy danych ACID (np. PostgreSQL) przy dużym ruchu lub wieloinstancyjnym skalowaniu.
- Brak jeszcze automatycznej wysyłki powiadomień e-mail (SMTP) o zmianach stanu.
- Brak jeszcze zadania harmonogramu (cron) automatycznie wygaszającego zamówienia po upływie terminu — obecnie wygaszenie sprawdzane jest przy próbie zgłoszenia przelewu oraz poprzez wywołanie administracyjne.
