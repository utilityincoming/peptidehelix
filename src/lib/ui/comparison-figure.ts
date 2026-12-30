import type { PdbEvidence } from '../pdb-evidence';
import type { Member } from '../align';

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
  updated?: string;
  structureNote?: string;
  structurePath?: string | null;
  hasWheel?: boolean;
  modSources?: SourceLink[];
  pdb?: PdbEvidence;
}

export const metrics = ['Residues', 'Average mass (Da)', 'Monoisotopic mass (Da)', 'Charge at pH 7.4', 'pI', 'GRAVY'];
const precision = [0, 2, 4, 2, 2, 3];

function svg(tag: string, attributes: Record<string, string | number>) {
  const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
  return element;
}

// Include zero on each axis so opposite signs remain distinguishable without colour.
export function bars(plates: Plate[], index: number) {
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
