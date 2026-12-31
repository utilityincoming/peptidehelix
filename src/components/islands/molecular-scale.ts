import { fittedScale, project, type Chain } from '../../lib/molecular-scale';
import { track } from './events';

const root = document.querySelector<HTMLElement>('#scale-lab')!;
const grid = root.querySelector<HTMLElement>('.plates')!;
const cards = new Map(Array.from(grid.querySelectorAll<HTMLElement>('[data-chain]'), node => {
  const chain: Chain = JSON.parse(node.dataset.geometry!);
  return [node.dataset.chain!, {
    node, chain, fit: fittedScale(chain.view),
    links: [...node.querySelectorAll<SVGLineElement>('[data-link]')],
    points: [...node.querySelectorAll<SVGCircleElement>('[data-point]')],
    ruler: node.querySelector('[data-ruler]')!,
    value: node.querySelector('[data-projected]')!,
  }] as const;
}));
const [first, second] = root.querySelectorAll<HTMLSelectElement>('[data-choice]');
const mode = root.querySelector<HTMLSelectElement>('[data-mode]')!;
const layer = root.querySelector<HTMLSelectElement>('[data-layer]')!;
const angle = root.querySelector<HTMLInputElement>('#angle')!;
const output = root.querySelector('output')!;
const permalink = root.querySelector<HTMLAnchorElement>('[data-permalink]')!;
const base = permalink.pathname;
const defaults = [first.value, second.value];

function draw() {
  const degrees = angle.valueAsNumber;
  const shared = mode.value === 'shared';
  output.value = degrees + '°';
  angle.setAttribute('aria-valuetext', degrees + ' degrees');
  for (const id of [first.value, second.value]) {
    const card = cards.get(id)!;
    const frame = project(card.chain, degrees, shared ? Number(root.dataset.common) : card.fit);
    frame.links.forEach(({ a, b, shade }, i) => {
      const line = card.links[i];
      line.setAttribute('x1', String(a.x));
      line.setAttribute('y1', String(a.y));
      line.setAttribute('x2', String(b.x));
      line.setAttribute('y2', String(b.y));
      line.setAttribute('opacity', String(shade));
    });
    frame.points.forEach(({ x, y }, i) => {
      card.points[i].setAttribute('cx', String(x));
      card.points[i].setAttribute('cy', String(y));
    });
    card.value.textContent = frame.projected.toFixed(1) + ' Å';
    card.ruler.setAttribute('d', 'M20 218v10m0 -5h' + frame.ruler + 'm0 -5v10');
  }
  permalink.href = base + '?pair=' + first.value + ',' + second.value
    + '&scale=' + mode.value + '&layer=' + layer.value + '&angle=' + degrees;
}

function refresh() {
  const ids = [first.value, second.value];
  for (const [id, card] of cards) card.node.hidden = !ids.includes(id);
  grid.prepend(...ids.map(id => cards.get(id)!.node));
  for (const choice of [first, second]) {
    const other = choice === first ? second : first;
    for (const option of choice.options) option.disabled = option.value === other.value;
  }
  root.toggleAttribute('data-coverage', layer.value === 'coverage');
  for (const notes of grid.querySelectorAll<HTMLDetailsElement>('[data-notes]')) {
    notes.open = layer.value === 'coverage';
  }
  root.querySelector('[data-explanation]')!.textContent = mode.value === 'shared'
    ? 'Both rulers have the same length. Compare distances directly.'
    : 'Each chain fills its own frame. Check the ruler before comparing distances.';
  root.querySelector<HTMLAnchorElement>('[data-compare]')!.href = '/compare?ids=' + ids.join(',');
  root.querySelector<HTMLAnchorElement>('[data-papers]')!.href = '/literature?ids=' + ids.join(',');
  draw();
}

function restore(params: URLSearchParams) {
  const pair = params.get('pair')?.split(',');
  const valid = pair?.length === 2 && pair[0] !== pair[1] && pair.every(id => cards.has(id));
  [first.value, second.value] = valid ? pair : defaults;
  mode.value = params.get('scale') === 'fit' ? 'fit' : 'shared';
  layer.value = params.get('layer') === 'coverage' ? 'coverage' : 'sequence';
  const rotation = Number(params.get('angle'));
  angle.valueAsNumber = Number.isInteger(rotation) && rotation >= 0 && rotation <= 360 ? rotation : 0;
  refresh();
}

function save() {
  history.replaceState(null, '', permalink.href);
  track('scale_change');
}

for (const control of [first, second, mode, layer]) {
  control.addEventListener('change', () => { refresh(); save(); });
}
angle.addEventListener('input', draw);
angle.addEventListener('change', save);
root.querySelector('[data-quarter]')!.addEventListener('click', () => {
  angle.valueAsNumber = (angle.valueAsNumber + 90) % 360;
  draw();
  save();
});
root.querySelector('[data-reset]')!.addEventListener('click', () => {
  restore(new URLSearchParams());
  save();
});
restore(new URLSearchParams(location.search));
root.querySelector<HTMLElement>('[data-tools]')!.hidden = false;
root.querySelector<HTMLElement>('[data-actions]')!.hidden = false;
