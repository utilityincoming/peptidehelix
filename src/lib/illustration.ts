import { readFileSync } from 'node:fs';
import { projectedView, type Vec3 } from './backbone';
import { tokenize } from './chem/parse';
import { RESIDUES } from './chem/residues';
import { structureFile } from './compound';
import type { Compound } from './schema';

/** This plate describes the peptide ATOM records of 4ZGM chain B only.
 * Exclude the separate 32M heterogen, and keep alternate locations distinct. */
export function illustration(c: Compound) {
  const s = c.structure;
  if (s.source !== 'pdb' || s.id !== '4ZGM' || s.chain !== 'B') {
    throw new Error('Review the structure and annotations for The Invisible Molecule');
  }
  const file = structureFile(s)!;
  const tokens = tokenize(c.sequence);
  const sites = tokens.map((token, i) => {
    const position = c.numbering.start + i;
    return { position, label: RESIDUES[token].three + position, code: token,
      modification: c.modifications.find(m => m.position === position) };
  });
  const records = readFileSync('public' + file, 'utf8').split('\n')
    .filter(line => line.startsWith('ATOM  ') && line[21] === s.chain)
    .map(line => {
      const position = Number(line.slice(22, 26)) - (s.numberOffset ?? 0);
      const token = tokens[position - c.numbering.start];
      const alt = line[16].trim();
      const xyz = [30, 38, 46].map(i => Number.parseFloat(line.slice(i, i + 8))) as Vec3;
      const occupancy = Number.parseFloat(line.slice(54, 60));
      if (!xyz.every(Number.isFinite) || !Number.isFinite(occupancy) || !['', 'A', 'B'].includes(alt)
        || RESIDUES[token]?.three.toUpperCase() !== line.slice(17, 20).trim()) {
        throw new Error('Check 4ZGM chain B, residue ' + position);
      }
      return { position, name: line.slice(12, 16).trim(), element: line.slice(76, 78).trim(), alt, xyz, occupancy };
    });
  // One fixed projection for every layer, including both alternative positions.
  const { view } = projectedView(records.map(r => r.xyz));
  const limits = (axis: number) => {
    const values = view.map(p => p[axis]);
    const min = Math.min(...values), max = Math.max(...values);
    return { mid: (min + max) / 2, span: max - min };
  };
  const x = limits(0), y = limits(1);
  const scale = Math.min(660 / x.span, 274 / y.span);
  const atoms = view.map((_, i) => i).sort((a, b) => view[a][2] - view[b][2]).map(i => ({
    ...records[i], x: Math.round(360 + (view[i][0] - x.mid) * scale),
    y: Math.round(165 - (view[i][1] - y.mid) * scale),
  }));
  const a = atoms.filter(atom => atom.alt !== 'B');
  const b = atoms.filter(atom => atom.alt !== 'A');
  const identities = (set: typeof atoms) => set.map(r => r.position + ':' + r.name).sort();
  if (!a.length || new Set(identities(a)).size !== a.length || identities(a).join('|') !== identities(b).join('|')) {
    throw new Error('Check alternate atom locations in 4ZGM chain B');
  }
  const trace = a.filter(atom => atom.name === 'CA').sort((l, r) => l.position - r.position);
  const missing = sites.filter(site => !a.some(atom => atom.position === site.position));
  const alternatives = sites.filter(site => a.some(atom => atom.position === site.position && atom.alt));
  return { sites, atoms, trace, missing, alternatives, file,
    counts: { trace: trace.length, heavy: a.filter(atom => atom.element !== 'H').length, all: a.length } };
}

export type PlateAtom = ReturnType<typeof illustration>['atoms'][number];
