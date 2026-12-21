# EKOTONE 3D — Polityka Prywatności (DRAFT — RODO)

> **OSTRZEŻENIE PRAWNE (`LEGAL REVIEW REQUIRED`):** Szkic techniczny. Nie stanowi porady prawnej. Przed uruchomieniem sprzedaży publicznej wymaga uzupełnienia danych administratora i weryfikacji przez prawnika.

## 1. Administrator danych (`OWNER INPUT REQUIRED`)

- Nazwa / Imię i nazwisko: `[OWNER LEGAL NAME REQUIRED]`
- Adres korespondencyjny: `[REGISTERED ADDRESS REQUIRED]`
- NIP / REGON / KRS (jeśli dotyczy): `[TAX / REGISTRY ID REQUIRED]`
- Kontakt w sprawach ochrony danych: `[SUPPORT EMAIL — uzupełniany w EKOTONE OWNER SETUP]`

## 2. Jakie dane przetwarza system zamówień

- Imię i nazwisko lub nazwa firmy nabywcy.
- Adres e-mail (do identyfikacji konta, obsługi zamówienia i licencji).
- Opcjonalnie nazwa firmy i NIP (jeśli klient podaje dane do rozliczenia).
- Historia zamówień, tytuły przelewów, potwierdzone numery referencyjne płatności (bez haseł bankowych, bez danych kart płatniczych i CVV).
- Zapis zgody na regulamin oraz opcjonalnej zgody z art. 38 ust. 1 pkt 13 ustawy o prawach konsumenta (wersja + znacznik czasu).
- Log techniczny aktywacji/transferu urządzeń oraz zdarzeń audytowych.

## 3. Cel i podstawa prawna

- Realizacja umowy sprzedaży licencji i obsługi klienta (art. 6 ust. 1 lit. b RODO).
- Obowiązki podatkowe i księgowe (art. 6 ust. 1 lit. c RODO).
- Zabezpieczenie roszczeń i przeciwdziałanie nadużyciom licencyjnym / replay płatności (art. 6 ust. 1 lit. f RODO).

## 4. Przechowywanie i bezpieczeństwo

- W trybie lokalnym dane zapisywane są w `.commerce-data/store.json` oraz `.commerce-data/owner-config.json` (poza Git, uprawnienia `0600`).
- Tokeny sesji użytkownika i administratora przechowywane są po stronie przeglądarki wyłącznie w pamięci RAM (brak zapisu w `localStorage`).
- Prawa osób, których dane dotyczą (dostęp, sprostowanie, usunięcie, ograniczenie, sprzeciw, skarga do PUODO) i docelowe okresy retencji muszą zostać sfinalizowane przed sprzedażą publiczną.
