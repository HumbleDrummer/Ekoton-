# EKOTONE 3D — Projekt Regulaminu Sprzedaży PL/EU (DRAFT)

> **OSTRZEŻENIE PRAWNE (`LEGAL REVIEW REQUIRED`):** Szkic opracowany na potrzeby architektury systemu zamówień Ekotone 3D. **Nie stanowi porady prawnej.** Przed publikacją lub uruchomieniem sprzedaży wymaga weryfikacji przez prawnika oraz uzupełnienia danych Sprzedawcy i rachunku bankowego.

- **Wersja techniczna w kodzie (`commerceConfig.cjs`):** `draft-2026-12-21`
- **Data sprawdzenia podstaw prawnych i progów:** `2026-12-21`
- **Status sprzedaży publicznej:** `DISABLED (NO-GO)`

---

## 1. Zweryfikowane podstawy prawne PL/EU (sprawdzone 2026-12-21)

1. **Ustawa z 30 maja 2014 r. o prawach konsumenta — art. 38 ust. 1 pkt 13** (źródła: `lex.pl`, `biznes.gov.pl`):
   - Utrata 14-dniowego prawa odstąpienia od umowy w przypadku treści cyfrowych niedostarczanych na nośniku materialnym wymaga **łącznego** spełnienia 5 przesłanek:
     1. Umowa dotyczy odpłatnych treści cyfrowych niedostarczanych na nośniku materialnym.
     2. Konsument wyraził **uprzednią wyraźną zgodę** na rozpoczęcie spełniania świadczenia przed upływem 14 dni.
     3. Przedsiębiorca poinformował konsumenta przed zawarciem umowy o utracie prawa odstąpienia.
     4. Konsument potwierdził przyjęcie tej informacji do wiadomości (np. osobny, **niezaznaczony domyślnie** checkbox w formularzu zamówienia — zaimplementowany w `src/shop/commercePortalModal.js`).
     5. Przedsiębiorca przekazał potwierdzenie zgody **na trwałym nośniku** (np. e-mail — art. 15 ust. 1–2 / art. 21 ust. 1 ustawy).
   - **Uwaga wdrożeniowa:** W aktualnej wersji lokalnej brak jeszcze automatycznej wysyłki e-mail (SMTP), dlatego **nie wolno** uznawać konsumenta za pozbawionego prawa odstąpienia bez wysłania potwierdzenia na trwałym nośniku!

2. **Działalność nierejestrowana (jeśli właściciel nie ma JDG/spółki)** (źródła: `biznes.gov.pl`, `podatki.gov.pl`):
   - 2025 r.: limit miesięczny = 75% płacy minimalnej (`3 499,50 zł` brutto/mies.).
   - **Od 1 stycznia 2026 r.:** zmiana na **limit kwartalny = 225% płacy minimalnej = `10 813,50 zł` brutto/kwartał** (przy płacy minimalnej 2026 r. `4 806 zł` brutto).
   - Rozliczenie roczne w **PIT-36** + obowiązek prowadzenia uproszczonej ewidencji sprzedaży.

3. **Zwolnienie podmiotowe z VAT (art. 113 ustawy o VAT)** (źródła: `podatki.gov.pl`, `biznes.gov.pl`):
   - 2025 r.: `200 000 zł` / rok.
   - **Od 1 stycznia 2026 r.:** **`240 000 zł` / rok** (z zastrzeżeniem wyłączeń ustawowych z art. 113 ust. 13, w tym oceny czy dana usługa/licencja podlega wyłączeniu).

---

## 2. Dane Sprzedawcy (DO UZUPEŁNIENIA — `OWNER INPUT REQUIRED`)

- Nazwa / Imię i nazwisko: `[OWNER LEGAL NAME REQUIRED]`
- Adres do korespondencji i reklamacji: `[REGISTERED ADDRESS REQUIRED]`
- NIP / REGON / KRS (jeśli dotyczy): `[TAX / REGISTRY ID REQUIRED]`
- E-mail kontaktowy i reklamacyjny: `znakhumbledrummer@gmail.com`
- Numer rachunku bankowego: **wyłącznie przez zmienne środowiskowe `BANK_IBAN` / `BANK_BENEFICIARY_NAME` (brak hardcode w repozytorium)**.

---

## 3. Składanie zamówień i płatność przelewem tradycyjnym

1. Złożenie zamówienia tworzy rekord w stanie `PENDING_PAYMENT` z unikalnym identyfikatorem (`orderId`), unikalnym tytułem przelewu (`transferTitle`) oraz 7-dniowym terminem opłacenia.
2. Zgłoszenie przez Klienta wykonania przelewu zmienia stan na `PAYMENT_REVIEW` i **nie powoduje** wydania licencji.
3. Wydanie licencji (`PAID → LICENSE_ISSUED → DOWNLOAD_AVAILABLE`) następuje **wyłącznie** po ręcznym potwierdzeniu zaksięgowania pełnej kwoty w prawidłowej walucie (`PLN`) z unikalnym numerem referencyjnym przelewu przez administratora.
4. Nieopłacone zamówienia po upływie terminu mogą zostać oznaczone jako `EXPIRED`.

---

## 4. Dostawa cyfrowa i pobieranie

1. Po potwierdzeniu płatności w panelu `Moje Konto → Licencje → Pobieranie` udostępniane są podpisane tokenem HMAC-SHA256, ograniczone czasowo (15 min) linki pobierania.
2. **Stan bieżący repozytorium:** nie istnieje jeszcze podpisany instalator desktopowy (`.exe`/`.msi`/`.dmg`/`.AppImage`). Do czasu jego zbudowania pobierany jest podpisany manifest licencyjny JSON. Sprzedaż publiczna nie powinna być uruchamiana, dopóki klient nie otrzyma kompletnego, opisanego produktu.

---

## 5. Reklamacje, zwroty i odstąpienie od umowy

1. Reklamacje można składać na adres e-mail `znakhumbledrummer@gmail.com` (termin odpowiedzi: `[np. 14 dni dla konsumentów — do zatwierdzenia prawnego]`).
2. W przypadku zwrotu środków zamówienie przechodzi w stan `REFUND_PENDING`, a po zaksięgowaniu zwrotu w `REFUNDED`, co powoduje automatyczne cofnięcie licencji (`REVOKED`) i zablokowanie pobierania.
3. Konsument zachowuje ustawowe 14-dniowe prawo odstąpienia, chyba że spełniono łącznie wszystkie 5 warunków art. 38 ust. 1 pkt 13 (w tym potwierdzenie na trwałym nośniku).

---

## 6. Ochrona danych osobowych (RODO)

1. Administrator danych: `[OWNER LEGAL NAME REQUIRED]`.
2. Zakres przetwarzania (minimalizacja danych): imię i nazwisko / nazwa firmy, e-mail, opcjonalnie dane do faktury, historia zamówień i log audytowy (bez numerów kart płatniczych).
3. Podstawa prawna, okres retencji dokumentów podatkowych, polityka cookies i prawa podmiotów danych (art. 15–22 RODO) muszą zostać opisane w oddzielnej **Polityce Prywatności** przed uruchomieniem sprzedaży (`OWNER / LEGAL REVIEW REQUIRED`).
