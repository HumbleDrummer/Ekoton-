# EKOTONE 3D — Dane Wymagane od Właściciela

> Cała konfiguracja techniczna, maszyna stanów, walidacja IBAN, panel `EKOTONE OWNER SETUP`, testy i dokumenty robocze zostały już przygotowane.  
> **Nie podawaj haseł bankowych, danych kart, CVV ani sekretów w zwykłym czacie.**

Uzupełnij **wyłącznie** poniższe pozycje w zabezpieczonym panelu **`EKOTONE OWNER SETUP`** (lub w Secret Managerze środowiska produkcyjnego):

1. **Dane rachunku do przelewu** *(Sekcja A w panelu)*:
   - Nazwa odbiorcy / właściciela rachunku
   - IBAN / numer rachunku bankowego *(walidowany lokalnie sumą kontrolną MOD-97; bez potwierdzania własności)*
   - BIC/SWIFT *(opcjonalnie)*
   - Waluta przyjmowanych płatności
2. **Dane sprzedawcy** *(Sekcja B w panelu)*:
   - Imię i nazwisko albo nazwa firmy
   - Adres sprzedawcy
   - NIP *(jeżeli dotyczy)*
   - Status VAT / sposób rozliczenia
3. **E-mail wsparcia** *(Sekcja B w panelu)* — np. potwierdzenie, czy używać `znakhumbledrummer@gmail.com`.
4. **Domena produkcyjna** *(jeśli będzie inna niż lokalny `localhost` / `127.0.0.1`)* — do wpisania w `VITE_ALLOWED_HOSTS` (oraz IP reverse proxy w `TRUSTED_PROXY_IPS`, jeśli używasz proxy).
5. **Akceptacja proponowanego cennika** *(Sekcja C w panelu — jedno kliknięcie: `DRAFT → APPROVED`)* oraz decyzja netto/brutto (VAT).
6. **Zatwierdzenie dokumentów prawnych** *(po przeglądzie prawnika)*:
   - `EKOTONE_LICENSE_DRAFT.md`, `EKOTONE_SALES_TERMS_DRAFT.md`, `EKOTONE_PRIVACY_POLICY_DRAFT.md`
   - Dodatkowo: weryfikacja praw do 14 assetów graficznych w `public/` oraz zależności `LGPL-3.0-or-later` / `MPL-2.0`.
7. **Sekrety produkcyjne (wyłącznie przez Secret Manager, nigdy w czacie ani w Git):**
   - `SESSION_SIGNING_SECRET` *(min. 32 znaki losowego hex)*
   - `ADMIN_UNLOCK_SECRET`
