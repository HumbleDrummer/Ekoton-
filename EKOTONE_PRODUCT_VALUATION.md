# EKOTONE 3D — Wycena Produktu (DRAFT)

- **Projekt:** Ekotone 3D (`package.json`: `"name": "fursim"`, wersja `1.0.0`)
- **Data analizy i weryfikacji źródeł rynkowych:** 2026-12-21
- **Status:** `DRAFT — OWNER APPROVAL REQUIRED`
- **Status sprzedaży publicznej:** `DISABLED (NO-GO)`
- **Zasada podatkowa:** wszystkie kwoty w PLN poniżej mają charakter **roboczych kwot referencyjnych (szacunków)**. To, czy stanowią kwotę **netto** czy **brutto**, zależy od aktualnej formy rozliczenia właściciela (działalność nierejestrowana / zwolnienie podmiotowe VAT art. 113 / czynny podatnik VAT) — wymaga decyzji właściciela i konsultacji z księgowym.

---

## 1. Rzeczywista wartość techniczna repozytorium (zweryfikowana w kodzie)

- **Rozmiar kodu źródłowego:** `src/` ~`2.4M` (80 modułów `.js`), `public/` ~`1.6M`, build produkcyjny `dist/` ~`11M`.
- **Rdzeń technologiczny:** React `19.0.1`, Vite `8.4.4`, TypeScript `7.0.2` (`checkJs: true`, `strict: true`), Three.js `0.169.0` (WebGL2/GPGPU, shader futra Marschnera), D3 `7.9.2`, PWA (`vite-plugin-pwa`).
- **Moduły unikatowe:** interaktywna symulacja 3D z obsługą ograniczeń GPU, tryby studyjne/natura/AR, moduł głosu i stanów kwantowych futra, warstwa bezpieczeństwa serwera (`securityMiddlewareCore.cjs`, `releaseAuthCore.cjs`), nowy lokalny system zamówień/licencji/przelewów (`commerceConfig.cjs`, `commerceStore.cjs`, `/api/commerce/*`, `src/shop/commercePortalModal.js`).
- **Istotne ograniczenia ograniczające obecną cenę:**
  - Brak natywnego instalatora desktopowego (`.exe`, `.msi`, `.dmg`, `.AppImage`) — dystrybucja to aplikacja Web/PWA.
  - Duże moduły wymagające dalszej refaktoryzacji (`HUD.js`, `voiceEngine.js`, `main.js`).
  - Brak zweryfikowanego pochodzenia dla 14 statycznych assetów w `public/`.
  - Brak wdrożonej bramki płatności PSP i automatycznej wysyłki e-mail (SMTP).

---

## 2. Porównanie rynkowe (źródła sprawdzone 2026-12-21)

| Produkt | Model licencjonowania | Ceny publiczne (sprawdzone 2026-12-21) | Źródła |
| --- | --- | --- | --- |
| **Spline 3D** | Subskrypcja SaaS / seat | Free `$0` (watermark); Hobby `$12`/seat/mies. (rocznie) / `$15` (mies.); Pro `$25`/seat/mies. (rocznie) / `$30` (mies., eksport GLTF/USDZ/code); Max `$60`/seat/mies. (rocznie) / `$70` (mies.); Enterprise: indywidualna wycena (`UNKNOWN`) | `spline.design` |
| **Rive** | Subskrypcja SaaS / seat | Free `$0` (splash screen); Cadet `$9`/seat/mies. (rocznie = `$108`/rok) / `$17` (mies., max 3 seaty); Voyager `$32–$49`/seat/mies. (`~$384–$588`/rok, do 25 seatów); Enterprise `$1,440`/seat/rok (`~$120`/mies. rocznie, SSO/SOC 2/LTS) | `rive.app` |
| **Live2D Cubism PRO** | Subskrypcja (brak klasycznej wieczystej) | Indie (przychód `< ¥10M JPY`): `~$15.99`/mies., `~$100`/rok, `~$227–$260` (plan 3-letni); Business (`≥ ¥10M JPY`): cena za portalem (`UNKNOWN`) | `live2d.com`, `kudos.tv` |

**Wnioski z porównania:** Ekotone 3D jest wyspecjalizowanym silnikiem/aplikacją 3D z uruchomieniem lokalnym (WebGL2/PWA), a nie dojrzałą platformą SaaS z chmurową współpracą zespołową jak Spline czy Rive. Racjonalna wycena startowa powinna plasować się **poniżej** Enterprise/Max SaaS, z przewagą opcji **wieczystej licencji lokalnej** (co wyróżnia ofertę na tle abonamentów konkurencji).

---

## 3. Scenariusze wyceny pojedynczych licencji (PLN — DRAFT)

| Poziom / cykl | `CONSERVATIVE` (wejście) | `MARKET` (referencyjny w `commerceConfig.cjs`) | `PREMIUM` (po instalatorze i audycie) |
| --- | ---: | ---: | ---: |
| **Personal** (wieczysta) | 149 PLN | **199 PLN** | 279 PLN |
| **Personal** (roczna) | 74 PLN | **99 PLN** | 139 PLN |
| **Personal** (miesięczna) | 14 PLN | **19 PLN** | 27 PLN |
| **Professional** (wieczysta) | 489 PLN | **699 PLN** | 1 014 PLN |
| **Professional** (roczna) | 244 PLN | **349 PLN** | 506 PLN |
| **Professional** (miesięczna) | 34 PLN | **49 PLN** | 71 PLN |
| **Business / Studio** (wieczysta, 5 seatów) | 1 799 PLN | **2 499 PLN** | 3 998 PLN |
| **Business / Studio** (roczna, 5 seatów) | 935 PLN | **1 299 PLN** | 2 078 PLN |
| **Business / Studio** (miesięczna, 5 seatów) | 107 PLN | **149 PLN** | 238 PLN |
| **Enterprise / Custom** | indywidualna wycena | indywidualna wycena (orientacyjnie od **6 900 PLN / rok**) | indywidualna wycena |

*(Wszystkie kwoty: `DRAFT — OWNER APPROVAL REQUIRED`; status VAT/netto/brutto warunkowy.)*

---

## 4. Rozróżnienie: licencja vs projekt vs kod źródłowy vs usługi

| Przedmiot wyceny | Szacowany zakres (PLN, `DRAFT`) | Uwagi |
| --- | --- | --- |
| **Pojedyncza licencja użytkowa** | 199 – 2 499 PLN (wg poziomu powyżej) | Nabywca otrzymuje prawo używania, nie prawa własności kodu |
| **Wdrożenie / konfiguracja (Setup)** | 800 – 4 500 PLN (jednorazowo) | Konfiguracja proxy, `.env`, HTTPS, `TRUSTED_PROXY_IPS`, szkoleń |
| **Utrzymanie / wsparcie (SLA)** | 300 – 1 500 PLN / mies. | Aktualizacje bezpieczeństwa, poprawki, reakcja na incydenty |
| **Odnowienie aktualizacji (wieczysta)** | ~30% ceny licencji wieczystej / rok | Po upływie pierwszych 12 miesięcy |
| **Wartość projektu / prac B+R (odtworzeniowa)** | `UNKNOWN — wymaga wyceny audytora IP` | Nie utożsamiać z ceną jednej licencji ani ze sprzedażą praw majątkowych |
| **Sprzedaż wyłączna / pełny kod źródłowy** | `OWNER DECISION REQUIRED` | Wymaga czystego audytu IP (14 assetów `public/*` + licencje OSS LGPL/MPL) |

---

## 5. Warunki przejścia do wyceny `MARKET` → `PREMIUM`

1. Zbudowanie i podpisanie realnych instalatorów desktopowych (np. Windows/macOS/Linux) z sumami SHA-256.
2. Zamknięcie audytu praw do 14 statycznych assetów w `public/` oraz weryfikacja prawna zależności `LGPL-3.0-or-later` / `MPL-2.0`.
3. Uruchomienie produkcyjnego Secret Managera, SMTP i opcjonalnej bramki PSP.
