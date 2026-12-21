# EKOTONE 3D — Ścieżka Klienta (Customer Journey)

- **Powiązane moduły:** `src/shop/commercePortalModal.js`, `commerceConfig.cjs`, `commerceStore.cjs`, `/api/commerce/*`
- **Główna reguła:** `NO PAYMENT PROOF → NO LICENSE → NO DOWNLOAD`

---

## 9-etapowy przepływ klienta

| Etap | Nazwa etapu | Stan systemu | Działanie użytkownika | Mechanizm weryfikacji / serwera |
| --- | --- | --- | --- | --- |
| 1 | **Odkrycie produktu** | Demo publiczne (`200 OK`) | Przegląda interaktywne demo 3D i zakładkę „Oferta i Licencje” | `GET /api/commerce/catalog` (brak danych bankowych i admina) |
| 2 | **Wybór licencji** | Wybór lokalny w UI | Porównuje `PERSONAL`, `PROFESSIONAL`, `BUSINESS_STUDIO`, `ENTERPRISE` i cykl (`perpetual` / `annual` / `monthly`) | `ENTERPRISE` kieruje wyłącznie do kontaktu indywidualnego |
| 3 | **Złożenie zamówienia** | `PENDING_PAYMENT` | Podaje nabywcę, e-mail, akceptuje regulamin (`draft-2026-12-21`) oraz opcjonalny checkbox art. 38 ust. 1 pkt 13 | `POST /api/commerce/orders` (wymaga `PUBLIC_SALES_ENABLED=true` lub `COMMERCE_LOCAL_MODE=true`); serwer ignoruje cenę/status z klienta |
| 4 | **Instrukcje przelewu** | `PENDING_PAYMENT` | Otrzymuje `orderId`, kwotę w `PLN`, unikalny `transferTitle`, 7-dniowy termin i dane konta (lub `BANK_CONFIG_REQUIRED`) | Dane konta pochodzą wyłącznie z `process.env` — zero hardcode |
| 5 | **Zgłoszenie przelewu** | `PAYMENT_REVIEW` | Po wysłaniu przelewu klika „Zgłoś wykonanie przelewu” | `POST /api/commerce/orders/:id/payment-review` (Bearer token klienta); **nigdy nie ustawia `PAID`** |
| 6 | **Weryfikacja księgowa** | `PAID` | Oczekuje na ręczną weryfikację wpływu bankowego przez właściciela | `POST /api/commerce/admin/orders/:id/confirm-payment` (wyłącznie Bearer token właściciela; dokładna kwota + waluta + unikalny `bankReference`) |
| 7 | **Wydanie licencji** | `LICENSE_ISSUED` | Serwer generuje unikalny `licenseId`, `licenseKey`, limity stanowisk/urządzeń i wpis w `auditLog[]` | Idempotentne — brak podwójnego wydania dla tego samego `bankReference` |
| 8 | **Odblokowanie pobierania** | `DOWNLOAD_AVAILABLE` | Wchodzi w `MOJE KONTO → ZAMÓWIENIA → LICENCJE → POBIERANIE` | `POST /api/commerce/downloads/token` (HMAC-SHA256, TTL 15 min) → `GET /api/commerce/downloads/:token` |
| 9 | **Zarządzanie i obsługa** | `ACTIVE` / `REFUND_*` / `SUSPENDED` / `REVOKED` | Aktywuje/przenosi urządzenie, zgłasza recovery lub zwrot | `/api/commerce/licenses/:id/{activate-device,transfer-device,recovery}` oraz panel admina |

---

## Ścieżki wyjątkowe

- **Brak wpłaty w 7 dni:** przejście w `EXPIRED` (brak licencji i pobierania).
- **Anulowanie przed wpłatą:** `CANCELLED` przez właściciela.
- **Zwrot środków:** `REFUND_PENDING` (zawieszenie licencji) → `REFUNDED` (trwałe cofnięcie licencji `REVOKED` i natychmiastowa blokada nawet ważnych jeszcze tokenów pobierania).
- **Naruszenie warunków:** `SUSPENDED` (tymczasowe zawieszenie) lub `REVOKED` (trwałe).
