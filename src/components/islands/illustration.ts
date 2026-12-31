import type { PlateAtom } from '../../lib/illustration';
import { track } from './events';

const root = document.querySelector<HTMLElement>('#illustration');
if (root) init(root);

function init(plate: HTMLElement) {
  const atoms: PlateAtom[] = JSON.parse(plate.dataset.atoms!);
  const sites = Array.from(plate.querySelectorAll<HTMLButtonElement>('[data-position]'));
  const layers = Array.from(plate.querySelectorAll<HTMLButtonElement>('[data-layer]'));
  const alt = plate.querySelector<HTMLSelectElement>('[data-alt]')!;
  const dots = plate.querySelector<SVGGElement>('[data-dots]')!;
  const ring = plate.querySelector<SVGCircleElement>('[data-ring]')!;
  const legend = plate.querySelector<HTMLElement>('[data-legend]')!;
  const traceText = legend.textContent;
  const query = new URLSearchParams(location.search);
  let position = Number(sites.find(s => s.dataset.position === query.get('residue'))?.dataset.position ?? 26);
  let layer = layers.find(l => l.dataset.layer === query.get('layer'))?.dataset.layer ?? 'trace';
  alt.value = query.get('alt') === 'B' ? 'B' : 'A';

  function render(change = true) {
    const active = atoms.filter(a => !a.alt || a.alt === alt.value);
    const trace = layer === 'trace';
    const shown = active.filter(a => trace ? a.name === 'CA' : layer === 'all' || a.element !== 'H');
    const selected = active.filter(a => a.position === position);
    const site = sites.find(s => Number(s.dataset.position) === position)!;
    const caption = layers.find(l => l.dataset.layer === layer)!.textContent!.trim();
    for (const l of layers) l.setAttribute('aria-pressed', String(l.dataset.layer === layer));
    for (const s of sites) {
      s.setAttribute('aria-pressed', String(s === site));
      s.tabIndex = s === site ? 0 : -1;
    }
    plate.querySelector('[data-caption]')!.textContent = caption;
    plate.querySelector('svg')!.setAttribute('aria-label', '4ZGM chain B · ' + caption + ' · location ' + alt.value);
    legend.textContent = trace ? traceText : 'Carbon in graphite, nitrogen in blue, oxygen in red.'
      + (layer === 'all' ? ' Small pale dots mark hydrogen positions in the model.' : '');
    const ns = 'http://www.w3.org/2000/svg';
    const lines = plate.querySelector('[data-lines]')!;
    lines.replaceChildren();
    if (trace) {
      const chain = [...shown].sort((a, b) => a.position - b.position);
      chain.slice(1).forEach((a, i) => {
        const prev = chain[i];
        if (prev.position + 1 !== a.position) return;
        const line = document.createElementNS(ns, 'line');
        line.setAttribute('x1', String(prev.x));
        line.setAttribute('y1', String(prev.y));
        line.setAttribute('x2', String(a.x));
        line.setAttribute('y2', String(a.y));
        lines.append(line);
      });
    }
    const color: Record<string, string> = { C: '#52616b', O: '#c74731', N: '#326bb4', H: '#cbd5dc' };
    dots.replaceChildren(...shown.map(a => {
      const dot = document.createElementNS(ns, 'circle');
      dot.dataset.atomPosition = String(a.position);
      dot.setAttribute('cx', String(a.x));
      dot.setAttribute('cy', String(a.y));
      dot.setAttribute('r', trace ? '7' : a.element === 'H' ? '3.5' : '6');
      dot.setAttribute('fill', trace ? 'var(--surface)' : color[a.element]);
      dot.setAttribute('stroke', a.position === position ? 'var(--signal)' : trace ? 'var(--accent)' : 'var(--surface)');
      dot.setAttribute('stroke-width', a.position === position || trace ? '3' : '1');
      return dot;
    }));
    const ca = selected.find(a => a.name === 'CA');
    ring.setAttribute('visibility', ca ? 'visible' : 'hidden');
    if (ca) {
      ring.setAttribute('cx', String(ca.x));
      ring.setAttribute('cy', String(ca.y));
    }
    plate.querySelector('[data-residue-title]')!.textContent = site.dataset.label!;
    const n = shown.filter(a => a.position === position).length;
    const alternate = selected.find(a => a.alt);
    plate.querySelector('[data-readout]')!.textContent = site.dataset.label + ' · ' + (selected.length
      ? n + ' of ' + selected.length + ' atom positions shown.'
        + (alternate ? (position === 14 ? ' H only, location ' : ' Location ') + alternate.alt + ', occupancy ' + alternate.occupancy.toFixed(2) + '.' : '')
        + (position === 26 ? ' The lipid attachment is absent from this model.' : '')
      : 'Sequence only. This chain has no coordinates here.');
    plate.querySelector('[data-modification]')!.textContent = site.dataset.note ?? '';
    const source = plate.querySelector<HTMLAnchorElement>('[data-source]')!;
    source.hidden = !site.dataset.cite;
    if (site.dataset.cite) source.href = site.dataset.cite;
    const tbody = plate.querySelector('tbody')!;
    tbody.replaceChildren();
    plate.querySelector<HTMLElement>('[data-detail]')!.hidden = !selected.length;
    for (const a of selected) {
      const row = tbody.insertRow();
      const values = [a.name + (a.alt ? ' ' + a.alt : ''), ...a.xyz.map(v => v.toFixed(3)), a.occupancy.toFixed(2)];
      for (const value of values) row.insertCell().textContent = value;
    }
    if (change) {
      track('illustration_change');
      const params = new URLSearchParams({ residue: String(position), layer, alt: alt.value });
      history.replaceState(history.state, '', location.pathname + '?' + params + location.hash);
    }
  }

  sites.forEach((site, i) => {
    site.disabled = false;
    site.onclick = () => { position = Number(site.dataset.position); render(); };
    site.onkeydown = event => {
      const columns = getComputedStyle(site.parentElement!).gridTemplateColumns.split(' ').length;
      const keys: Record<string, number> = { ArrowLeft: i - 1, ArrowRight: i + 1,
        ArrowUp: i - columns, ArrowDown: i + columns, Home: 0, End: sites.length - 1 };
      if (!Object.hasOwn(keys, event.key)) return;
      event.preventDefault();
      const next = sites[keys[event.key]];
      if (next) { next.click(); next.focus(); }
    };
  });
  for (const l of layers) l.onclick = () => { layer = l.dataset.layer!; render(); };
  alt.onchange = () => {
    if (!atoms.some(a => a.alt && a.position === position)) position = 13;
    render();
  };
  dots.onclick = event => {
    if (!(event.target instanceof SVGCircleElement)) return;
    position = Number(event.target.dataset.atomPosition);
    render();
  };
  plate.querySelectorAll<HTMLButtonElement>('[data-stop]').forEach(button => {
    button.hidden = false;
    button.onclick = () => {
      position = Number(button.dataset.stop);
      layer = 'heavy';
      render();
      sites.find(s => s.tabIndex === 0)?.focus({ preventScroll: true });
      plate.scrollIntoView();
    };
  });
  render(false);
  plate.querySelector<HTMLElement>('[data-controls]')!.hidden = false;
}
