import { readdirSync, readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { parse } from 'yaml';
import { describe, expect, it } from 'vitest';
import { parseHistory } from '../../src/lib/build-info';
import releases from '../../src/lib/pdb-releases.json';
import { searchRecord } from '../../src/lib/search-index';
import { collectCitations } from '../../src/lib/citations';
import { matchPaper, paperResults, matchRecord, findSnippet, type PaletteRecord } from '../../src/lib/palette';
import { parseCompareIds, parseQuery } from '../../src/lib/query';
import { numberReferences } from '../../src/lib/references';
import { compoundSchema } from '../../src/lib/schema';
import { alignFamily } from '../../src/lib/align';
import { alignmentChanges, positionsText } from '../../src/lib/ui/alignment-changes';
import { matrixRows, splitRows } from '../../src/lib/ui/comparison-matrix';
import type { Plate } from '../../src/lib/ui/comparison-figure';
import { sequenceBlocks } from '../../src/lib/ui/sequence-blocks';
import { derive } from '../../src/lib/compound';

const compounds = new Map(readdirSync('src/content/compounds').map((f) => [basename(f, '.yaml'), compoundSchema.parse(parse(readFileSync(`src/content/compounds/${f}`, 'utf8')))]));
const records = new Map<string, PaletteRecord>([...compounds].map(([id, c]) => [id, searchRecord(id, c)]));
const search = (q: string) => [...records].map(([id, r]) => ({ id, m: matchRecord(r, parseQuery(q)) })).filter((x) => x.m)
  .sort((a, b) => b.m!.score - a.m!.score).map((x) => ({ id: x.id, reason: x.m!.reason }));

describe('command palette', () => {
  it('finds every compound for every PDB accession and primary paper', () => {
    for (const { id, publication } of releases) {
      const members = [...compounds].filter(([, c]) => c.structure.source === 'pdb' && c.structure.id === id);
      expect(members.length).toBeGreaterThan(0);
      for (const [slug] of members) {
        const queries = [id.toLowerCase(), 'PDB: ' + id, 'https://www.rcsb.org/structure/' + id];
        if (publication) queries.push(publication.doi, 'doi:' + publication.doi, 'https://doi.org/' + publication.doi);
        for (const q of queries) expect(matchRecord(records.get(slug)!, q)?.score, slug + ' ' + q).toBe(110);
      }
    }
    expect(search('7CZ5').map(r => r.id)).toEqual(expect.arrayContaining(['ghrh', 'sermorelin']));
    expect(search('10.1038/s41467-022-34629-3').map(r => r.id)).toEqual(expect.arrayContaining(['vip', 'pacap-27']));
  });
  it('ranks an exact name first', () => expect(search('glucagon')[0].id).toBe('glucagon'));
  it('finds aliases', () => expect(search('NN9535')[0].id).toBe('semaglutide'));
  it('finds a sequence snippet and says where', () => {
    expect(search('GEPPPGK')).toEqual([{ id: 'bpc-157', reason: 'Sequence match at residue 1' }]);
    expect(search('EGTFTSDVSSYLEGQAAKEFIAWLVRG').find((r) => r.id === 'semaglutide')?.reason).toBe('Sequence match at residue 9');
  });
  it('counts a bracketed residue once and never matches inside one', () => {
    expect(findSnippet('H[Aib]EGTF', 7, 'EGT')).toBe(9);
    expect(findSnippet('H[Aib]EGTF', 7, 'AIB')).toBeNull();
    expect(findSnippet('H[Aib]EGTF', 7, 'H[AIB]E')).toBe(7);
  });
  it('finds receptor targets, with or without the word receptor', () => {
    expect(search('GLP-2 receptor').map((r) => r.id).sort()).toEqual(['glp-2', 'teduglutide']);
  });
  it('finds DOIs as text and as links', () => {
    for (const q of ['10.1021/acs.jmedchem.5b00726', 'https://doi.org/10.1021/acs.jmedchem.5b00726', 'doi:10.1021/acs.jmedchem.5b00726']) {
      expect(search(q).map((r) => r.id), q).toContain('semaglutide');
    }
  });
  it('returns nothing for text no record holds', () => expect(search('no such record')).toEqual([]));
});

describe('input validators', () => {
  it('cleans search text', () => {
    expect(parseQuery('  a\u0000\n b ')).toBe('a b');
    expect(parseQuery('x'.repeat(500))).toHaveLength(100);
    expect(parseQuery(null)).toBe('');
  });
  it('accepts only known, distinct slugs, up to four', () => {
    expect(parseCompareIds('vip,vip,glp-1,nope,../x,gip,ghrh,grp', compounds)).toEqual(['vip', 'glp-1', 'gip', 'ghrh']);
    expect(parseCompareIds('<script>,A,constructor', compounds)).toEqual([]);
    expect(parseCompareIds(null)).toEqual([]);
  });
});

describe('numbered references', () => {
  it('numbers every citation on every record, starting with the sequence source', () => {
    for (const c of compounds.values()) {
      const { list, numberOf } = numberReferences(c);
      expect(numberOf(c.sequenceCitation)).toBe(1);
      expect(list.map((r) => r.n)).toEqual(list.map((_, i) => i + 1));
      for (const { citation } of collectCitations(c)) expect(numberOf(citation)).toBeGreaterThan(0);
    }
  });
});

describe('sequence blocks', () => {
  it('splits into tens and keeps the published numbering', () => {
    const c = compounds.get('semaglutide')!;
    const d = derive(c);
    const blocks = sequenceBlocks(d.tokens, d.numbers, c.modifications);
    expect(blocks.map((b) => b.length)).toEqual([10, 10, 10, 1]);
    expect(blocks.map((b) => b[0].number)).toEqual([7, 17, 27, 37]);
    expect(blocks[1].find((r) => r.number === 26)).toMatchObject({ label: 'K', modified: true });
  });
});

describe('comparison matrix', () => {
  const plate = (slug: string, length: number, mass: number, targets: string[]): Plate => ({
    slug, data: { name: slug, sequence: 'A', numbering: { start: 1 }, modifications: [] } as unknown as Plate['data'],
    values: [length, mass, mass, 0, 5, 0], source: '',
    facts: { family: 'F', formula: 'C', targets, halfLife: null, structure: 's', termini: 't', sources: { sequence: { label: 'PDB 1ABC', url: '#' }, targets: null, halfLife: null, structure: null } },
  });
  const rows = matrixRows([plate('a', 31, 100, ['GLP-1']), plate('b', 39, 100.001, [])]);
  const row = (label: string) => rows.find((r) => r.label === label)!.cells;
  it('marks a length difference against the reference', () => expect(row('Sequence length')[1]).toMatchObject({ differs: true, delta: '+8' }));
  it('does not mark a difference that rounds away', () => expect(row('Average mass')[1].differs).toBe(false));
  it('says None, with no delta, where a peptide has no pI', () => {
    const noPI = { ...plate('c', 10, 100, []), values: [10, 100, 100, 0.59, null, 0] };
    const pI = (...plates: Plate[]) => matrixRows(plates).find((r) => r.label === 'Isoelectric point (pI)')!.cells;
    expect(pI(plate('a', 31, 100, []), noPI)[1]).toMatchObject({ text: 'None', differs: true });
    expect(pI(plate('a', 31, 100, []), noPI)[1].delta).toBeUndefined();
    expect(pI(noPI, noPI)[1].differs).toBe(false);
  });
  it('takes a delta from the printed values', () => {
    const cells = matrixRows([plate('a', 31, 1.006, []), plate('b', 31, 2.004, [])]).find((r) => r.label === 'Average mass')!.cells;
    expect(cells.map((c) => c.text)).toEqual(['1.01 Da', '2.00 Da']);
    expect(cells[1].delta).toBe('+0.99');
  });
  it('puts every row in exactly one group', () => {
    const { differ, match } = splitRows([plate('a', 31, 100, ['GLP-1']), plate('b', 39, 100.001, [])]);
    expect(differ.map((r) => r.label)).toEqual(['Sequence length', 'Receptor targets', 'Monoisotopic mass']);
    expect(differ.length + match.length).toBe(rows.length);
  });
  it('marks different targets', () => expect(row('Receptor targets').map((c) => c.differs)).toEqual([false, true]));
});

describe('alignment changes', () => {
  const changes = (a: string, b: string, sharesNumbering: boolean) => {
    const [x, y] = [compounds.get(a)!, compounds.get(b)!];
    const { rows: [reference, row] } = alignFamily({ slug: a, data: x, sharesNumbering: true }, [{ slug: a, data: x, sharesNumbering: true }, { slug: b, data: y, sharesNumbering }]);
    return alignmentChanges(reference, row, x.modifications, y.modifications);
  };
  it('lists substitutions and annotated residues at their published numbers', () => {
    const list = changes('glp-1', 'semaglutide', true);
    expect(list.map((c) => c.label)).toEqual(['Ala8 → Aib8', 'Lys26', 'Lys34 → Arg34']);
    expect(list[1].detail).toContain('C18 fatty diacid');
    expect(positionsText(list)).toBe('3 positions differ');
  });
  it('joins a run of missing residues and shows a stereochemical label', () => {
    const list = changes('ghrh', 'cjc-1295', true);
    expect(list[0].label).toBe('Ala2 → D-Ala2');
    expect(list.at(-1)).toMatchObject({ label: '31–44 missing', positions: 14 });
  });
  it('reports the same change in the other direction as an addition', () => {
    expect(changes('sermorelin', 'ghrh', true).at(-1)).toMatchObject({ label: '30–44 added', positions: 15 });
  });
  it('finds nothing between a record and itself', () => {
    for (const id of compounds.keys()) expect(changes(id, id, true), id).toEqual([]);
    expect(positionsText([])).toBe('No positions differ');
  });
});

describe('record history', () => {
  it('reads record changes and ignores other files and empty commits', () => {
    const log = '@abc|2026-12-01T00:00:00Z\n\nA\tsrc/content/compounds/vip.yaml\nM\tsrc/content/families/vip.yaml\nM\tsrc/content/readme.md\n@def|2026-11-01T00:00:00Z\n';
    expect(parseHistory(log)).toEqual([{ hash: 'abc', date: '2026-12-01T00:00:00Z', records: [
      { collection: 'compounds', slug: 'vip', type: 'added' }, { collection: 'families', slug: 'vip', type: 'changed' },
    ] }]);
  });
});

it('finds each paper by title, journal, authors and identifiers with one shared target', () => {
  for (const p of paperResults) {
    for (const q of [p.title, p.journal, p.authors[0], 'https://doi.org/' + p.doi, ...p.ids]) {
      expect(matchPaper(p, parseQuery(q)), q).not.toBeNull();
    }
    if (p.pmid) expect(matchPaper(p, 'PMID ' + p.pmid)?.score).toBe(109);
    expect(matchPaper(p, '')).toBeNull();
  }
  const shared = paperResults.filter(p => p.ids.includes('8E3Z'));
  expect(shared.map(p => p.href)).toEqual(['/literature#paper-8E3X']);
});
