# EKOTONE 3D — Zestawienie Komponentów i Licencji Trzecich

- **Pliki źródłowe prawdy:** `sbom.json` (CycloneDX `1.5`, **483** komponenty) oraz `THIRD_PARTY_NOTICES.md` (536 linii).
- **Data synchronizacji:** `2026-12-21`
- **Status audytu własności intelektualnej:** `PARTIAL — LEGAL & ASSET VERIFICATION REQUIRED`

---

## 1. Podsumowanie licencji zależności npm (`sbom.json` — 483 pakiety)

| Licencja | Liczba pakietów | Ryzyko / Uwagi dla dystrybucji komercyjnej |
| --- | ---: | --- |
| `MIT` | 377 | Permisywna — zachować noty copyright w `THIRD_PARTY_NOTICES.md` |
| `ISC` | 47 | Permisywna — zachować notę licencyjną |
| `Apache-2.0` | 23 | Permisywna — zachować tekst licencji i ew. plik `NOTICE` |
| `BSD-3-Clause` | 19 | Permisywna — zachować notę i zakaz używania nazwy autora do promocji |
| `BlueOak-1.0.0` | 6 | Permisywna |
| `BSD-2-Clause` | 4 | Permisywna |
| `MPL-2.0` | 2 | **Wymaga uwagi (`LEGAL REVIEW REQUIRED`):** `lightningcss`, `lightningcss-linux-x64-gnu` (narzędzie buildowe/CSS; przy ew. redystrybucji binarnej sprawdzić obowiązki udostępnienia zmodyfikowanych plików MPL) |
| `LGPL-3.0-or-later` | 1 | **Wymaga uwagi (`LEGAL REVIEW REQUIRED`):** `@img/sharp-libvips-linux-x64` (zależność `devDependency` `sharp`; upewnić się, że nie jest linkowana statycznie do produktu końcowego klienta) |
| `CC-BY-4.0` | 1 | Wymaga atrybucji autora przy dystrybucji |
| `Unlicense` | 1 | Domena publiczna / permisywna |
| `0BSD` | 1 | Permisywna |
| `(MIT OR CC0-1.0)` | 1 | Wybór permisywnej licencji |
| **RAZEM** | **483** | Pełna lista nazw i wersji: `THIRD_PARTY_NOTICES.md` i `sbom.json` |

---

## 2. Assety statyczne o niezweryfikowanym pochodzeniu (`OWNER VERIFICATION REQUIRED`)

W katalogu `public/` znajduje się **14 plików graficznych**, których autorstwo / licencja komercyjna **nie zostały potwierdzone** w repozytorium:
- `public/ekotone-preview.jpg`
- 7 plików `public/gallery/*.jpg`
- `public/icon.svg`
- 5 plików `public/*.png`

**Zasada:** `NO LEGAL RIGHTS → NO COMMERCIAL CLAIM`. Przed sprzedażą publiczną właściciel musi potwierdzić źródło każdego pliku (autorskie, wygenerowane z prawem komercyjnym, czy licencja zewnętrzna) albo zastąpić je nowymi assetami z udokumentowanym pochodzeniem.

---

## 3. Korekta własnej licencji głównej (`LIC-01`)

- `package.json`: `"license": "SEE LICENSE IN LICENSE"` (All Rights Reserved — `LICENSE`).
- `package-lock.json` linia 10 (`packages[""].license`): zaktualizowano z błędnego `"Apache-2.0"` na `"SEE LICENSE IN LICENSE"`.
- Licencje zależności trzecich w `package-lock.json` oraz `sbom.json` **nie były modyfikowane**.
