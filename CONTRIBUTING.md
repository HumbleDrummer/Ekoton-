# Contributing to Ekotone 3D (`PL` / `EN`)

Dziękujemy za zainteresowanie projektem **Ekotone 3D**! Projekt jest rozwijany dwujęzycznie (**Polski** i **English**) z pełnym poszanowaniem bezpieczeństwa wersji publicznej.

## Szybka konfiguracja lokalna / Local Setup

```bash
npm install
cp .env.example .env
npm run dev
```

## Zasady przed wysłaniem Pull Requesta / PR Guidelines

1. **Testy i kompilacja / Checks**: Przed zgłoszeniem zmian uruchom `npm run lint`, `npm test` oraz `npm run build`.
2. **Dwujęzyczność / Bilingual UI**: Wszystkie nowe etykiety interfejsu dodawaj jednocześnie dla wersji `pl` i `en` w słowniku tłumaczeń (`src/config/i18n.js`).
3. **Bezpieczeństwo / Security Hygiene**: Nigdy nie umieszczaj kluczy API (`GEMINI_API_KEY`, `ADMIN_UNLOCK_SECRET`) w kodzie przeglądarkowym ani nie modyfikuj `.gitignore` w sposób osłabiający ochronę plików `.env` i `*.local.md`.
4. **Dostępność i Mobile / A11y & Mobile**: Zachowaj cele dotykowe $\ge 44\text{px}$ w widoku mobilnym oraz obsługę klawiatury bez pułapek fokusu.
