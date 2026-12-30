/** Compare selection: card checkboxes, the compound-page toggle and the tray, kept in one per-tab list. */
import { track } from './events';
import { readSelection, writeSelection } from '../../lib/compare-store';
import { MAX_COMPARE } from '../../lib/query';

const tray = document.querySelector<HTMLElement>('.compare-tray')!;
const boxes = document.querySelectorAll<HTMLInputElement>('[data-compare]');
const toggles = document.querySelectorAll<HTMLButtonElement>('[data-compare-toggle]');
// The search dialog lists every compound, on every page.
const names = new Map(Array.from(document.querySelectorAll<HTMLElement>('[data-compound]'), (a) => [a.dataset.compound!, a.querySelector('strong')!.textContent!]));
let selected: string[] = [];

function render() {
  const full = selected.length === MAX_COMPARE;
  tray.hidden = selected.length === 0;
  tray.querySelector('span')!.textContent = `${selected.map((id) => names.get(id)).join(' · ')} · ${selected.length}/${MAX_COMPARE}`;
  const link = tray.querySelector('a')!;
  link.hidden = selected.length < 2;
  link.href = '/compare?ids=' + selected.join(',');
  for (const box of boxes) {
    box.checked = selected.includes(box.value);
    box.disabled = full && !box.checked;
  }
  for (const button of toggles) {
    const on = selected.includes(button.value);
    button.setAttribute('aria-pressed', String(on));
    button.disabled = full && !on;
    button.textContent = on ? 'Added to compare' : full ? 'Compare is full (4 of 4)' : 'Add to compare';
  }
}

function set(ids: string[], clear = false) {
  track(clear ? 'compare_clear' : ids.length > selected.length ? 'compare_add' : 'compare_remove');
  selected = ids;
  writeSelection(ids);
  render();
}
const flip = (id: string) => set(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id].slice(0, MAX_COMPARE));

for (const box of boxes) {
  box.parentElement!.hidden = false;
  box.addEventListener('change', () => flip(box.value));
}
for (const button of toggles) {
  button.hidden = false;
  button.addEventListener('click', () => flip(button.value));
}
tray.querySelector('button')!.addEventListener('click', () => set([], true));
// Runs on load and when the back button restores the page.
window.addEventListener('pageshow', () => { selected = readSelection(names); render(); });
