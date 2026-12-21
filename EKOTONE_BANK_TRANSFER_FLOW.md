# EKOTONE 3D — Specyfikacja Płatności Przelewem Tradycyjnym

- **Tryb:** Ręczna weryfikacja księgowa po stronie właściciela (`MANUAL_BANK_TRANSFER`).
- **Płatności na żywo (Live Payments):** `DISABLED`.
- **Zasada bezwzględna:** `NO PAYMENT PROOF → NO LICENSE`.

---

## 1. Konfiguracja danych bankowych wyłącznie przez zmienne środowiskowe

Żaden numer rachunku bankowego, IBAN, SWIFT, NIP ani adres rejestrowy nie są zapisywane w kodzie źródłowym ani w repozytorium Git.

| Zmienna środowiskowa | Wymagana | Domyślna wartość | Opis |
| --- | --- | --- | --- |
| `PUBLIC_SALES_ENABLED` | TAK | `false` | Włącza przyjmowanie zamówień publicznych (nie ustawiać `true` przed gotowością prawną i bankową) |
| `COMMERCE_LOCAL_MODE` | NIE | `false` | Pozwala na lokalne testy przepływu zamówień bez włączania sprzedaży publicznej |
| `BANK_BENEFICIARY_NAME` | TAK (dla przelewów) | pusta | Oficjalna nazwa odbiorcy zgodna z rachunkiem |
| `BANK_IBAN` | TAK (dla przelewów) | pusta | Numer rachunku IBAN |
| `BANK_SWIFT` | NIE | pusta | Kod BIC/SWIFT (dla przelewów zagranicznych) |
| `BANK_CURRENCY` | NIE | `PLN` | Waluta rozliczeniowa |
| `COMMERCE_DATA_PATH` | NIE | `.commerce-data/store.json` | Ścieżka atomowego magazynu JSON (w `.gitignore`) |

Gdy `BANK_BENEFICIARY_NAME` lub `BANK_IBAN` są puste, system zwraca `status: "BANK_CONFIG_REQUIRED"` i wyraźnie informuje klienta, by **nie wysyłał** środków przed otrzymaniem oficjalnych danych.

---

## 2. Reguły antyfraudowe i anty-duplikacyjne (`commerceStore.cjs`)

1. **Autorytatywna cena po stronie serwera:** klient przesyła wyłącznie `tierId` oraz `billingCycle`; serwer wylicza `amountMinor` i `currency` z `commerceConfig.cjs`.
2. **Klient nigdy nie ustawia `PAID`:** endpoint `POST /api/commerce/orders/:id/payment-review` zmienia stan wyłącznie z `PENDING_PAYMENT` na `PAYMENT_REVIEW`.
3. **Unikalny tytuł przelewu:** każde zamówienie otrzymuje losowy `transferTitle` (`EKOTONE-XXXX-XXXX`).
4. **Ochrona przed powtórzeniem (`bankReference` replay protection):** identyfikator przelewu trafia do `usedBankReferences[]`; ponowne użycie tego samego `bankReference` dla innego zamówienia zwraca `409 Conflict` i jest logowane (`PAYMENT_REPLAY_BLOCKED`).
5. **Ścisła zgodność kwoty i waluty:** `receivedAmountMinor` musi być liczbą całkowitą dokładnie równą `order.amountMinor`, a `currency` dokładnie równe `order.currency` — w przeciwnym razie blokada + log (`PAYMENT_AMOUNT_MISMATCH` / `PAYMENT_CURRENCY_MISMATCH`).
6. **Idempotentność:** ponowne potwierdzenie **tego samego** zamówienia z tym samym `bankReference` zwraca istniejącą licencję bez tworzenia duplikatu.
7. **Brak wycieku IBAN:** `GET /api/commerce/catalog` **nie ujawnia** `BANK_IBAN` ani danych odbiorcy; instrukcje przelewu są zwracane wyłącznie dla konkretnego zamówienia właściciela sesji.

---

## 3. Przewidziany punkt integracji PSP na przyszłość

Warstwa `commerceStore.confirmPaymentAndIssueLicense(...)` jest przygotowana jako wspólny punkt wejścia dla przyszłego webhooka PSP (np. Stripe, Przelewy24, PayU, Tpay) — pod warunkiem dodania kryptograficznej weryfikacji podpisu webhooka po stronie serwera.
