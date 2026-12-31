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
  const id = query.trim().toLowerCase()
    .replace(/^(?:https?:\/\/)?(?:(?:dx\.)?doi\.org\/|(?:www\.)?rcsb\.org\/structure\/)/, '')
    .replace(/^(doi|pmid|pdb|uniprot|cid)[:\s]+/, '').trim();
  const refs = r.refs.split('|');
  if (/^(?:[0-9][a-z0-9]{3}|10\.\d{4,9}\/\S+)$/.test(id)) {
    const exact = refs.find(ref => ref.toLowerCase().replace(/^(doi|pdb) /, '') === id);
    if (exact) return { score: 110, reason: 'Cites ' + exact };
  }
  const q = fold(query);
  if (!q) return { score: 0, reason: '' };
  const labels = r.names.split('|');
  const names = labels.map(fold);
  const reason = (i: number) => i === 0 ? 'Name match' : 'Also indexed as ' + labels[i];
  const exact = names.indexOf(q);
  if (exact >= 0) return { score: 100, reason: reason(exact) };
  const prefix = names.findIndex(n => n.startsWith(q));
  if (prefix >= 0) return { score: 90, reason: reason(prefix) };
  const part = names.findIndex(n => q.split(' ').every(w => n.includes(w)));
  if (part >= 0) return { score: 80, reason: reason(part) };

  const target = q.replace(/ (receptor|agonist)s?( agonist)?$/, '');
  if (r.targets.split('|').some((t) => t && (fold(t) === target || (target.length > 2 && fold(t).startsWith(target))))) return { score: 60, reason: `Receptor target: ${r.targets.split('|').join(', ')}` };

  const snippet = query.replace(/[\s-]/g, '').toUpperCase();
  if (/^[A-Z[\]]{3,}$/.test(snippet)) {
    const at = findSnippet(r.sequence, r.start, snippet);
    if (at !== null) return { score: 50, reason: `Sequence match at residue ${at}` };
  }

  if (id.length >= 3) {
    const ref = refs.find((x) => x.toLowerCase().includes(id));
    if (ref) return { score: 40, reason: `Cites ${ref}` };
  }
  return null;
}
