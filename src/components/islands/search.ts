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
    const update = () => {
      const q = norm(input.value.slice(0, 100));
      let shown = 0;
      for (const el of items) {
        const hit = !q || q.split(' ').every((w) => norm(el.dataset.search ?? '').includes(w));
        el.hidden = !hit;
        if (hit) shown++;
      }
      if (status) status.textContent = q ? `${shown} compound${shown === 1 ? '' : 's'} match` : '';
    };
    input.addEventListener('input', update);
    update();
  }
}
if (!customElements.get('ph-search')) customElements.define('ph-search', PhSearch);
