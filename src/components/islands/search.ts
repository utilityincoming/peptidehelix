import { parseQuery } from '../../lib/query';

/**
 * <ph-search>: filters the server-rendered atlas. Without JS the full list is shown. Matching uses
 * each item's data-search text (lib/facets.ts); results are announced via a live region.
 */
class PhSearch extends HTMLElement {
  connectedCallback() {
    const input = this.querySelector<HTMLInputElement>('input[type="search"]');
    const items = [...this.querySelectorAll<HTMLElement>('[data-search]')];
    const status = this.querySelector<HTMLElement>('[data-role="status"]');
    if (!input) return;
    this.querySelector<HTMLElement>('[data-role="controls"]')?.removeAttribute('hidden');
    const norm = (s: string) => s.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const reset = this.querySelector<HTMLButtonElement>('[data-reset]');
    const radios = [...this.querySelectorAll<HTMLInputElement>('input[type=radio]')];
    // On a phone the filters sit behind one button, and each active filter shows as a removable chip.
    const toggle = this.querySelector<HTMLButtonElement>('[data-filters-toggle]');
    const panel = this.querySelector<HTMLElement>('.atlas-filters');
    const count = this.querySelector<HTMLElement>('[data-role="filter-count"]');
    const chips = this.querySelector<HTMLElement>('[data-role="chips"]');
    toggle?.addEventListener('click', () => {
      toggle.setAttribute('aria-expanded', String(!!panel?.toggleAttribute('data-open')));
    });
    const drawChips = (filters: HTMLInputElement[]) => {
      if (count) {
        count.hidden = filters.length === 0;
        count.textContent = String(filters.length);
      }
      chips?.replaceChildren(...filters.map((filter) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        const label = filter.nextElementSibling?.textContent ?? filter.value;
        chip.textContent = `${label} ×`;
        chip.setAttribute('aria-label', `Remove filter: ${label}`);
        chip.addEventListener('click', () => {
          radios.find((radio) => radio.name === filter.name && radio.value === 'all')?.click();
          toggle?.focus();
        });
        const item = document.createElement('li');
        item.append(chip);
        return item;
      }));
    };
    const update = () => {
      const filters = radios.filter(radio => radio.checked && radio.value !== 'all');
      const q = norm(parseQuery(input.value).replace(/^(https?:\/\/)?(dx\.)?doi\.org\//i, ''));
      drawChips(filters);
      let shown = 0;
      for (const el of items) {
        const matchesText = !q || q.split(' ').every(w => norm(el.dataset.search ?? '').includes(w));
        const hit = matchesText && filters.every(f =>
          f.name === 'structure' && f.value === 'no-pdb'
            ? el.dataset.structure !== 'experimental'
            : el.dataset[f.name]?.split(' ').includes(f.value));
        el.hidden = !hit;
        if (hit) shown++;
      }
      if (reset) reset.hidden = !input.value && filters.length === 0;
      this.dispatchEvent(new Event('atlas-filter'));
      if (status) status.textContent = `Showing ${shown} of ${items.length} plates`;
    };
    reset?.addEventListener('click', () => {
      input.value = '';
      for (const radio of radios) radio.checked = radio.defaultChecked;
      input.focus();
      update();
    });
    for (const radio of radios) radio.addEventListener('change', update);
    input.addEventListener('input', update);
    update();
  }
}
if (!customElements.get('ph-search')) customElements.define('ph-search', PhSearch);

const workspaceLink = document.querySelector<HTMLElement>('[data-workspace-link]');
if (workspaceLink) workspaceLink.hidden = false;
