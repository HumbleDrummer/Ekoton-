# Ekotone 3D — Symulacja Kwantowa Futra (Demo GitHub)

Publiczna wersja demonstracyjna ograniczona ściśle do **jednej funkcji**: **Symulacji superpozycji i splątania stanów kwantowych futra 3D** dla Ekotone i Puffika. Wszystkie pozostałe panele, menu i narzędzia aplikacji są w trybie Demo ukryte oraz zablokowane, a symulacja uruchamia się automatycznie zaraz po załadowaniu strony.

*Public GitHub demo strictly scoped to **one feature**: live **3D Quantum Fur Superposition & Bell Entanglement Simulation** for Ekotone & Puffik. All other menus, modals, and modules are hidden and locked in Demo mode, and the simulation auto-starts immediately on page load.*

---

## Zakres Demo (1 funkcja) / Scope (1 Feature)

- **Auto-start pary Bella `|Φ+⟩`** z Ekotone i Puffikiem oraz mostem optycznym 3D łączącym oba stworzenia.
- **Efekty shaderowe GLSL na futrze**: dualne barwy stanów własnych `|0⟩` (cyjan) / `|1⟩` (bursztyn), prążki interferencyjne fazy, drgania harmoniczne Rabiego i błysk kolapsu.
- **Kompaktowy pasek HUD u dołu ekranu**:
  - Play / Pauza ewolucji
  - 4 reżimy kwantowe: `Superpozycja`, `Bell |Φ+⟩`, `GHZ 4Q`, `Dekoherecja`
  - Suwak częstości napędu `Ω_R` i przełącznik automatycznej rekoherencji
  - Telemetria `S_CHSH`, `S(ρ)`, `T₂`, rozkład `q₀` / `q₁`
  - Przycisk **Kolaps `|ψ⟩`** oraz bezpośredni kolaps kliknięciem Ekotone lub Puffika w 3D
  - Przycisk zwijania / rozwijania paska (`▾ / ▴`) na mniejszych ekranach

---

## Uruchomienie lokalne / Local Quick Start

```bash
npm install
npm run verify
npm start
```

Otwórz: `http://localhost:3000` *(domyślnie aktywny jest tryb `PUBLIC_RELEASE_MODE=true` prezentujący wyłącznie jednofunkcyjne demo).*

---

## Testy & Wdrożenie GitHub Pages

- **Testy jednostkowe**: `npm test`
- **Test przeglądarkowy E2E**: `PUBLIC_RELEASE_MODE=true npm run test:e2e`
- **GitHub Actions**: `.github/workflows/ci.yml` oraz `.github/workflows/deploy-pages.yml` automatycznie weryfikują i wdrażają statyczne demo na GitHub Pages po wypchnięciu na gałąź `main`.

Aby włączyć hosting online na GitHubie: **Settings → Pages → Source: GitHub Actions**.

---

## Licencja / License

MIT — szczegóły w pliku [`LICENSE`](./LICENSE).
