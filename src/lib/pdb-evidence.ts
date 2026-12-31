import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { structureFile } from './compound';
import type { Compound } from './schema';

export const methods = {
  em: 'Electron microscopy',
  xray: 'X-ray diffraction',
  nmr: 'Solution NMR',
} as const;

function methodGroup(method: string): keyof typeof methods {
  if (/^(Cryo-EM|Electron microscopy)/i.test(method)) return 'em';
  if (/^X-ray/i.test(method)) return 'xray';
  if (/^Solution NMR/i.test(method)) return 'nmr';
  throw new Error('Unclassified PDB method ' + method);
}

/** Index the same single-chain files used by the viewer. Count one Cα per local position. */
export function pdbEvidence(c: Compound, length: number) {
  const s = c.structure;
  if (s.source !== 'pdb') return;
  if (s.citation.source === 'pdb' && s.citation.id.toUpperCase() !== s.id.toUpperCase()) {
    throw new Error(c.name + ' · PDB ' + s.id + ' cites ' + s.citation.id);
  }
  const offset = s.numberOffset ?? 0;
  const positions = new Set<number>();
  const file = readFileSync('public' + structureFile(s), 'utf8');
  for (const { number } of alphaCarbons(c, length, file)) positions.add(number);
  if (!positions.size) throw new Error(`${c.name} · ${s.id} · no mapped Cα coordinates`);
  return {
    sha256: createHash('sha256').update(file).digest('hex'),
    id: s.id, chain: s.chain, offset, positions: [...positions],
    method: s.method, group: methodGroup(s.method), length,
    coverage: positions.size === length ? 'complete' : 'partial',
    url: 'https://www.rcsb.org/structure/' + s.id,
  };
}

export type PdbEvidence = NonNullable<ReturnType<typeof pdbEvidence>>;

/** Use one chain and alternate-location policy for coverage and rendered coordinates. */
export function* alphaCarbons(c: Compound, length: number, file: string) {
  const s = c.structure;
  if (s.source !== 'pdb') return;
  const offset = s.numberOffset ?? 0;
  const start = c.numbering.start;
  for (const line of file.split('\n')) {
    if (!/^(ATOM {2}|HETATM)/.test(line) || line.slice(12, 16).trim() !== 'CA') continue;
    if (line[16] !== ' ' && line[16] !== 'A') continue;
    if (s.chain && line[21] !== s.chain) continue;
    const number = Number(line.slice(22, 26));
    if (!Number.isInteger(number) || number - offset < start || number - offset >= start + length) {
      throw new Error(`${c.name} · ${s.id} · unmapped Cα at ${number}`);
    }
    yield { number, line };
  }
}
