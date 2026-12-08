/**
 * Downloads each compound's experimental structure from RCSB once and stores
 * only the chain(s) for that compound in public/structures/, so the site never
 * contacts a third-party host at runtime (CSP connect-src 'self').
 *
 * Run manually when data changes:  npx tsx scripts/fetch-structures.ts
 * Output files are committed. Provenance is written as REMARK lines.
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, basename } from 'node:path';
import { parse } from 'yaml';
import { compoundSchema } from '../src/lib/schema';

const dir = join(process.cwd(), 'src/content/compounds');
const out = join(process.cwd(), 'public/structures');
mkdirSync(out, { recursive: true });

for (const f of readdirSync(dir).filter((x) => x.endsWith('.yaml'))) {
  const c = compoundSchema.parse(parse(readFileSync(join(dir, f), 'utf8')));
  if (c.structure.source !== 'pdb') continue;
  const { id, chain } = c.structure;
  const url = `https://files.rcsb.org/download/${id}.pdb`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  const lines = (await res.text()).split('\n');
  const keepChain = (l: string) => !chain || l[21] === chain;
  // Keep only the first model (NMR ensembles), the chosen chain, and no waters.
  const firstModelEnd = lines.findIndex((l) => l.startsWith('ENDMDL'));
  const model1 = firstModelEnd === -1 ? lines : lines.slice(0, firstModelEnd);
  const atomsModel1 = model1.filter((l) => /^(ATOM {2}|HETATM|TER {3})/.test(l) && keepChain(l) && !/^HETATM.{11}HOH/.test(l));
  const helix = lines.filter((l) => l.startsWith('HELIX ') && (!chain || l[19] === chain));
  const sheet = lines.filter((l) => l.startsWith('SHEET ') && (!chain || l[21] === chain));
  const header = [
    `REMARK   1 PEPTIDEHELIX EXTRACT OF PDB ENTRY ${id}${chain ? ' CHAIN ' + chain : ''}`,
    `REMARK   1 SOURCE ${url}`,
    `REMARK   1 RETRIEVED ${new Date().toISOString().slice(0, 10)}`,
  ];
  const name = `${id.toLowerCase()}${chain ? '-' + chain : ''}.pdb`;
  writeFileSync(join(out, name), [...header, ...helix, ...sheet, ...atomsModel1, 'END', ''].join('\n'));
  console.log(`${basename(f)} → public/structures/${name} (${atomsModel1.length} lines)`);
}
