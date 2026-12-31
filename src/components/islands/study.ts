import { parseSite } from '../../lib/query';
import { serializeFigure } from '../../lib/ui/figure-file';
import { SITE_URL } from '../../lib/seo/site';
import { track } from './events';

const root = document.querySelector<HTMLElement>('#study')!;
const buttons = [...root.querySelectorAll<HTMLButtonElement>('[data-column]')];
const panels = [...root.querySelectorAll<HTMLElement>('[data-panel]')];
const compare = root.querySelector<HTMLAnchorElement>('[data-compare-site]')!;
const status = root.querySelector<HTMLElement>('[role=status]')!;
const strip = root.querySelector<HTMLElement>('.alignment-strip')!;
let active = buttons.findIndex(b => b.getAttribute('aria-pressed') === 'true');

function select(index: number, focus = false, initial = false) {
  const button = buttons[index];
  if (!button) return;
  buttons[active].tabIndex = -1;
  buttons[active].setAttribute('aria-pressed', 'false');
  active = index;
  button.tabIndex = 0;
  button.setAttribute('aria-pressed', 'true');
  const labels = [button.dataset.first!, button.dataset.second!];
  panels.forEach((panel, i) => {
    panel.querySelector('[data-label]')!.textContent = labels[i];
    const point = panel.querySelector('[data-point="' + index + '"]');
    const marker = panel.querySelector('[data-marker]')!;
    marker.setAttribute('visibility', point ? 'visible' : 'hidden');
    if (point) for (const key of ['cx', 'cy']) marker.setAttribute(key, point.getAttribute(key)!);
  });
  const key = button.dataset.column!;
  const url = new URL(compare.href);
  url.searchParams.set('site', key);
  compare.href = url.href;
  if (!initial) {
    history.replaceState(null, '', location.pathname + '?site=' + key);
    track('study_site_select');
  }
  const rect = button.getBoundingClientRect();
  strip.scrollLeft += rect.left - strip.getBoundingClientRect().left - (strip.clientWidth - rect.width) / 2;
  if (focus) button.focus({ preventScroll: true });
  status.textContent = '';
}

buttons.forEach((button, i) => {
  button.disabled = false;
  button.addEventListener('click', () => select(i));
  button.addEventListener('keydown', event => {
    const moves: Record<string, number> = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: buttons.length - 1 };
    if (moves[event.key] === undefined) return;
    event.preventDefault();
    select(moves[event.key], true);
  });
});
for (const point of root.querySelectorAll<SVGCircleElement>('[data-point]')) {
  point.addEventListener('click', () => select(Number(point.dataset.point)));
}
for (const link of root.querySelectorAll<HTMLAnchorElement>('[data-stop]')) {
  const index = Number(link.dataset.stop);
  link.href = '?site=' + buttons[index].dataset.column;
  link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    select(index, true);
    root.scrollIntoView({ block: 'start' });
  });
}
const restored = parseSite(new URLSearchParams(location.search).get('site'), buttons.map(b => ({ key: b.dataset.column! })));
select(restored < 0 ? active : restored, false, true);

// Keep coordinates and annotation in one vector image, independent of page CSS.
function plate() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('width', '1200');
  svg.setAttribute('height', '520');
  svg.setAttribute('viewBox', '0 0 1200 520');
  svg.setAttribute('font-family', 'Arial, sans-serif');
  const bg = document.createElementNS(ns, 'rect');
  bg.setAttribute('width', '1200');
  bg.setAttribute('height', '520');
  bg.setAttribute('fill', 'white');
  svg.append(bg);
  function text(x: number, y: number, value: string, size = 18) {
    const label = document.createElementNS(ns, 'text');
    label.setAttribute('x', String(x));
    label.setAttribute('y', String(y));
    label.setAttribute('font-size', String(size));
    label.setAttribute('fill', '#142732');
    label.textContent = value;
    svg.append(label);
  }
  text(34, 48, 'PeptideHelix · ' + root.dataset.subject, 29);
  panels.forEach((panel, i) => {
    const x = 34 + i * 584;
    text(x, 96, panel.dataset.name + ' · PDB ' + panel.dataset.pdb, 21);
    const trace = panel.querySelector('svg')!.cloneNode(true) as SVGSVGElement;
    trace.setAttribute('x', String(x));
    trace.setAttribute('y', '112');
    trace.setAttribute('width', '540');
    trace.setAttribute('height', '200');
    svg.append(trace);
    text(x, 348, panel.querySelector('[data-label]')!.textContent!, 22);
    text(x, 383, 'DOI ' + panel.dataset.doi, 17);
  });
  text(34, 444, 'Cα projections scaled independently. Rings mark the selected coordinates. Side chains are omitted.');
  text(34, 481, SITE_URL + location.pathname + '?site=' + buttons[active].dataset.column);
  return svg;
}

for (const button of root.querySelectorAll<HTMLButtonElement>('[data-format]')) {
  button.hidden = false;
  button.addEventListener('click', async () => {
    const format = button.dataset.format!;
    const filename = root.dataset.slug + '-' + buttons[active].dataset.column + '.' + format;
    try {
      const file = await serializeFigure(plate(), format === 'png');
      const link = document.createElement('a');
      link.href = URL.createObjectURL(file);
      link.download = filename;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 10000);
      track(format === 'png' ? 'export_png' : 'export_svg');
      status.textContent = 'Prepared ' + filename;
    } catch { status.textContent = 'Unable to prepare this figure. Try another format.'; }
  });
}
