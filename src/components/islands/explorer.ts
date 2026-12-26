export {};

interface Plate {
  id: string;
  name: string;
  family: string;
  group: string;
  reference: boolean;
  parent?: string;
  compared: string[];
  source: string;
  image: string;
  /** Null where a property does not exist: some peptides have no isoelectric point. */
  values: (number | null)[];
}
interface Point { x: number; y: number }
const explorer = document.querySelector<HTMLElement>('#explorer')!;
const atlas = explorer.closest('ph-search')!;
const plates: Plate[] = JSON.parse(explorer.dataset.plates!);
const cards = new Map(Array.from(atlas.querySelectorAll<HTMLElement>('[data-plate]'), card => [card.dataset.plate!, card]));
const groups = [...new Set(plates.map(p => p.family))];
const colors = ['#00786d','#6545ba','#b0375e','#2563c6','#b3530a','#526477','#ac2d27','#548020','#097890','#a02ca0','#664627','#4055a6'];
const color = (plate: Plate) => colors[groups.indexOf(plate.family) % colors.length];
const relations = plates.flatMap(p => [
  ...(p.parent ? [{ from: p.parent, to: p.id, derived: true }] : []),
  ...p.compared.map(id => ({ from: id, to: p.id, derived: false })),
]);
const panel = explorer.querySelector<HTMLElement>('.explorer-panel')!;
const layout = panel.querySelector<HTMLElement>('.explorer-layout')!;
const plot = panel.querySelector('svg')!;
const axes = Array.from(panel.querySelectorAll<HTMLSelectElement>('.plot-controls select'));
const preview = panel.querySelector<HTMLElement>('.plot-preview')!;
const picker = preview.querySelector('select')!;
const key = panel.querySelector<HTMLElement>('.family-key')!;
let active = 'semaglutide';
let view = 'cards';

function draw<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>, label?: string) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, String(value));
  if (label) node.textContent = label;
  plot.append(node);
  return node;
}

function inspect(plate: Plate) {
  cards.get(active)?.classList.remove('inspected');
  active = picker.value = plate.id;
  cards.get(active)?.classList.add('inspected');
  const link = preview.querySelector<HTMLAnchorElement>('.preview-link')!;
  link.href = '/compounds/' + active;
  link.querySelector('source')!.srcset = `${plate.image} 1x, /backbones/${plate.id}-plate@2x.svg 2x`;
  link.querySelector('img')!.src = plate.image;
  link.querySelector('span')!.textContent = plate.name;
  preview.querySelector('.preview-source')!.textContent = plate.group + ' · ' + plate.source;
  preview.querySelectorAll('dd').forEach((el, i) => el.textContent = plate.values[i]?.toFixed(i === 3 ? 3 : 2) ?? 'None');
  const related = preview.querySelector('.relations')!;
  related.replaceChildren();
  for (const edge of relations) {
    if (edge.from !== active && edge.to !== active) continue;
    const other = plates.find(p => p.id === (edge.from === active ? edge.to : edge.from))!;
    const entry = document.createElement('a');
    entry.href = '/compounds/' + other.id;
    const relation = edge.derived ? (edge.from === active ? 'Parent of ' : 'Derived from ') : 'Compared with ';
    entry.textContent = relation + other.name;
    related.append(entry);
  }
  plot.querySelectorAll<SVGCircleElement>('circle').forEach(dot => {
    const current = dot.dataset.id === active;
    dot.setAttribute('aria-pressed', String(current));
    dot.setAttribute('r', current ? '9' : '6');
  });
  const dot = plot.querySelector<SVGCircleElement>('circle[aria-pressed=true]');
  plot.querySelector('.point-caption')?.remove();
  if (!dot) return; // Not on this map: it has no value for one of the axes
  const x = dot.cx.baseVal.value;
  const y = dot.cy.baseVal.value;
  const margin = Math.min(plate.name.length * 3.7 + 6, plot.viewBox.baseVal.width / 2);
  draw('text', { class: 'point-caption', x: Math.max(margin, Math.min(plot.viewBox.baseVal.width - margin, x)), y: y < 30 ? y + 24 : y - 15 }, plate.name);
  plot.querySelectorAll<SVGElement>('[data-edge]').forEach(line => {
    line.classList.toggle('connected', line.dataset.edge!.split(' ').includes(active));
  });
}

function scatter(visible: Plate[], width: number) {
  const height = 360;
  plot.setAttribute('viewBox', `0 0 ${width} ${height}`);
  const scales = axes.map((axis, index) => {
    const metric = Number(axis.value);
    const values = visible.map(p => p.values[metric]!);
    const low = Math.min(...values);
    const high = Math.max(...values);
    const padding = (high - low || 1) * .08;
    const min = low - padding;
    const range = high - low + padding * 2;
    const coordinate = (fraction: number) => index ? height - 34 - fraction * (height - 58) : 58 + fraction * (width - 82);
    const ticks = !index && width < 440 ? 3 : 5;
    for (let i = 0; i <= ticks; i++) {
      const pos = coordinate(i / ticks);
      const value = min + range * i / ticks;
      const label = String(Number(value.toFixed(metric === 0 ? 0 : 2)));
      if (index) {
        draw('line', { x1: 58, x2: width - 24, y1: pos, y2: pos });
        draw('text', { x: 48, y: pos + 4, 'text-anchor': 'end' }, label);
      } else {
        draw('line', { x1: pos, x2: pos, y1: 24, y2: height - 34 });
        draw('text', { x: pos, y: height - 10 }, label);
      }
    }
    return (p: Plate) => coordinate((p.values[metric]! - min) / range);
  });
  return new Map(visible.map(p => [p.id, { x: scales[0](p), y: scales[1](p) }]));
}

// Keep family positions stable within each filtered graph. Lone records still have a node.
function network(visible: Plate[], width: number) {
  const positions = new Map<string, Point>();
  const clusters = new Map<string, string>();
  const families = groups.filter(group => visible.some(p => p.family === group));
  const columns = Math.min(families.length, Math.max(1, Math.floor(width / 202)));
  const cell = width / columns;
  plot.setAttribute('viewBox', `0 0 ${width} ${Math.ceil(families.length / columns) * 194}`);
  families.forEach((group, index) => {
    const members = visible.filter(p => p.family === group);
    for (const p of members) clusters.set(p.id, group);
    const center = { x: (index % columns + .5) * cell, y: Math.floor(index / columns) * 194 + 88 };
    const anchor = members.find(p => p.reference) ?? members[0];
    positions.set(anchor.id, group === 'other' && members.length > 1 ? { x: center.x - 65, y: center.y } : center);
    const rest = members.filter(p => p !== anchor);
    rest.forEach((p, i) => {
      const angle = 2 * Math.PI * i / rest.length + (group === 'other' ? 0 : Math.PI / 5);
      positions.set(p.id, { x: center.x + Math.cos(angle)*65, y: center.y + Math.sin(angle)*65 });
    });
    draw('text', { x: center.x, y: center.y + 93 }, anchor.group);
  });
  for (const edge of relations) {
    const start = positions.get(edge.from);
    const end = positions.get(edge.to);
    if (!start || !end) continue;
    // Route inter-family links through the gutter to avoid crossing unrelated nodes.
    let path = `M${start.x} ${start.y} L${end.x} ${end.y}`;
    if (clusters.get(edge.from) !== clusters.get(edge.to)) {
      path = start.y === end.y
        ? `M${start.x} ${start.y} v-78 H${end.x} V${end.y}`
        : `M${start.x} ${start.y} H${start.x + 87} V${start.y + 75} H${end.x + 87} V${end.y} H${end.x}`;
    }
    draw('path', { d: path, fill: 'none',
      'data-edge': edge.from + ' ' + edge.to, 'stroke-dasharray': edge.derived ? 'none' : '4 4' });
  }
  return positions;
}

function render() {
  panel.hidden = view === 'cards';
  cards.get(active)?.classList.remove('inspected');
  if (panel.hidden) return;
  const visible = plates.filter(p => !cards.get(p.id)!.hidden);
  layout.hidden = !visible.length;
  panel.querySelector<HTMLElement>('[data-empty]')!.hidden = !!visible.length;
  if (!visible.length) return;
  const graph = view === 'network';
  panel.querySelector<HTMLElement>('.plot-controls')!.hidden = graph;
  panel.querySelector<HTMLElement>('.network-key')!.hidden = !graph;
  picker.replaceChildren(...visible.map(p => new Option(p.name, p.id)));
  plot.replaceChildren();
  const width = Math.max(218, plot.parentElement!.clientWidth);
  const plotted = graph ? visible : visible.filter(p => axes.every(axis => p.values[Number(axis.value)] !== null));
  const missing = panel.querySelector<HTMLElement>('[data-unplotted]')!;
  missing.hidden = plotted.length === visible.length;
  missing.textContent = 'Not on this map, because they have no isoelectric point: '
    + visible.filter(p => !plotted.includes(p)).map(p => p.name).join(', ') + '.';
  const positions = graph ? network(visible, width) : plotted.length ? scatter(plotted, width) : new Map<string, Point>();
  for (const plate of plotted) {
    const { x, y } = positions.get(plate.id)!;
    const dot = draw('circle', { cx: x, cy: y, fill: color(plate), tabindex: 0, role: 'button',
      'aria-label': plate.name + ' · ' + plate.group, 'data-id': plate.id });
    const title = document.createElementNS(plot.namespaceURI, 'title');
    title.textContent = plate.name;
    dot.append(title);
    const show = () => inspect(plate);
    dot.addEventListener('click', () => {
      show();
      if (window.matchMedia('(max-width: 820px)').matches) preview.scrollIntoView({ block: 'nearest' });
    });
    dot.addEventListener('pointerenter', show);
    dot.addEventListener('focus', show);
    dot.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); show(); }
    });
  }
  key.replaceChildren();
  for (const family of groups) {
    const members = visible.filter(p => p.family === family);
    if (!members.length) continue;
    const button = document.createElement('button');
    button.type = 'button';
    const swatch = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    swatch.setAttribute('width', '12');
    swatch.setAttribute('height', '12');
    const spot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    spot.setAttribute('cx', '6');
    spot.setAttribute('cy', '6');
    spot.setAttribute('r', '5');
    spot.setAttribute('fill', color(members[0]));
    swatch.append(spot);
    button.append(swatch, members[0].group + ' · ' + members.length);
    const input = atlas.querySelector<HTMLInputElement>(`input[name="family"][value="${family}"]`)!;
    button.setAttribute('aria-pressed', String(input.checked));
    button.addEventListener('click', () => {
      const target = input.checked ? atlas.querySelector<HTMLInputElement>('input[name="family"][value="all"]')! : input;
      target.click();
    });
    key.append(button);
  }
  inspect(visible.find(p => p.id === active) ?? visible[0]);
}

const switches = explorer.querySelectorAll<HTMLButtonElement>('[data-view]');
for (const button of switches) button.addEventListener('click', () => {
  view = button.dataset.view!;
  for (const item of switches) item.setAttribute('aria-pressed', String(button === item));
  render();
});
picker.addEventListener('change', () => inspect(plates.find(p => p.id === picker.value)!));
preview.querySelector('[data-find]')!.addEventListener('click', () => {
  const card = cards.get(active)!;
  card.scrollIntoView({ block: 'center' });
  card.querySelector('a')!.focus({ preventScroll: true });
});
axes.forEach((axis, index) => axis.addEventListener('change', () => {
  const other = axes[1-index];
  if (axis.value === other.value) other.selectedIndex = (axis.selectedIndex + 1) % axis.options.length;
  render();
}));
atlas.addEventListener('atlas-filter', render);
new ResizeObserver(render).observe(plot.parentElement!);
explorer.hidden = false;
