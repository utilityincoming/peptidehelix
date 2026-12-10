class AlignmentViewer extends HTMLElement {
  private observer?: ResizeObserver;

  disconnectedCallback() { this.observer?.disconnect(); }

  connectedCallback() {
    const track = this.querySelector<HTMLElement>('.track')!;
    const frame = track.parentElement!;
    const edges = () => {
      frame.classList.toggle('has-left', track.scrollLeft > 1);
      frame.classList.toggle('has-right', track.scrollLeft + track.clientWidth < track.scrollWidth - 1);
    };
    track.addEventListener('scroll', edges, { passive: true });
    this.observer = new ResizeObserver(edges);
    this.observer.observe(track);
    this.querySelector('[data-toggle]')?.removeAttribute('hidden');
    this.querySelector('input')?.addEventListener('change', e => this.classList.toggle('highlight', (e.target as HTMLInputElement).checked));
    const rows = Array.from(this.querySelectorAll('tbody tr'), row => Array.from(row.querySelectorAll<HTMLButtonElement>('.residue')));
    this.querySelector('[data-jump]')?.removeAttribute('hidden');
    const jump = this.querySelector('select')!;
    jump.addEventListener('change', () => {
      if (!jump.value) return;
      const header = this.querySelector<HTMLTableCellElement>(`th[data-ref="${jump.value}"]`)!;
      const sticky = header.parentElement!.firstElementChild!;
      track.scrollLeft += header.getBoundingClientRect().left - sticky.getBoundingClientRect().right - 4;
      rows[0][header.cellIndex - 1].focus({ preventScroll: true });
      jump.value = '';
    });
    let active = rows[0][0];
    active.tabIndex = 0;
    const note = this.querySelector<HTMLElement>('.residue-note')!;
    const inspect = (event: Event) => {
      if (!(event.target instanceof Element)) return;
      const cell = event.target.closest<HTMLButtonElement>('.residue');
      if (cell) note.textContent = cell.dataset.note ?? '';
      if (cell && event.type === 'focusin') {
        active.tabIndex = -1;
        cell.tabIndex = 0;
        active = cell;
        const offset = cell.getBoundingClientRect().left - cell.closest('tr')!.querySelector('th')!.getBoundingClientRect().right;
        if (offset < 0) track.scrollLeft += offset - 4;
      }
    };
    this.addEventListener('pointerover', inspect);
    this.addEventListener('focusin', inspect);
    this.addEventListener('click', event => {
      if (event.target instanceof Element) event.target.closest('.residue')?.closest('tr')?.querySelector<HTMLAnchorElement>('[data-peptide]')?.click();
    });
    this.addEventListener('keydown', event => {
      if (event.target !== active) return;
      const y = rows.findIndex(row => row.includes(active));
      const x = rows[y].indexOf(active);
      const directions: Record<string, [number, number]> = { ArrowUp: [-1,0], ArrowDown: [1,0], ArrowLeft: [0,-1], ArrowRight: [0,1] };
      const delta = directions[event.key];
      if (delta) {
        event.preventDefault();
        rows[y + delta[0]]?.[x + delta[1]]?.focus();
      }
    });
  }
}
customElements.define('ph-alignment', AlignmentViewer);
