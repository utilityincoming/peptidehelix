import { track as recordEvent } from './events';
import { parseCompareIds, parseResidue } from '../../lib/query';
import { selectedPosition, selectPosition } from './residue-selection';

/** <ph-sequence>: copy button and residue readout for the sequence viewer. */
class PhSequence extends HTMLElement {
  private events?: AbortController;

  disconnectedCallback() {
    this.events?.abort();
  }

  connectedCallback() {
    this.events = new AbortController();
    const options = { signal: this.events.signal };
    const record = this.closest<HTMLElement>('[data-residue-explorer]') ?? this;
    const copy = this.querySelector<HTMLButtonElement>('[data-copy]')!;
    const track = this.querySelector<HTMLElement>('[data-track]')!;
    const readout = this.querySelector<HTMLElement>('[data-readout]')!;
    const residues = Array.from(track.querySelectorAll<HTMLElement>('[data-note]'));
    const links = this.querySelector<HTMLElement>('[data-residue-links]')!;
    const prompt = readout.dataset.prompt ??= readout.textContent ?? '';
    const byNumber = new Map(residues.map((el, i) => [Number(el.dataset.position), i]));
    let active = -1;
    const params = new URLSearchParams(location.search);
    const ids = parseCompareIds(params.get('ids'));
    const slug = record.dataset.residueExplorer;
    const returning = slug && ids.length >= 2 && ids.includes(slug) && ids.join(',') === params.get('ids');
    const initial = parseResidue(params.get('residue'));
    if (initial !== undefined && byNumber.has(initial)) selectPosition(record, initial);

    function updateLinks(position?: number) {
      if (!slug) return;
      const url = new URL(location.href);
      if (position === undefined) url.searchParams.delete('residue');
      else url.searchParams.set('residue', String(position));
      if (url.href !== location.href) history.replaceState(history.state, '', url);
      if (!returning) return;
      const back = new URLSearchParams({ ids: ids.join(',') });
      if (position !== undefined) back.set('site', slug + ':' + position);
      for (const link of record.querySelectorAll<HTMLAnchorElement>('.return-comparison')) {
        link.hidden = false;
        link.href = '/compare?' + back + '#align-h';
      }
    }

    const coverage = Array.from(record.querySelectorAll<HTMLButtonElement>('.coordinate-map button'));
    const coverageNote = record.querySelector<HTMLElement>('[data-coordinate-note]');
    const legend = 'Select a number to inspect a residue.';
    coverage.forEach((button, i) => {
      button.disabled = false;
      button.addEventListener('keydown', event => {
        const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: coverage.length - 1 }[event.key];
        if (to === undefined) return;
        event.preventDefault();
        const next = coverage[Math.max(0, Math.min(coverage.length - 1, to))];
        selectPosition(record, Number(next.dataset.position));
        next.focus();
      }, options);
    });

    const render = () => {
      const position = selectedPosition(record);
      updateLinks(position);
      active = position === undefined ? -1 : byNumber.get(position) ?? -1;
      const current = residues[active];
      coverage.forEach((button, i) => {
        button.tabIndex = i === Math.max(0, active) ? 0 : -1;
        button.setAttribute('aria-pressed', String(i === active));
      });
      if (coverageNote) coverageNote.textContent = coverage[active]?.title ?? legend;
      readout.textContent = current?.dataset.note ?? prompt;
      if (current) track.setAttribute('aria-activedescendant', current.id);
      else track.removeAttribute('aria-activedescendant');
      for (const residue of residues) {
        residue.classList.toggle('active', residue === current);
        residue.setAttribute('aria-selected', String(residue === current));
      }
      for (const node of record.querySelectorAll('g[data-position], tr[data-position], .sequence-token[data-position]')) {
        const selected = node.getAttribute('data-position') === String(position);
        node.classList.toggle('residue-selected', selected);
        node.querySelector('[data-pick]')?.setAttribute('aria-pressed', String(selected));
      }
      for (const note of record.querySelectorAll<HTMLElement>('[data-wheel-note]')) {
        note.hidden = false;
        note.textContent = current
          ? `Selected residue ${position} · ${current.textContent}`
          : 'Select a circle or a position in the table to follow it in the sequence.';
      }
      links.hidden = !current;
      links.querySelector<HTMLAnchorElement>('[href="#struct-h"]')!.hidden = !record.querySelector('ph-viewer [data-role="stage"]');
      links.querySelector<HTMLAnchorElement>('[href="#wheel-h"]')!.hidden = !record.querySelector('#wheel-title');
      links.querySelector<HTMLAnchorElement>('[href="#mods-h"]')!.hidden = !current?.classList.contains('modified');
    };

    // Keep plain position text for static pages. The table also gives the SVG a keyboard equivalent.
    const enhanceTables = () => {
      for (const row of record.querySelectorAll<HTMLTableRowElement>('tr[data-position]')) {
        const cell = row.cells[0];
        if (!byNumber.has(Number(row.dataset.position)) || cell.querySelector('button')) continue;
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.pick = '';
        button.textContent = cell.textContent;
        button.setAttribute('aria-label', 'Select residue ' + row.dataset.position);
        cell.replaceChildren(button);
      }
      render();
    };
    track.setAttribute('role', 'listbox');
    track.setAttribute('aria-orientation', 'horizontal');
    track.querySelectorAll('.seq-number').forEach(number => number.setAttribute('aria-hidden', 'true'));
    residues.forEach(residue => {
      residue.id = 'residue-' + residue.dataset.position;
      residue.setAttribute('role', 'option');
      residue.setAttribute('aria-label', residue.dataset.note!);
    });
    enhanceTables();
    record.addEventListener('residue-fallback', enhanceTables, options);
    record.addEventListener('residue-change', render, options);
    record.addEventListener('click', event => {
      if (!(event.target instanceof Element)) return;
      if (event.target.closest('[data-clear-residue]')) {
        track.focus();
        selectPosition(record);
        return;
      }
      const hit = event.target.closest('.seq-residue, g[data-position], [data-pick], .sequence-token');
      const token = hit?.closest('[data-position]');
      if (token) {
        selectPosition(record, Number(token.getAttribute('data-position')));
        if (hit?.matches('g')) recordEvent('wheel_select');
      }
    }, options);
    record.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !document.fullscreenElement && !record.querySelector('ph-viewer.expanded')) {
        selectPosition(record);
      }
    }, options);

    copy.hidden = readout.hidden = false;
    copy.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(this.dataset.sequence!);
        copy.textContent = 'Copied';
        recordEvent('sequence_copy');
      } catch {
        copy.textContent = 'Copy failed. Select the text';
      }
      setTimeout(() => { copy.textContent = 'Copy sequence'; }, 2000);
    }, options);

    track.tabIndex = 0;
    // Hover previews never replace a deliberate selection.
    track.addEventListener('pointerover', event => {
      if (active < 0 && event.target instanceof HTMLElement && event.target.dataset.note) {
        readout.textContent = event.target.dataset.note;
      }
    }, options);
    track.addEventListener('pointerleave', () => {
      if (active < 0) readout.textContent = prompt;
    }, options);
    track.addEventListener('focus', () => {
      if (active < 0 && track.matches(':focus-visible')) selectPosition(record, Number(residues[0].dataset.position));
    }, options);
    track.addEventListener('keydown', event => {
      const index = Math.max(active, 0);
      const to = { ArrowRight: index + 1, ArrowLeft: index - 1, ArrowDown: index + 10, ArrowUp: index - 10, Home: 0, End: residues.length - 1 }[event.key];
      if (to === undefined) return;
      event.preventDefault();
      const next = residues[Math.max(0, Math.min(residues.length - 1, to))];
      selectPosition(record, Number(next.dataset.position));
    }, options);
  }
}
if (!customElements.get('ph-sequence')) customElements.define('ph-sequence', PhSequence);
