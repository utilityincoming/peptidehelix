import type { Alignment, Member } from '../align';
import { displayCode } from './residue-class';

export interface SourceLink { label: string; url: string }
export interface PlateFacts {
  family: string;
  formula: string;
  targets: string[];
  halfLife: string | null;
  structure: string;
  termini: string;
  sources: { sequence: SourceLink; targets: SourceLink | null; halfLife: SourceLink | null; structure: SourceLink | null };
}

export interface Plate extends Omit<Member, 'sharesNumbering'> {
  /** Null where a property does not exist, as for the pI of a peptide that is never neutral. */
  values: (number | null)[];
  source: string;
  facts: PlateFacts;
  parent?: string;
  hasWheel?: boolean;
  modSources?: SourceLink[];
  pdb?: { id: string; chain?: string; offset: number; positions: number[] };
}

const metrics = ['Residues', 'Average mass (Da)', 'Monoisotopic mass (Da)', 'Charge at pH 7.4', 'pI', 'GRAVY'];
const precision = [0, 2, 4, 2, 2, 3];

function svg(tag: string, attributes: Record<string, string | number>) {
  const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
  return element;
}

// Include zero on each axis so opposite signs remain distinguishable without colour.
function bars(plates: Plate[], index: number) {
  const values = plates.map(p => p.values[index]);
  const numbers = values.map(value => value ?? 0);
  const min = Math.min(0, ...numbers);
  const range = Math.max(0, ...numbers) - min || 1;
  return numbers.map((value, i) => ({
    label: values[i]?.toFixed(precision[index]) ?? 'None',
    zero: -min / range,
    start: (Math.min(0, value) - min) / range,
    width: Math.abs(value) / range,
  }));
}

export function drawProperties(container: HTMLElement, plates: Plate[]) {
  container.replaceChildren();
  metrics.forEach((metric, index) => {
    const group = document.createElement('section');
    const title = document.createElement('h3');
    title.className = 'font-semibold';
    title.textContent = metric;
    const list = document.createElement('ul');
    bars(plates, index).forEach((bar, i) => {
      const row = document.createElement('li');
      const chart = svg('svg', { viewBox: '0 0 100 16', preserveAspectRatio: 'none', 'aria-hidden': 'true' });
      chart.append(svg('rect', { x: 100 * bar.start, width: 100 * bar.width, y: 3, height: 10, rx: 2, fill: 'var(--color-accent)' }),
        svg('rect', { x: bar.zero * 99, width: 1, height: 16, fill: 'currentColor' }));
      const value = document.createElement('output');
      value.textContent = bar.label;
      row.append(plates[i].data.name, chart, value);
      list.append(row);
    });
    group.append(title, list);
    container.append(group);
  });
}

export function exportFigure(plates: Plate[], alignment: Alignment) {
  const width = Math.max(1060, 300 + alignment.columns.length * 44);
  const height = 255 + plates.length * 80 + Math.ceil(metrics.length / 2) * (58 + 26 * plates.length);
  const figure = svg('svg', { width, height, viewBox: '0 0 ' + width + ' ' + height, 'font-family': 'Arial, sans-serif' });
  const text = (x: number, y: number, label: string, size = 14, color = '#0f172a') => {
    const node = svg('text', { x, y, fill: color, 'font-size': size });
    node.textContent = label;
    figure.append(node);
  };
  figure.append(svg('rect', { width, height, fill: 'white' }));
  text(30, 42, 'PeptideHelix  /  Sequence comparison', 25);
  text(30, 74, 'Reference positions · shaded differences · ◆ annotated position · – gap');
  alignment.columns.forEach((col, i) => text(280 + 44*i, 108, col.label || '·'));
  alignment.rows.forEach((row, index) => {
    const y = 142 + index * 40;
    text(30, y, row.name, 16);
    const mods = plates[index].data.modifications;
    text(30, y + 15, mods.filter(m => m.blocksNTerm || m.type === 'amidation').map(m => m.blocksNTerm ? 'N-acyl' : 'C-amide').join(' · '), 12);
    row.cells.forEach((cell, i) => {
      const x = 280 + 44*i;
      const special = mods.find(m => m.position === cell.number && m.residueLabel)?.residueLabel;
      if (cell.kind !== 'same' || cell.mods.length || special) figure.append(svg('rect', { x: x-4, y: y-20, width: 42, height: 28, fill: '#ccfbf1' }));
      const label = special ?? (cell.residue ? displayCode(cell.residue) : '–');
      text(x, y, label + (cell.mods.length ? '◆' : ''), 12);
    });
  });
  const top = 175 + plates.length * 40;
  const step = 58 + plates.length * 26;
  metrics.forEach((metric, index) => {
    const x = 30 + (index % 2) * width / 2;
    const y = top + Math.floor(index / 2) * step;
    text(x, y, metric, 18, '#096961');
    bars(plates, index).forEach((bar, i) => {
      const line = y + 28 + i * 26;
      text(x, line, plates[i].data.name);
      const scale = width / 2 - 345;
      figure.append(svg('rect', { x: x + 210 + bar.start * scale, y: line - 11, width: bar.width * scale, height: 10, fill: '#096961' }),
        svg('rect', { x: x + 210 + bar.zero * scale, y: line - 14, width: 1, height: 16, fill: '#0f172a' }));
      text(x + 220 + scale, line, bar.label);
    });
  });
  const footer = top + step * 3;
  plates.forEach((p, i) => text(30, footer + i * 32, p.data.name + ' · ' + p.source, 12));
  text(30, height - 30, location.origin + location.pathname + location.search, 13);
  const blob = new Blob([new XMLSerializer().serializeToString(figure)], { type: 'image/svg+xml' });
  const download = document.createElement('a');
  download.href = URL.createObjectURL(blob);
  download.download = 'peptidehelix-comparison.svg';
  download.click();
  setTimeout(() => URL.revokeObjectURL(download.href), 1000);
}
