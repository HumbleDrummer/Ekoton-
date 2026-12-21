# EKOTONE 3D — Instrukcja Aktywacji i Obsługi Licencji

## 1. Uzyskanie licencji

1. Otwórz portal licencji (`Oferta i Licencje`), wybierz poziom (`PERSONAL`, `PROFESSIONAL`, `BUSINESS_STUDIO`) i cykl rozliczeniowy.
2. W zakładce `Zamówienie / Przelew` złóż zamówienie — otrzymasz `orderId`, kwotę w `PLN`, unikalny `transferTitle` oraz instrukcje przelewu (jeśli rachunek został skonfigurowany).
3. Wykonaj przelew wpisując dokładnie podany `transferTitle` i opcjonalnie zgłoś wykonanie przelewu (`PAYMENT_REVIEW`).
4. Po ręcznej weryfikacji rzeczywistego wpływu środków przez administratora serwer automatycznie:
   - zmienia status zamówienia na `PAID → LICENSE_ISSUED → DOWNLOAD_AVAILABLE`,
   - generuje klucz licencji w formacie `EKOTONE-<TIER>-XXXX-XXXX-XXXX`,
   - zapisuje potwierdzenie w kolejce powiadomień (e-mail wymaga konfiguracji SMTP na produkcji).

## 2. Pobieranie i podgląd licencji

1. Przejdź do `Moje Konto → Licencje → Pobieranie`.
2. Kliknij `Pobierz manifest licencji` — serwer wygeneruje ograniczony czasowo (15 min), podpisany HMAC-SHA256 token pobierania.
3. Aktualnie dostępny artefakt to podpisany manifest licencyjny JSON (`SPEC_ONLY_NO_INSTALLER`), ponieważ w repozytorium nie istnieje jeszcze podpisany instalator desktopowy.

## 3. Aktywacja, przeniesienie i odzyskiwanie urządzeń

- **Aktywacja urządzenia:** `POST /api/commerce/licenses/:id/activate-device` (sprawdza limit `maxDevices` przypisany do poziomu licencji).
- **Transfer na nowe urządzenie:** `POST /api/commerce/licenses/:id/transfer-device` (podmienia `oldDeviceId` na `newDeviceId` w ramach tego samego limitu).
- **Zgłoszenie odzyskiwania licencji:** `POST /api/commerce/licenses/:id/recovery` (trafią do kolejki właściciela `PENDING_OWNER_REVIEW`).
