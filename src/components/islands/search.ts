/**
 * <ph-search>: filters a server-rendered list of compounds. Without JS the
 * full list is shown. Matching uses each item's data-search text (name,
 * aliases, class, sequence); results are announced via a live region.
 */
class PhSearch extends HTMLElement {
  connectedCallback() {
    const input = this.querySelector<HTMLInputElement>('input[type="search"]');
    const items = [...this.querySelectorAll<HTMLElement>('[data-search]')];
    const status = this.querySelector<HTMLElement>('[data-role="status"]');
    if (!input) return;
    this.querySelector<HTMLElement>('[data-role="controls"]')?.removeAttribute('hidden');
    const norm = (s: string) => s.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const atlas = this.hasAttribute('data-atlas');
    const reset = this.querySelector<HTMLButtonElement>('[data-reset]');
    const radios = [...this.querySelectorAll<HTMLInputElement>('input[type=radio]')];
    const update = () => {
      const filters = radios.filter(radio => radio.checked && radio.value !== 'all');
      const q = norm(input.value.slice(0, 100));
      let shown = 0;
      for (const el of items) {
        const matchesText = !q || q.split(' ').every(w => norm(el.dataset.search ?? '').includes(w));
        const hit = matchesText && filters.every(f => el.dataset[f.name]?.split(' ').includes(f.value));
        el.hidden = !hit;
        if (hit) shown++;
      }
      if (reset) reset.hidden = !input.value && filters.length === 0;
      if (atlas) this.dispatchEvent(new Event('atlas-filter'));
      if (status && atlas) status.textContent = `Showing ${shown} of ${items.length} plates`;
      else if (status) status.textContent = q ? `${shown} compound${shown === 1 ? '' : 's'} match` : '';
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
