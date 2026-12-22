/** Ranking behind the command palette. Pure, so tests run it over the published records. */

export interface PaletteRecord {
  /** Display name first, then aliases, separated by "|". */
  names: string;
  /** Sequence as published, with bracketed residues, e.g. "H[Aib]EG". */
  sequence: string;
  /** Number of the first residue. */
  start: number;
  targets: string;
  /** Citation identifiers, separated by "|". */
  refs: string;
}
export interface Match { score: number; reason: string }

const fold = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** Residue number where `snippet` starts, or null if the sequence does not contain it. */
export function findSnippet(sequence: string, start: number, snippet: string): number | null {
  const at = sequence.toUpperCase().indexOf(snippet);
  if (at === -1) return null;
  const before = sequence.slice(0, at);
  if ((before.match(/\[/g) ?? []).length !== (before.match(/\]/g) ?? []).length) return null; // inside [Aib]
  return start + before.replace(/\[[^\]]*\]/g, 'X').length;
}

/** How well a record matches, or null. Names rank above receptor targets, sequences and citations. */
export function matchRecord(r: PaletteRecord, query: string): Match | null {
  const q = fold(query);
  if (!q) return { score: 0, reason: '' };
  const names = r.names.split('|').map(fold);
  if (names.includes(q)) return { score: 100, reason: '' };
  if (names.some((n) => n.startsWith(q))) return { score: 90, reason: '' };
  if (names.some((n) => q.split(' ').every((w) => n.includes(w)))) return { score: 80, reason: '' };

  const target = q.replace(/ (receptor|agonist)s?( agonist)?$/, '');
  if (r.targets.split('|').some((t) => t && (fold(t) === target || (target.length > 2 && fold(t).startsWith(target))))) return { score: 60, reason: `Receptor target: ${r.targets.split('|').join(', ')}` };

  const snippet = query.replace(/[\s-]/g, '').toUpperCase();
  if (/^[A-Z[\]]{3,}$/.test(snippet)) {
    const at = findSnippet(r.sequence, r.start, snippet);
    if (at !== null) return { score: 50, reason: `Sequence match at residue ${at}` };
  }

  const id = query.toLowerCase().replace(/^(https?:\/\/)?(dx\.)?doi\.org\//, '').replace(/^(doi|pmid|pdb|uniprot|cid)[:\s]+/, '').trim();
  if (id.length >= 3) {
    const ref = r.refs.split('|').find((x) => x.toLowerCase().includes(id));
    if (ref) return { score: 40, reason: `Cites ${ref}` };
  }
  return null;
}
