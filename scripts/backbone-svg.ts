import { structureLabel } from '../src/lib/structure';
/**
 * Build-time generator of backbone drawings (renderer v2, src/lib/backbone.ts) into
 * public/backbones/: <slug>.svg (thumb, cards) and <slug>-plate.svg (hero, OG, compound
 * page). Compounds with a PDB structure get the depth-cued Cα tube; every other compound
 * gets the letter-ribbon fallback. Fails the build if a declared PDB structure yields
 * fewer than two Cα atoms.
 */
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { tokenize } from '../src/lib/chem/parse';
import { residueClass, type ResidueClass } from '../src/lib/ui/residue-class';
import { backboneSvg, letterRibbonSvg, sharedScale, type Vec3 } from '../src/lib/backbone';

const OUT = join(process.cwd(), 'public/backbones');
const STRUCT = join(process.cwd(), 'public/structures');
const COMPOUNDS = join(process.cwd(), 'src/content/compounds');

const THREE_TO_ONE: Record<string, string> = {
  ALA: 'A', ARG: 'R', ASN: 'N', ASP: 'D', CYS: 'C', GLN: 'Q', GLU: 'E', GLY: 'G', HIS: 'H',
  DPN: 'F', // D-phenylalanine: phenylalanine mirrored, so it keeps phenylalanine's class.
  ILE: 'I', LEU: 'L', LYS: 'K', MET: 'M', PHE: 'F', PRO: 'P', SER: 'S', THR: 'T', TRP: 'W', TYR: 'Y', VAL: 'V',
};
// The viewer uses the same offset to translate deposited residue IDs to plate numbers.
function verifyPositions(file: string, sequence: string, start: number, offset: number) {
  const tokens = tokenize(sequence);
  const codes: Record<string, string> = { ...THREE_TO_ONE, AIB: '[Aib]', '2ML': '[aMeL]', NLE: '[Nle]' };
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    if (!/^(ATOM {2}|HETATM)/.test(line) || line.slice(12, 16).trim() !== 'CA') continue;
    const number = Number(line.slice(22, 26)) - offset;
    const residue = codes[line.slice(17, 20)];
    if (!residue || tokens[number - start] !== residue) {
      throw new Error(`${file}: coordinate mismatch at plate residue ${number}`);
    }
  }
}

const classOfResName = (res: string): ResidueClass => {
  const one = THREE_TO_ONE[res];
  return one ? residueClass(one) : 'nonstandard';
};

/** Cα coordinates and residue classes from a PDB chain (altLoc blank/A only). */
export function readCalpha(file: string, chain: string): { pts: Vec3[]; classes: ResidueClass[] } {
  const pts: Vec3[] = [];
  const classes: ResidueClass[] = [];
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    if (!line.startsWith('ATOM') && !line.startsWith('HETATM')) continue;
    if (line.slice(12, 16).trim() !== 'CA') continue;
    const alt = line[16];
    if (alt !== ' ' && alt !== 'A') continue;
    if (line[21] !== chain) continue;
    const x = parseFloat(line.slice(30, 38)), y = parseFloat(line.slice(38, 46)), z = parseFloat(line.slice(46, 54));
    if (![x, y, z].every(Number.isFinite)) continue;
    pts.push([x, y, z]);
    classes.push(classOfResName(line.slice(17, 20).trim()));
  }
  return { pts, classes };
}

// Preserve the renderer's viewBox and artwork at every intrinsic size.
function sized(svg: string, width: number) {
  return svg.replace('<svg ', `<svg width="${width}" height="${width * 2 / 3}" `);
}

function main() {
  mkdirSync(OUT, { recursive: true });
  let tubes = 0, ribbons = 0;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const records = readdirSync(COMPOUNDS).filter((n) => n.endsWith('.yaml')).map((f) => ({ slug: f.replace(/\.yaml$/, ''), d: parse(readFileSync(join(COMPOUNDS, f), 'utf8')) as any }));
  const traces = new Map<string, { pts: Vec3[]; classes: ResidueClass[]; source: string }>();
  for (const { slug, d } of records) {
    if (d.structure?.source !== 'pdb') continue;
    const chain = d.structure.chain ?? '';
    const file = join(STRUCT, `${String(d.structure.id).toLowerCase()}${chain ? '-' + chain : ''}.pdb`);
    verifyPositions(file, d.sequence, d.numbering?.start ?? 1, d.structure.numberOffset ?? 0);
    const { pts, classes } = readCalpha(file, chain);
    if (pts.length < 2) throw new Error(`${slug}: structure ${d.structure.id} chain ${chain} yielded ${pts.length} Cα atoms; cannot build a backbone SVG`);
    traces.set(slug, { pts, classes, source: `PDB ${d.structure.id}${chain ? ` chain ${chain}` : ''}` });
  }
  // Thumbnails share one px-per-Å scale so their lengths compare; plates fit their own frame.
  const scale = sharedScale([...traces.values()].map((t) => t.pts));
  for (const { slug, d } of records) {
    let thumb: string, plate: string;
    const tr = traces.get(slug);
    if (tr) {
      const { pts, classes, source } = tr;
      thumb = backboneSvg({ pts, classes, source, scale }, 'thumb');
      plate = backboneSvg({ pts, classes, source }, 'plate');
      tubes++;
    } else {
      const tokens = tokenize(d.sequence);
      thumb = letterRibbonSvg(tokens, 'thumb', structureLabel(d.structure));
      plate = letterRibbonSvg(tokens, 'plate', structureLabel(d.structure));
      ribbons++;
    }
    writeFileSync(join(OUT, `${slug}-150.svg`), sized(thumb, 150));
    writeFileSync(join(OUT, `${slug}.svg`), sized(thumb, 300));
    writeFileSync(join(OUT, `${slug}-plate.svg`), sized(plate, 600));
    writeFileSync(join(OUT, `${slug}-plate@2x.svg`), sized(plate, 1200));
  }
  console.log(`backbones v2 → ${tubes} Cα tubes, ${ribbons} letter ribbons (thumb + plate each); thumbnail scale ${scale.toFixed(3)} px/Å`);
}

main();
