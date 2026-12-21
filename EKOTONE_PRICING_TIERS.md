# EKOTONE 3D — Poziomy Licencji i Cennik (DRAFT)

- **Źródło prawdy w kodzie:** `commerceConfig.cjs` (synchronizowane z `/api/commerce/catalog`)
- **Status zatwierdzenia:** `DRAFT — OWNER APPROVAL REQUIRED`
- **Waluta bazowa:** `PLN`
- **Uwaga podatkowa:** Ceny mają charakter roboczy; status netto/brutto zależy od formy prawnej i rejestracji VAT właściciela (`LEGAL / TAX REVIEW REQUIRED`).

---

## 1. Zestawienie 4 poziomów licencji (scenariusz `MARKET`)

| Cecha | `PERSONAL` | `PROFESSIONAL` | `BUSINESS_STUDIO` | `ENTERPRISE` |
| --- | --- | --- | --- | --- |
| **Użytek komercyjny** | NIE (wyłącznie prywatny / nauka) | **TAK** (1 twórca / freelancer) | **TAK** (zespół / agencja / studio) | **TAK** (organizacja / B2B) |
| **Liczba stanowisk (seats)** | 1 | 1 | 5 | Indywidualna |
| **Maks. aktywnych urządzeń** | 1 | 2 | 10 | Indywidualna |
| **Licencja wieczysta (12 mies. aktualizacji)** | **199,00 PLN** | **699,00 PLN** | **2 499,00 PLN** | Wycena indywidualna |
| **Subskrypcja roczna** | **99,00 PLN / rok** | **349,00 PLN / rok** | **1 299,00 PLN / rok** | Orientacyjnie od **6 900 PLN / rok** |
| **Subskrypcja miesięczna** | **19,00 PLN / mies.** | **49,00 PLN / mies.** | **149,00 PLN / mies.** | Wycena indywidualna |
| **Odnowienie aktualizacji (po 12 mies. na wieczystej)** | ~30% ceny (`~60 PLN / rok`) | ~30% ceny (`~210 PLN / rok`) | ~30% ceny (`~750 PLN / rok`) | Umowa SLA |
| **Wsparcie** | Dokumentacja + e-mail (best-effort) | Priorytetowy e-mail (do 48h roboczych) | Dedykowany e-mail + podstawowe wsparcie wdrożeniowe | Indywidualne SLA |
| **Automatyczne zamówienie w portalu** | TAK (przelew) | TAK (przelew) | TAK (przelew) | NIE (wyłącznie kontakt / oferta) |

---

## 2. Ograniczenia wspólne (zgodne z `LICENSE` — All Rights Reserved)

- Brak prawa do dalszej odsprzedaży, sublicencjonowania, udostępniania klucza licencyjnego osobom trzecim oraz dystrybucji kodu źródłowego bez odrębnej umowy pisemnej.
- Dostęp do kodu źródłowego repozytorium **nie jest** równoznaczny z licencją komercyjną.
- Przeniesienie licencji między urządzeniami klienta odbywa się w ramach limitu urządzeń poprzez endpoint `POST /api/commerce/licenses/:id/transfer-device` (zapisywane w `auditLog[]`).
- Wersja `ENTERPRISE` jest wyłączona z automatycznego checkoutu (`autoOrderAllowed: false`).

---

## 3. Rozszerzenia i usługi dodatkowe (nieobowiązkowe, `OWNER APPROVAL REQUIRED`)

- **Dodatkowe stanowisko (`BUSINESS_STUDIO`):** propozycja `450 PLN` (wieczysta) / `240 PLN` (roczna) za 1 seat.
- **Pakiet wdrożeniowy (bezpieczeństwo, HTTPS, proxy, `.env`):** `800 – 4 500 PLN` jednorazowo (indywidualna wycena).
- **Wsparcie utrzymaniowe / SLA:** `300 – 1 500 PLN / mies.`
- **Niestandardowe integracje (AI/API/UI/3D):** wycena godzinowa lub projektowa.

---

## 4. Decyzje wymagane od właściciela

1. Zatwierdzenie ostatecznych kwot w `commerceConfig.cjs` (albo zmiana na scenariusz `CONSERVATIVE` / `PREMIUM`).
2. Określenie, czy ceny są cenami **brutto** (zwolnienie z VAT / działalność nierejestrowana) czy **netto + 23% VAT**.
3. Zatwierdzenie polityki odnowień i rabatów edukacyjnych/promocyjnych.
