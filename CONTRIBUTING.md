# Contributing to Ekotone 3D (`PL` / `EN`)

Dziękujemy za zainteresowanie projektem **Ekotone 3D**! Projekt jest rozwijany dwujęzycznie (**Polski** i **English**) pod licencją **Apache License 2.0** z pełnym poszanowaniem ochrony marki (`./TRADEMARKS.md`) oraz bezpieczeństwa wersji publicznej (`./SECURITY.md`).

## Szybka konfiguracja lokalna / Local Setup

```bash
npm install
cp .env.example .env
npm run dev
```

## Zasady prawne i DCO / Licensing & Developer Certificate of Origin

1. **Apache 2.0 (Inbound = Outbound)**: Wysyłając wkład (Pull Request, poprawkę, kod lub dokumentację), potwierdzasz, że podlega on warunkom **Apache License 2.0** (Sekcja 5 — *Submission of Contributions*).
2. **Brak przeniesienia praw do znaku / Trademark Policy**: Praca nad projektem nie nadaje praw do używania nazw i oznaczeń **Ekotone**, **Ekotone 3D** ani **Puffik** poza zakresem dozwolonym w [`TRADEMARKS.md`](./TRADEMARKS.md).
3. **Podpis DCO w commitach / DCO Sign-Off**: Zalecamy dodawanie podpisu potwierdzającego autorstwo zmian:
   ```text
   Signed-off-by: Twoje Imie <twoj-email@domena>
   ```

## Zasady przed wysłaniem Pull Requesta / PR Guidelines

1. **Testy i kompilacja / Checks**: Przed zgłoszeniem zmian uruchom `npm run lint`, `npm test` oraz `npm run build`.
2. **Dwujęzyczność / Bilingual UI**: Wszystkie nowe etykiety interfejsu dodawaj jednocześnie dla wersji `pl` i `en` w słowniku tłumaczeń (`src/config/i18n.js`).
3. **Bezpieczeństwo / Security Hygiene**: Nigdy nie umieszczaj kluczy API (`GEMINI_API_KEY`, `ADMIN_UNLOCK_SECRET`) w kodzie przeglądarkowym ani nie modyfikuj `.gitignore` w sposób osłabiający ochronę plików `.env` i `*.local.md`. Luki zgłaszaj wyłącznie prywatnie zgodnie z [`SECURITY.md`](./SECURITY.md) (**znakhumbledrummer (HumbleDrummer)** — `znakhumbledrummer@gmail.com`).
4. **Dostępność i Mobile / A11y & Mobile**: Zachowaj cele dotykowe ≥ 44px w widoku mobilnym oraz obsługę klawiatury bez pułapek fokusu.
