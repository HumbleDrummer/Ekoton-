# EKOTONE 3D — Projekt Licencji Komercyjnej (DRAFT)

> **OSTRZEŻENIE PRAWNE (`LEGAL REVIEW REQUIRED`):** Ten dokument jest technicznym szkicem roboczym (draftem) i **nie stanowi porady prawnej**. Przed rozpoczęciem sprzedaży publicznej treść musi zostać zweryfikowana i uzupełniona przez radcę prawnego / adwokata oraz właściciela praw.

- **Produkt:** Ekotone 3D (nazwa pakietu: `fursim`, wersja `1.0.0`)
- **Spójność metadanych (`LIC-01`):**
  - `LICENSE`: Proprietary Commercial Source & Distribution License — **All Rights Reserved**.
  - `package.json`: `"license": "SEE LICENSE IN LICENSE"`.
  - `package-lock.json` (węzeł główny `packages[""].license`): **skorygowano w Rundzie 3** z nieaktualnego `"Apache-2.0"` na `"SEE LICENSE IN LICENSE"` (licencje pakietów trzecich pozostały nienaruszone).
- **Plan czyszczenia spuścizny `MIT`:** W kodzie występują stare odniesienia do `MIT` (`src/security/sovereignSignatureChain.js`, `src/security/cryptographicSealWidget.js`, aliasy w `src/security/mitLicenseData.js`). Nie zostały zmienione automatycznie ze względu na wpływ architektoniczny — wymagają decyzji właściciela przed wydaniem `v1.0.0`.

---

## 1. Dane Licencjodawcy (DO UZUPEŁNIENIA — `OWNER INPUT REQUIRED`)

- Nazwa / Imię i nazwisko: `[OWNER LEGAL NAME REQUIRED]`
- Forma prawna (działalność nierejestrowana / JDG / sp. z o.o.): `[LEGAL ENTITY REQUIRED]`
- Adres rejestrowy / siedziby: `[REGISTERED ADDRESS REQUIRED]`
- NIP / REGON / KRS (jeśli dotyczy): `[TAX / REGISTRY ID REQUIRED]`
- E-mail kontaktowy (potwierdzony przez właściciela): `znakhumbledrummer@gmail.com`

---

## 2. Przedmiot i zakres licencji

1. Licencjodawca udziela Licencjobiorcy **niewyłącznej, niezbywalnej (z wyjątkiem dozwolonego transferu urządzeń), odpłatnej licencji** na korzystanie z oprogramowania Ekotone 3D zgodnie z opłaconym i zweryfikowanym poziomem (`PERSONAL`, `PROFESSIONAL`, `BUSINESS_STUDIO`, `ENTERPRISE`).
2. Brak dowodu opłacenia i potwierdzenia przez Licencjodawcę oznacza **brak udzielenia licencji** (`NO PAYMENT PROOF → NO LICENSE`).
3. **Zakres komercyjny:**
   - `PERSONAL`: wyłącznie użytek prywatny, edukacyjny, niekomercyjny (1 użytkownik, 1 urządzenie).
   - `PROFESSIONAL`: użytek komercyjny dla 1 osoby fizycznej / twórcy (max 2 urządzenia).
   - `BUSINESS_STUDIO`: użytek komercyjny w organizacji do 5 stanowisk (max 10 urządzeń).
   - `ENTERPRISE`: zgodnie z odrębną umową B2B i SLA.

---

## 3. Ograniczenia

Licencjobiorca nie może:
1. Odsprzedawać, wynajmować, dzierżawić ani sublicencjonować oprogramowania bez pisemnej zgody Licencjodawcy.
2. Publicznie udostępniać kodu źródłowego, kluczy licencyjnych ani tokenów pobierania.
3. Omijać mechanizmów weryfikacji licencji, podpisów HMAC ani limitów urządzeń.
4. Naruszać praw autorskich do znaków towarowych (`TRADEMARKS.md`) i komponentów firm trzecich (`EKOTONE_THIRD_PARTY_NOTICES.md`).

---

## 4. Aktualizacje, wsparcie i wygaśnięcie

1. **Licencja wieczysta:** bezterminowe prawo korzystania z zakupionej wersji głównej + 12 miesięcy aktualizacji bezpieczeństwa i poprawek.
2. **Licencje roczne / miesięczne:** prawo korzystania obowiązuje przez opłacony okres rozliczeniowy.
3. **Cofnięcie / zawieszenie (`SUSPENDED` / `REVOKED`):** w przypadku zwrotu środków (`REFUNDED`), obciążenia zwrotnego lub rażącego naruszenia postanowień licencji dostęp do pobierania i nowych aktualizacji ulega natychmiastowemu zablokowaniu.

---

## 5. Komponenty open-source i zasoby trzecie

Oprogramowanie wykorzystuje komponenty podlegające odrębnym licencjom open-source (m.in. `MIT`, `ISC`, `Apache-2.0`, `BSD`, `MPL-2.0`, `LGPL-3.0-or-later`). Szczegółowy wykaz znajduje się w `THIRD_PARTY_NOTICES.md`, `sbom.json` oraz `EKOTONE_THIRD_PARTY_NOTICES.md`. Niniejsza licencja **nie ogranicza** praw wynikających z licencji komponentów open-source.

---

## 6. Prawo właściwe i jurysdykcja

- Prawo właściwe: `[JURISDICTION REQUIRED — rekomendowane: prawo polskie]`
- Sąd właściwy (B2B): `[COURT JURISDICTION REQUIRED]` (z poszanowaniem bezwzględnie obowiązujących przepisów dotyczących konsumentów).
