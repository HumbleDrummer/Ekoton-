# EKOTONE 3D — Audyt Bezpieczeństwa Systemu Sprzedaży i Środowiska (Rundy 1–3)

- **Data audytu:** `2026-12-21`
- **Zakres:** `/app/applet` — `server.js`, `vite.config.ts`, `releaseAuthCore.cjs`, `securityMiddlewareCore.cjs`, `commerceConfig.cjs`, `commerceStore.cjs`, `src/shop/commercePortalModal.js`, `src/shop/licenseCheckoutModal.js`, `.env.example`, `package-lock.json`.

---

## 1. Zabezpieczenia wdrożone i zweryfikowane

| Obszar | Zagrożenie | Wdrożona mitygacja |
| --- | --- | --- |
| **`SESSION_SIGNING_SECRET`** | Cichy fallback losowego klucza w trybie produkcyjnym (nieunieważnialna spójność, cicha utrata sesji) | W `PUBLIC_RELEASE_MODE=true` brak lub `< 32` znaków powoduje **fail-closed `503`** na podpisywaniu sesji, manifestów i tokenów pobierania (`/healthz` i demo pozostają `200`) |
| **`REQUIRE_AUTH_FOR_AI`** | Przypadkowe wystawienie kosztownych endpointów Gemini bez autoryzacji | Zmieniono domyślną politykę z `=== 'true'` na **`!== 'false'`** w `server.js` i `vite.config.ts` (fail-closed) |
| **`TRUST_PROXY` + `TRUSTED_PROXY_IPS`** | Fałszowanie nagłówka `X-Forwarded-For` i obchodzenie rate limitera | `getClientIp()` ufa `X-Forwarded-For` wyłącznie gdy `TRUST_PROXY=true` **oraz** `req.socket.remoteAddress` znajduje się na jawnej liście `TRUSTED_PROXY_IPS` (pusta lista = ignoruj `X-Forwarded-For`) |
| **`VITE_ALLOWED_HOSTS`** | Domyślny wildcard `.run.app` w dev serverze | Zawężono domyślne `allowedHosts` w `vite.config.ts` do `['localhost', '127.0.0.1']` |
| **Oszustwo płatności / eskalacja stanu** | Klient wysyła `status: "PAID"`, zaniża kwotę lub zmienia walutę | `createOrder()` ignoruje cenę/status z klienta; `payment-review` ustawia wyłącznie `PAYMENT_REVIEW`; `confirmPaymentAndIssueLicense` wymaga Bearer tokenu właściciela + dokładnego `amountMinor` + `currency` + unikalnego `bankReference` |
| **Replay przelewu / duplikacja licencji** | Ponowne użycie jednego numeru przelewu dla 2 zamówień | Lista `usedBankReferences[]` (`409 Conflict` przy powtórzeniu) oraz idempotentność dla tego samego zamówienia |
| **Dostęp między klientami (IDOR)** | Podgląd zamówień, licencji lub pobrań innego klienta | Wszystkie trasy `/api/commerce/account`, `payment-review`, `downloads/token` i `licenses/:id/*` wymagają podpisanego Bearer tokenu klienta i porównują `customerEmail` |
| **Wygasłe lub cofnięte tokeny pobrań** | Pobieranie po zwrocie lub cofnięciu licencji | `verifyAndResolveDownload()` sprawdza HMAC, TTL (`410`), a następnie **na żywo** status zamówienia/licencji w `commerceStore.cjs` (`403` dla `REFUND_PENDING`, `REFUNDED`, `SUSPENDED`, `REVOKED`) |
| **XSS w nowym portalu** | Wstrzyknięcie HTML przez nazwę nabywcy, notatkę lub dane z API | `src/shop/commercePortalModal.js` używa wyłącznie `document.createElement` i `textContent` (zero `innerHTML`) |
| **Przechowywanie tokenów po stronie klienta** | Trwały wyciek tokenu przez `localStorage` | `commercePortalModal.js` trzyma tokeny klienta i właściciela wyłącznie w pamięci RAM |
| **Sekrety w repozytorium** | Wyciek `SESSION_SIGNING_SECRET`, `ADMIN_UNLOCK_SECRET`, kluczy API | `.commerce-data/` w `.gitignore`, brak sekretów w `.env.example`, skan `scripts/check-secrets.mjs` |
| **Zachowanie kontraktu `SHOP-01`** | Powrót fałszywego checkoutu | `src/shop/licenseCheckoutModal.js` nadal zwraca `BLOCKED / paymentVerified: false / canIssuePaidCertificate: false` bez fałszywych danych płatności |

---

## 2. Ryzyka rezydualne (do zamknięcia przed produkcją)

1. **Lokalny magazyn JSON** — brak transakcyjności wieloprocesowej i replikacji (docelowo migrować do PostgreSQL).
2. **Brak HTTPS termination w samym `server.js`** — na produkcji wymagany reverse proxy z TLS i skonfigurowanym `TRUSTED_PROXY_IPS`.
3. **Brak MFA / rotacji haseł dla panelu administratora** — autoryzacja opiera się obecnie na pojedynczym `ADMIN_UNLOCK_SECRET` z `scrypt`/HMAC.
4. **Brak potwierdzeń e-mail (SMTP)** — klient nie otrzymuje jeszcze trwałego nośnika wymaganego dla konsumenta w PL/EU.
5. **14 assetów `public/*` i zależności `LGPL`/`MPL`** — otwarte ryzyko prawne/IP (poza zakresem kodu).
