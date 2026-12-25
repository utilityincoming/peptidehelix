import type { Compound } from './schema';
import { numberReferences } from './references';
import { tokenize } from './chem';

/**
 * Record notes: the cited paragraphs under a record's summary. The text is plain, with three marks:
 *   [3]                          entry 3 of the record's own reference list
 *   <!-- gap: what is missing --> a statement the cited sources do not hold, shown to readers as a gap
 *   [name](slug)                 another record, or [text](#gaps) for the list on /methodology
 */
export type Segment =
  | { kind: 'text' | 'mono' | 'gap'; text: string }
  | { kind: 'cite'; n: number }
  | { kind: 'link'; text: string; target: string };

const MARK = /<!--\s*gap:\s*([\s\S]*?)\s*-->|\[(\d+)\]|\[([^\]]+)\]\(([a-z0-9#-]+)\)/g;

const RESIDUE = '(?:Ala|Arg|Asn|Asp|Cys|Gln|Glu|Gly|His|Ile|Leu|Lys|Met|Phe|Pro|Ser|Thr|Trp|Tyr|Val|Aib|αMeLeu|Nle)';
/** Numbers, positions and identifiers. A number inside a name ("GLP-1(7-37)", "2-aminoisobutyric acid") is part of it. */
const MONO = new RegExp([
  'NCT\\d{8}',
  '\\b(?:C\\d+H\\d+[A-Z0-9][A-Za-z0-9]*)\\b',
  '\\b[OPQ]\\d[A-Z0-9]{3}\\d\\b',
  '\\b[1-9](?=[A-Z0-9]*[A-Z])[A-Z0-9]{3}\\b',
  `(?:D-)?${RESIDUE}\\d+(?:[–-]${RESIDUE}?\\d+)?`,
  '(?<![\\p{L}\\p{N}_-]|[\\p{L}\\p{N}]\\()−?\\d+(?:[.,]\\d+)*(?:[–-]\\d+(?:\\.\\d+)?)?(?![\\p{L}\\p{N}_]|[.,]\\d|-(?!residue|hour)\\p{L})',
].join('|'), 'gu');

function plain(text: string): Segment[] {
  const out: Segment[] = [];
  let at = 0;
  for (const m of text.matchAll(MONO)) {
    if (m.index > at) out.push({ kind: 'text', text: text.slice(at, m.index) });
    out.push({ kind: 'mono', text: m[0] });
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push({ kind: 'text', text: text.slice(at) });
  return out;
}

export function parseProse(source: string): Segment[] {
  const text = source.trim();
  const out: Segment[] = [];
  let at = 0;
  for (const m of text.matchAll(MARK)) {
    out.push(...plain(text.slice(at, m.index)));
    if (m[1] !== undefined) out.push({ kind: 'gap', text: m[1] });
    else if (m[2] !== undefined) out.push({ kind: 'cite', n: Number(m[2]) });
    else out.push({ kind: 'link', text: m[3], target: m[4] });
    at = m.index + m[0].length;
  }
  out.push(...plain(text.slice(at)));
  return out;
}

/** The words a reader sees as prose: no gap notes, no markers, link text kept. */
const visible = (source: string) => source.replace(MARK, (_, _gap, _n, label) => label ?? '');
export const wordCount = (source: string) => visible(source).split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
export const hasGap = (source: string) => /<!--\s*gap:/.test(source);

const hasMarker = (source: string) => /\[\d+\]/.test(source);

/** Sentences with their markers and without gap notes, so an uncited one can be named. */
const sentences = (source: string) => source.replace(/<!--[\s\S]*?-->/g, ' ').replace(/\be\.g\. /g, 'e.g.')
  .split(/(?<=[.?!])\s+(?=[\p{Lu}\d“"])/u).map((s) => s.trim()).filter(Boolean);

type Limits = readonly [min: number, max: number];
/** Words per block. The upper limit always fails the build; the lower one is waived where a gap is recorded. */
export const LIMITS = {
  why: [80, 120],
  modification: [40, 60],
  receptor: [40, 80],
  readInstead: [30, 50],
  status: [25, 40],
  disambiguation: [20, 40],
  structureCaveat: [15, 60],
} as const satisfies Record<string, Limits>;

export const STATUS = /^(Approved|Investigational|Research-only|Not settled)\b/;

/**
 * The positions "What each modification does" has to cover, in order: every recorded modification and
 * every non-standard residue. A run of deleted residues counts once, at its first position. `null` is
 * a change to the whole molecule, or a record with no modified position.
 */
export function modifiedPositions(c: Compound): (number | null)[] {
  const start = c.numbering.start;
  const tokens = tokenize(c.sequence);
  const found = new Set<number | null>();
  const deleted = new Set(c.modifications.filter((m) => m.type === 'deletion').map((m) => m.position!));
  for (const m of c.modifications) {
    if (m.type === 'deletion' && deleted.has(m.position! - 1)) continue;
    found.add(m.position ?? (m.type === 'amidation' ? start + tokens.length - 1 : null));
  }
  tokens.forEach((t, i) => { if (t.length > 1) found.add(start + i); });
  if (found.size === 0) found.add(null);
  return [...found].sort((a, b) => (a ?? 0) - (b ?? 0));
}

export function proseErrors(c: Compound, exists: (slug: string) => boolean): string[] {
  const p = c.prose;
  const errors: string[] = [];
  const listed = numberReferences(c).list.length;
  if (p.references !== listed) errors.push(`prose.references: written against ${p.references} references but the list has ${listed}; check every marker`);

  const block = (name: string, text: string, [min, max]: Limits, cited = true) => {
    const words = wordCount(text);
    if (words > max) errors.push(`prose.${name}: ${words} words, over the ${max}-word limit`);
    if (words < min && !hasGap(text)) errors.push(`prose.${name}: ${words} words, under the ${min}-word minimum, and no gap is recorded`);
    for (const s of parseProse(text)) {
      if (s.kind === 'cite') {
        if (s.n < 1 || s.n > listed) errors.push(`prose.${name}: marker [${s.n}] does not resolve; the record has ${listed} references`);
      }
      if (s.kind === 'link' && s.target !== '#gaps' && !exists(s.target)) errors.push(`prose.${name}: link to unknown record "${s.target}"`);
      if (s.kind === 'text' && /<!--|-->|\[\d*\]/.test(s.text)) errors.push(`prose.${name}: unreadable marker in "${s.text.trim()}"`);
    }
    if (!cited) return;
    for (const s of sentences(text)) {
      // The opening verdict ("Approved.") is a heading in all but name; the sentences after it carry the sources.
      if (name === 'status' && STATUS.test(s) && wordCount(s) <= 4) continue;
      // The gap-list entry is quoted word for word, so its sentences cannot each take a marker.
      if (name === 'disambiguation' && hasMarker(text)) break;
      if (!hasMarker(s)) errors.push(`prose.${name}: uncited sentence "${s.slice(0, 80)}"`);
    }
  };

  block('why', p.why, LIMITS.why);
  const expected = modifiedPositions(c);
  const written = p.modifications.map((m) => m.position);
  if (written.join() !== expected.join()) {
    const show = (l: (number | null)[]) => l.map((n) => n ?? 'whole molecule').join(', ');
    errors.push(`prose.modifications: covers ${show(written)}; the record has ${show(expected)}`);
  }
  p.modifications.forEach((m, i) => block(`modifications[${i}]`, m.text, LIMITS.modification));

  const sequenceOnly = c.structure.source === 'none' && !!c.structure.sequenceOnly;
  if (sequenceOnly) {
    if (!p.readInstead) errors.push('prose.readInstead: required on a sequence-only record');
    if (p.receptor) errors.push('prose.receptor: replaced by readInstead on a sequence-only record');
  } else {
    if (!p.receptor) errors.push('prose.receptor: required');
    if (p.readInstead) errors.push('prose.readInstead: only for sequence-only records');
  }
  if (p.receptor) block('receptor', p.receptor, LIMITS.receptor);
  if (p.readInstead) block('readInstead', p.readInstead, LIMITS.readInstead, false);

  block('status', p.status, LIMITS.status);
  if (!STATUS.test(p.status)) errors.push('prose.status: must open with Approved, Investigational, Research-only or Not settled');

  if (p.disambiguation) {
    block('disambiguation', p.disambiguation, LIMITS.disambiguation);
    const bare = p.disambiguation.replace(/\s*\[\d+\]/g, '');
    if (!c.todos.some((t) => bare.includes(t))) errors.push('prose.disambiguation: must carry a known gap of this record word for word');
    if (!p.disambiguation.includes('](#gaps)')) errors.push('prose.disambiguation: must link to the gap list');
  }
  if (p.structureCaveat) {
    if (c.structure.source === 'none') errors.push('prose.structureCaveat: the record has no structure');
    block('structureCaveat', p.structureCaveat, LIMITS.structureCaveat);
  }
  return errors;
}

/** How the PDB model differs from the compound, read from the extracted chain. Empty when it is complete. */
export function modelDifferences(c: Compound, pdb: string): string[] {
  const atoms = pdb.split(/\r?\n/).filter((l) => /^(ATOM {2}|HETATM)/.test(l)).map((l) => ({
    residue: l.slice(17, 20).trim(), number: Number(l.slice(22, 26)), atom: l.slice(12, 16).trim(),
    xyz: [l.slice(30, 38), l.slice(38, 46), l.slice(46, 54)].map(Number),
  }));
  const offset = c.structure.source === 'pdb' ? c.structure.numberOffset ?? 0 : 0;
  const start = c.numbering.start;
  const length = tokenize(c.sequence).length;
  const backbone = [...new Set(atoms.filter((a) => a.atom === 'CA').map((a) => a.number))];
  const extra = [...new Set(atoms.filter((a) => a.atom === 'N' && !backbone.includes(a.number)).map((a) => a.residue))];
  const out: string[] = [];
  if (backbone.length < length) out.push(`${length - backbone.length} of ${length} residues have no coordinates`);
  if (extra.some((r) => r !== 'NH2')) out.push(`extra residue ${extra.filter((r) => r !== 'NH2').join(', ')}`);
  if (c.modifications.some((m) => m.type === 'amidation') && !atoms.some((a) => a.residue === 'NH2')) out.push('no C-terminal amide in the model');
  // Any cited group that caps a nitrogen (a fatty acid, an acetyl) should be bonded in the model.
  const capping = (m: Compound['modifications'][number]) =>
    m.type === 'lipidation' || (m.type === 'other' && !!m.formulaDelta && (m.blocksNTerm || m.blocksSideChain));
  for (const m of c.modifications.filter(capping)) {
    const amine = atoms.find((a) => a.number === (m.position ?? start) + offset && a.atom === (m.blocksSideChain ? 'NZ' : 'N'));
    const bonded = amine && atoms.some((a) => a.residue !== amine.residue && a.number !== amine.number
      && !backbone.includes(a.number) && Math.hypot(...a.xyz.map((v, i) => v - amine.xyz[i])) < 1.6);
    if (!bonded) out.push(`no group bonded at position ${m.position}`);
  }
  return out;
}
