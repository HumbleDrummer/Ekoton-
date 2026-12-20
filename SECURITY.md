# Security Policy · Polityka Bezpieczeństwa

Maintainer / Creator (*Wykonawca*): **znakhumbledrummer (HumbleDrummer)** — **znakhumbledrummer@gmail.com**

---

## English

The security of the **Ekotone 3D** source code, users, and runtime infrastructure is a top priority.

### 1. Supported Versions

| Version / Release | Support Status |
| --- | --- |
| Public Demo (`main`, `PUBLIC_RELEASE_MODE=true`) | Actively supported |
| Older branches / unofficial forks | Unsupported |

### 2. Reporting a Vulnerability

**Do not report security vulnerabilities in public GitHub Issues or Pull Requests.**

Send a confidential report directly to the project creator/maintainer (**znakhumbledrummer (HumbleDrummer)**):
- **Email:** `znakhumbledrummer@gmail.com`
- **Subject:** `[SECURITY] Ekotone 3D — brief summary`

To help us investigate quickly, please include:
- A clear description of the issue and its potential user or server impact.
- Step-by-step reproduction instructions or a minimal proof of concept.
- Whether the issue affects the public demo build (`PUBLIC_RELEASE_MODE=true`) or the server configuration.

We aim to acknowledge reports within **72 hours** and notify you once a verified fix is ready prior to public disclosure.

### 3. Built-In Safeguards

- **Public Demo Isolation:** Public builds lock and hide private panels, owner tools, AI endpoints, and the web fetch proxy.
- **Server-Only Secrets:** Sensitive environment variables (`GEMINI_API_KEY`, `ADMIN_UNLOCK_SECRET`, `SESSION_SIGNING_SECRET`) never enter client bundles.
- **HTTP & Dev Server Parity:** Both the production server (`server.js`) and Vite development middleware (`vite.config.ts`) enforce JSON payload size limits (`413`), per-IP authentication rate limiting (`429`), constant-time secret verification, and security headers (`CSP`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`).
- **Network / SSRF Protection:** Outbound fetch proxy is disabled in public demo mode; strict validation blocks non-HTTP(S) schemes, automatic redirects, localhost, cloud metadata endpoints, and private IPv4/IPv6 ranges.
- **Repository Hygiene:** CI validates that `.env`, private owner guides, legacy demo addresses, and stale license tokens cannot be committed, and checks the presence of `LICENSE`, `NOTICE`, `TRADEMARKS.md`, `SECURITY.md`, `CONTRIBUTING.md`, `.github/CODEOWNERS`, and `.github/dependabot.yml`.
- **Brand & Integrity Protection:** **Apache-2.0** source license (Sections 1–9 preserved verbatim in `LICENSE`) paired with Section 6 trademark reservations (`TRADEMARKS.md`, `NOTICE`) and in-app SHA-256 attestation over the `NOTICE` profile text.

---

## Po polsku (Polityka Bezpieczeństwa)

Bezpieczeństwo kodu źródłowego, użytkowników oraz infrastruktury **Ekotone 3D** ma najwyższy priorytet.

### 1. Zakres wspierany

| Wersja / Wydanie | Status wsparcia |
| --- | --- |
| Publiczne Demo (`main`, `PUBLIC_RELEASE_MODE=true`) | Wspierane aktywnie |
| Starsze gałęzie / nieoficjalne forki | Niewspierane |

### 2. Zgłaszanie podatności

**Nie zgłaszaj luk bezpieczeństwa w publicznych zgłoszeniach (Issues) ani Pull Requestach.**

Wyślij poufne zgłoszenie bezpośrednio do twórcy/opiekuna projektu (**znakhumbledrummer (HumbleDrummer)**):
- **E-mail:** `znakhumbledrummer@gmail.com`
- **Temat:** `[SECURITY] Ekotone 3D — krótki opis`

Aby przyspieszyć analizę, dołącz:
- Opis problemu oraz jego wpływ na użytkownika lub serwer.
- Kroki odtworzenia lub minimalny przykład.
- Informację, czy luka dotyczy publicznego trybu demo (`PUBLIC_RELEASE_MODE=true`) czy konfiguracji serwera.

Docelowy czas odpowiedzi wstępnej: **do 72 godzin**. Po weryfikacji i wydaniu poprawki poinformujemy Cię przed publikacją szczegółów.

### 3. Wbudowane mechanizmy ochrony

- **Izolacja trybu publicznego:** Publiczny build blokuje i ukrywa prywatne panele, narzędzia właściciela, endpointy AI oraz proxy sieciowe przeglądarki.
- **Klucze wyłącznie na serwerze:** Wrażliwe zmienne środowiskowe (`GEMINI_API_KEY`, `ADMIN_UNLOCK_SECRET`, `SESSION_SIGNING_SECRET`) nigdy nie trafiają do kodu przeglądarki.
- **Spójność ochrony HTTP (produkcja + serwer dev):** Zarówno serwer produkcyjny (`server.js`), jak i middleware deweloperskie (`vite.config.ts`) egzekwują limity rozmiaru JSON (`413`), limit prób autoryzacji na adres IP (`429`), porównywanie sekretów w stałym czasie oraz nagłówki bezpieczeństwa (`CSP`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`).
- **Ochrona sieci i SSRF:** Proxy pobierania stron jest wyłączone w trybie publicznego demo, a ścisła walidacja blokuje protokoły inne niż HTTP/HTTPS, automatyczne przekierowania, `localhost`, adresy metadanych chmurowych oraz sieci prywatne IPv4/IPv6.
- **Higiena repozytorium:** Automatyczne sprawdzenia CI blokują wypychanie plików `.env`, plików prywatnych właściciela i nieaktualnych wzmianek oraz weryfikują obecność `LICENSE`, `NOTICE`, `TRADEMARKS.md`, `SECURITY.md`, `CONTRIBUTING.md`, `.github/CODEOWNERS` i `.github/dependabot.yml`.
- **Ochrona marki i integralności:** Licencja **Apache 2.0** (Sekcje 1–9 w oryginalnym brzmieniu w `LICENSE`) z wyłączeniem praw do znaków towarowych (Sekcja 6, `TRADEMARKS.md`, `NOTICE`) oraz kontrolą skrótu SHA-256 profilu `NOTICE` w aplikacji.
