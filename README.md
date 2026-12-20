# Ekotone 3D — Interaktywne Demo & Symulacja Kwantowa Futra (GitHub)

![Podgląd Ekotone 3D i Puffika w superpozycji kwantowej futra (para Bella |Φ+⟩)](./public/ekotone-preview.jpg)

Publiczna wersja demonstracyjna pokazująca **interaktywnego Ekotone 3D (z Puffikiem)** oraz działającą na żywo **symulację superpozycji i splątania stanów kwantowych futra 3D**. Wszystkie prywatne, administracyjne i zaawansowane panele (Voice Studio, Konsola QPU-25, Terminal, Sklep, ustawienia) pozostają w trybie Demo ukryte oraz zablokowane, a scena uruchamia się automatycznie zaraz po załadowaniu strony.

*Public GitHub demo showcasing **interactive Ekotone 3D (and Puffik)** alongside the live **3D Quantum Fur Superposition & Bell Entanglement Simulation**. All private, admin, and advanced modules (Voice Studio, QPU-25 Lab, Terminal, Shop, settings) remain hidden and locked in Demo mode, and the scene auto-starts immediately on page load.*

---

## Co jest dostępne w Demo / What's Included

### 1. Interaktywny Ekotone 3D (górny pasek + scena)
- **Obrót, zoom i głaskanie futra 3D** myszą lub dotykiem bezpośrednio na scenie.
- **Pasek szybkich reakcji i zabaw**: `Radość`, `Salto 360°` (`Space`), `Drzemka / Obudź`, `Fala wiatru`, przełącznik `1 Stworek / 2 Stworki` (`C`) oraz **Pocztówka PNG** (`P`).
- **Tryb Kino** (`H` / `ESC`) ukrywający oba paski dla czystego podglądu 3D.
- **Podwójne kliknięcie** w Ekotone (salto) lub Puffika (piruet) oraz kliknięcie wywołujące radosną reakcję i kolaps stanu.

### 2. Symulacja Kwantowa Futra 3D (dolny pasek)
- **Auto-start pary Bella `|Φ+⟩`** z Ekotone i Puffikiem oraz mostem optycznym 3D łączącym oba stworzenia.
- **Efekty shaderowe GLSL na futrze**: dualne barwy stanów własnych `|0⟩` (cyjan) / `|1⟩` (bursztyn), prążki interferencyjne fazy, drgania harmoniczne Rabiego i błysk kolapsu.
- **Sterowanie i telemetria**: Play / Pauza, 4 reżimy (`Superpozycja`, `Bell |Φ+⟩`, `GHZ 4Q`, `Dekoherecja`), suwak `Ω_R`, automatyczna rekoherencja, odczyty `S_CHSH`, `S(ρ)`, `T₂`, rozkład `q₀` / `q₁` oraz przycisk **Kolaps `|ψ⟩`**.

---

## Uruchomienie lokalne / Local Quick Start

```bash
npm install
npm run verify
npm start
```

Otwórz: `http://localhost:3000` *(domyślnie aktywny jest tryb `PUBLIC_RELEASE_MODE=true`).*

---

## Testy & Wdrożenie GitHub Pages

- **Testy jednostkowe**: `npm test`
- **Test przeglądarkowy E2E**: `PUBLIC_RELEASE_MODE=true npm run test:e2e`
- **GitHub Actions**: `.github/workflows/ci.yml` oraz `.github/workflows/deploy-pages.yml` automatycznie weryfikują i wdrażają statyczne demo na GitHub Pages po wypchnięciu na gałąź `main`.

Aby włączyć hosting online na GitHubie: **Settings → Pages → Source: GitHub Actions**.

---

## Licencja, Ochrona Znaku i Bezpieczeństwo / License, Trademarks & Security

Ten projekt jest objęty wielowarstwowym pakietem prawnym chroniącym zarówno kod, jak i **markę Ekotone oraz Puffik**:

- **Kod źródłowy**: [`Apache License 2.0`](./LICENSE) *(z ochroną patentową i wyraźnym wyłączeniem znaków towarowych — Sekcja 6)*
- **Atrybucja i zastrzeżenia**: [`NOTICE`](./NOTICE) *(wymagane zachowanie we wszystkich kopiach i forkach — Sekcja 4d)*
- **Ochrona znaku i marki**: [`TRADEMARKS.md`](./TRADEMARKS.md) *(zasady używania nazw Ekotone, Ekotone 3D, Puffik, ikon i podglądu)*
- **Zgłaszanie podatności**: [`SECURITY.md`](./SECURITY.md) *(poufny kanał bezpieczeństwa)*
- **Współpraca i DCO**: [`CONTRIBUTING.md`](./CONTRIBUTING.md)

Kontakt prawny i bezpieczeństwa: **znakhumbledrummer@gmail.com**
