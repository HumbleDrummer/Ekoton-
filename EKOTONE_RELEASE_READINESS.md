# EKOTONE 3D — Gotowość do Wydania (Release Readiness)

- **Data oceny:** `2026-12-21`
- **Branch / Baseline:** `main` / `d361ce9d47b79026f0c20ad213a3fd7665642694`
- **DECYZJA WYDANIA:** **`NO-GO`**
- **SPRZEDAŻ PUBLICZNA:** **`DISABLED`**
- **PŁATNOŚCI NA ŻYWO:** **`DISABLED`**
- **GIT PUSH / DEPLOY / RELEASE:** **`ZABLOKOWANE`**

---

## 1. Checklista bramek wydaniowych (Release Gates)

| Bramka | Status | Uzasadnienie |
| --- | --- | --- |
| **Kopie zapasowe i integralność repozytorium** | `PASS` | 3 zweryfikowane backupy: `/tmp/ekotone_backup_20261221/`, `/tmp/ekotone_backup_round2_20261221/`, `/tmp/ekotone_backup_round3_20261221/` |
| **Skan sekretów (`scripts/check-secrets.mjs`)** | `PASS` | Weryfikowany na zakończenie Rundy 3 |
| **Konfiguracja środowiskowa (fail-closed)** | `PASS (LOCAL)` | `SESSION_SIGNING_SECRET`, `REQUIRE_AUTH_FOR_AI=true`, `TRUST_PROXY=false`, `TRUSTED_PROXY_IPS`, `VITE_ALLOWED_HOSTS=localhost,127.0.0.1` |
| **Lokalna architektura zamówień/przelewów/licencji** | `PASS (LOCAL)` | `commerceConfig.cjs`, `commerceStore.cjs`, `/api/commerce/*`, `commercePortalModal.js` |
| **Spójność metadanych `LIC-01` (`package-lock.json`)** | `PASS` | Węzeł główny zsynchronizowany z `LICENSE` (`SEE LICENSE IN LICENSE`) |
| **Sekrety produkcyjne w Secret Managerze** | `BLOCKED` | Wymagane działanie właściciela |
| **Dane prawne sprzedawcy, regulamin, RODO, VAT** | `BLOCKED` | Wymaga wkładu właściciela i przeglądu prawnego |
| **Konfiguracja rachunku bankowego (env/secret)** | `BLOCKED` | `BANK_CONFIG_REQUIRED` |
| **Audyt 14 assetów `public/*` oraz `LGPL`/`MPL`** | `BLOCKED` | Niezweryfikowane pochodzenie plików |
| **Podpisany instalator produkcyjny z SHA-256** | `BLOCKED` | Brak instalatora desktopowego (obecnie wyłącznie web/PWA `dist/`) |
| **SMTP / potwierdzenie na trwałym nośniku** | `BLOCKED` | Niezaimplementowane |
| **Zgoda właściciela na sprzedaż publiczną** | `BLOCKED` | `PUBLIC_SALES_ENABLED=false` |

---

## 2. Instrukcja bezpiecznego przywrócenia stanu (bez destrukcji)

Jeśli zajdzie potrzeba odtworzenia stanu sprzed Rundy 3 (np. w osobnym katalogu roboczym):

```bash
mkdir -p /tmp/ekotone_restore_check
git clone . /tmp/ekotone_restore_check
# Przywrócenie patcha z Backupu 3:
git -C /tmp/ekotone_restore_check apply /tmp/ekotone_backup_round3_20261221/working_tree.patch
# Rozpakowanie plików untracked z Backupu 3:
tar -xzf /tmp/ekotone_backup_round3_20261221/untracked_files.tar.gz -C /tmp/ekotone_restore_check
```

Analogicznie dostępne są wcześniejsze punkty odtwarzania:
- `/tmp/ekotone_backup_20261221/` (stan bazowy sprzed Rundy 1)
- `/tmp/ekotone_backup_round2_20261221/` (stan sprzed Rundy 2)

Nie uruchamiano `git reset`, `git clean`, `git checkout`, `git restore`, `git add -A` ani `git push`.
