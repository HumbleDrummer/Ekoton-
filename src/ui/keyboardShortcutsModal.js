import { getLang, subscribeLang, t } from '../config/i18n.js';

const SHORTCUT_ITEMS = [
  { key: 'M', pl: 'Rozwiń / zwiń szersze menu (lewa góra)', en: 'Toggle top-left wide menu' },
  { key: '?', pl: 'Pokaż / ukryj listę skrótów klawiszowych', en: 'Show / hide keyboard shortcuts' },
  { key: '1 – 5', pl: 'Przełącz scenę (Studio, Multiwersum, Chmury, Biurko, AR)', en: 'Switch 3D scene (Studio, Multiverse, Clouds, Desk, AR)' },
  { key: 'Space', pl: 'Wykonaj akrobatyczne salto 360°', en: 'Trigger 360° frontflip' },
  { key: 'V', pl: 'Włącz / zatrzymaj mikrofon rozpoznawania mowy', en: 'Toggle speech recognition microphone' },
  { key: 'Shift + V', pl: 'Otwórz Studio Mowy Ekotone (5 poziomów)', en: 'Open Ekotone Speech Studio (5 levels)' },
  { key: 'Shift + Q', pl: 'Otwórz Komputer Kwantowy Hard Master (25 technologii)', en: 'Open Hard Master Quantum Computer Lab (25 techs)' },
  { key: 'C', pl: 'Przełącz 1 Stworek / 2 Stworki (Puffik)', en: 'Toggle 1 Creature / 2 Creatures' },
  { key: 'P', pl: 'Zapisz pamiątkową pocztówkę 3D PNG', en: 'Capture 3D PNG postcard' },
  { key: 'H / ESC', pl: 'Tryb Kino (ukryj cały interfejs / wyjdź)', en: 'Cinema Mode (hide all UI / exit)' }
];

/** @type {HTMLDivElement | null} */
let modalEl = null;
/** @type {(() => void) | null} */
let unsubscribeLang = null;

/** @param {HTMLElement | null} listEl */
function renderShortcutRows(listEl) {
  if (!listEl) return;
  const isEn = getLang() === 'en';
  listEl.replaceChildren();
  for (const item of SHORTCUT_ITEMS) {
    const row = document.createElement('div');
    row.className = 'ekotone-shortcut-row';

    const kbd = document.createElement('kbd');
    kbd.className = 'ekotone-shortcut-kbd font-mono tabular-nums';
    kbd.textContent = item.key;

    const desc = document.createElement('span');
    desc.className = 'ekotone-shortcut-desc';
    desc.textContent = isEn ? item.en : item.pl;

    row.appendChild(kbd);
    row.appendChild(desc);
    listEl.appendChild(row);
  }
}

export function openShortcutsModal() {
  if (typeof document === 'undefined') return;
  if (modalEl && document.body.contains(modalEl)) {
    modalEl.classList.add('is-open');
    return;
  }

  modalEl = document.createElement('div');
  modalEl.id = 'ekotone-shortcuts-modal';
  modalEl.className = 'ekotone-shortcuts-overlay is-open';
  modalEl.setAttribute('role', 'dialog');
  modalEl.setAttribute('aria-modal', 'true');
  modalEl.setAttribute('aria-labelledby', 'ekotone-shortcuts-title');

  const card = document.createElement('div');
  card.className = 'ekotone-shortcuts-card';

  const header = document.createElement('div');
  header.className = 'ekotone-shortcuts-header';

  const titleWrap = document.createElement('div');
  const titleEl = document.createElement('h2');
  titleEl.id = 'ekotone-shortcuts-title';
  titleEl.className = 'ekotone-shortcuts-title';

  const subEl = document.createElement('p');
  subEl.className = 'ekotone-shortcuts-subtitle';

  titleWrap.appendChild(titleEl);
  titleWrap.appendChild(subEl);

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'ekotone-shortcuts-close';
  closeBtn.addEventListener('click', closeShortcutsModal);

  header.appendChild(titleWrap);
  header.appendChild(closeBtn);

  const listEl = document.createElement('div');
  listEl.className = 'ekotone-shortcuts-list';

  card.appendChild(header);
  card.appendChild(listEl);
  modalEl.appendChild(card);

  modalEl.addEventListener('click', (e) => {
    if (e.target === modalEl) closeShortcutsModal();
  });

  const syncLabels = () => {
    titleEl.textContent = t('shortcutsTitle');
    subEl.textContent = t('shortcutsSubtitle');
    closeBtn.textContent = t('shortcutsClose');
    renderShortcutRows(listEl);
  };
  syncLabels();
  if (unsubscribeLang) unsubscribeLang();
  unsubscribeLang = subscribeLang(syncLabels);

  document.body.appendChild(modalEl);
}

export function closeShortcutsModal() {
  if (!modalEl) return;
  modalEl.remove();
  modalEl = null;
  if (unsubscribeLang) {
    unsubscribeLang();
    unsubscribeLang = null;
  }
}

export function toggleShortcutsModal() {
  if (modalEl && document.body.contains(modalEl)) {
    closeShortcutsModal();
    return false;
  }
  openShortcutsModal();
  return true;
}

export function isShortcutsModalOpen() {
  return Boolean(modalEl && document.body.contains(modalEl));
}
