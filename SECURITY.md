# Polityka Bezpieczeństwa / Security Policy (`PL` / `EN`)

Bezpieczeństwo kodu źródłowego, użytkowników oraz infrastruktury **Ekotone 3D** ma najwyższy priorytet.

---

## 1. Zakres wspierany / Supported Scope

| Wersja / Wydanie | Status wsparcia |
| --- | --- |
| Publiczne Demo (`main`, `PUBLIC_RELEASE_MODE=true`) | Wspierane aktywnie |
| Starsze gałęzie / nieoficjalne forki | Niewspierane |

---

## 2. Zgłaszanie podatności / Reporting a Vulnerability

**Nie zgłaszaj luk bezpieczeństwa w publicznych zgłoszeniach (Issues) ani Pull Requestach.**

Wyślij poufne zgłoszenie na adres: **znakhumbledrummer@gmail.com** z tematem `[SECURITY] Ekotone 3D — krótki opis`.

Aby przyspieszyć analizę, dołącz:
- Opis problemu oraz wpływ na użytkownika lub serwer.
- Kroki odtworzenia lub minimalny przykład.
- Informację, czy luka dotyczy publicznego trybu demo (`PUBLIC_RELEASE_MODE=true`) czy konfiguracji serwera.

Docelowy czas odpowiedzi wstępnej: **do 72 godzin**. Po weryfikacji i wydaniu poprawki poinformujemy Cię przed publikacją szczegółów.

---

## 3. Wbudowane mechanizmy ochrony / Built-In Safeguards

- **Izolacja trybu publicznego**: Publiczny build blokuje prywatne panele, narzędzia właściciela, endpointy AI oraz proxy sieciowe przeglądarki.
- **Klucze wyłącznie na serwerze**: Wrażliwe zmienne środowiskowe (`GEMINI_API_KEY`, `ADMIN_UNLOCK_SECRET`, `SESSION_SIGNING_SECRET`) nigdy nie trafiają do kodu przeglądarki.
- **Ochrona serwera HTTP**: Twarde limity rozmiaru żądań JSON, limit prób uwierzytelniania (rate limiting per IP), porównywanie sekretów w stałym czasie, nagłówki bezpieczeństwa (`CSP`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`).
- **Ochrona sieci**: Wyłączone proxy w trybie publicznego demo oraz ścisła blokada protokołów innych niż HTTP/HTTPS, przekierowań i adresów wewnętrznych (IPv4/IPv6).
- **Higiena repozytorium**: Automatyczne sprawdzenia CI blokujące wypychanie plików `.env`, plików prywatnych właściciela oraz weryfikujące integralność dokumentów `LICENSE`, `NOTICE`, `TRADEMARKS.md` i `SECURITY.md`.
- **Ochrona marki i integralności**: Licencja **Apache 2.0** z wyłączeniem praw do znaków towarowych (Sekcja 6), wiążącym plikiem `NOTICE` oraz kontrolą skrótu SHA-256.
