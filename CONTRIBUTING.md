# Contributing & Submissions (`PL` / `EN`)

Projekt **Ekotone 3D** jest udostępniany na warunkach **Własnościowej Licencji Komercyjnej (All Rights Reserved)** (`./LICENSE`) z pełną ochroną marki (`./TRADEMARKS.md`) oraz bezpieczeństwa wersji publicznej (`./SECURITY.md`).

Kopiowanie, rozpowszechnianie, forkowanie i rozbudowywanie kodu źródłowego poza zakresem publicznego dema jest zabronione bez pisemnej zgody autora lub zakupionej licencji komercyjnej.

## Zgłaszanie uwag i wkładu / Feedback & Submissions

1. **Uwagi i zgłoszenia błędów**: Wskazówki dotyczące działania publicznego dema można przesyłać prywatnie lub w ramach uzgodnionej współpracy z autorem (**znakhumbledrummer (HumbleDrummer)** — `znakhumbledrummer@gmail.com`).
2. **Brak przeniesienia praw do kodu i marki**: Zgłoszenie pomysłu, poprawki lub uwagi nie nadaje żadnych praw do kopiowania, redystrybucji ani wykorzystywania oznaczeń **Ekotone**, **Ekotone 3D**, **Ekon** lub **Puffik** (`./TRADEMARKS.md`).
3. **Warunki dla autoryzowanych współpracowników**: Wszelkie zmiany przekazywane przez osoby upoważnione na piśmie wymagają zachowania pełnej ochrony sekretów oraz przejścia lokalnej weryfikacji:
   ```bash
   npm install
   cp .env.example .env
   npm run lint
   npm test
   PUBLIC_RELEASE_MODE=true npm run build
   ```
4. **Dwujęzyczność / Bilingual UI**: Wszystkie nowe etykiety interfejsu dodawaj jednocześnie dla wersji `pl` i `en` w słowniku tłumaczeń (`src/config/i18n.js`).
5. **Bezpieczeństwo / Security Hygiene**: Nigdy nie umieszczaj kluczy API (`GEMINI_API_KEY`, `ADMIN_UNLOCK_SECRET`) w kodzie przeglądarkowym ani nie modyfikuj `.gitignore` w sposób osłabiający ochronę plików `.env` i `*.local.md`. Luki bezpieczeństwa zgłaszaj wyłącznie prywatnie zgodnie z [`SECURITY.md`](./SECURITY.md).
6. **Dostępność i Mobile / A11y & Mobile**: Zachowaj cele dotykowe ≥ 44px w widoku mobilnym oraz obsługę klawiatury bez pułapek fokusu.
