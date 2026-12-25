import { readdirSync, readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { parse } from 'yaml';
import { describe, expect, it } from 'vitest';
import { structureFile } from '../../src/lib/compound';
import { modelDifferences, modifiedPositions, parseProse, proseErrors, wordCount } from '../../src/lib/prose';
import { compoundSchema, type Compound } from '../../src/lib/schema';

const dir = 'src/content/compounds';
const records = new Map(readdirSync(dir).filter((f) => f.endsWith('.yaml'))
  .map((f) => [basename(f, '.yaml'), compoundSchema.parse(parse(readFileSync(`${dir}/${f}`, 'utf8')))]));
const get = (slug: string) => structuredClone(records.get(slug)!);
const errors = (c: Compound) => proseErrors(c, (slug) => records.has(slug)).join('\n');
const mono = (text: string) => parseProse(text).flatMap((s) => (s.kind === 'mono' ? [s.text] : []));

describe('note marks', () => {
  it('reads citations, gaps and record links', () => {
    expect(parseProse('Binds [2]. Open [VIP](vip). <!-- gap: no half-life -->')).toEqual([
      { kind: 'text', text: 'Binds ' }, { kind: 'cite', n: 2 }, { kind: 'text', text: '. Open ' },
      { kind: 'link', text: 'VIP', target: 'vip' }, { kind: 'text', text: '. ' }, { kind: 'gap', text: 'no half-life' },
    ]);
  });
  it('sets numbers, positions and identifiers in monospace, not numbers inside names', () => {
    expect(mono('Aib8 and Lys26 at 0.38 nM, positions 98–128, NCT04143802, C187H291N45O59')).toEqual(
      ['Aib8', 'Lys26', '0.38', '98–128', 'NCT04143802', 'C187H291N45O59']);
    expect(mono('GLP-1(7-37), BAM22, PACAP-27, DPP-4, MRGPRX1 and 1,20-eicosanedioic acid')).toEqual([]);
    expect(mono('a 37-residue chain')).toEqual(['37']);
  });
  it('counts only the words a reader sees as prose', () => {
    expect(wordCount('Alanine is replaced [2][3]. <!-- gap: no stated consequence -->')).toBe(3);
    expect(wordCount('Open [dynorphin A(1-13)](dynorphin-a-1-13) instead.')).toBe(4);
  });
});

describe('note checks', () => {
  it('passes every published record', () => {
    for (const [slug, c] of records) expect(errors(c), slug).toBe('');
  });
  it('rejects a marker past the end of the list and a stale list length', () => {
    const c = get('semaglutide');
    c.prose.why = c.prose.why.replace('[1]', '[5]');
    expect(errors(c)).toContain('marker [5] does not resolve');
    const d = get('semaglutide');
    d.prose.references = 3;
    expect(errors(d)).toContain('prose.references');
  });
  it('rejects an uncited sentence and names it', () => {
    const c = get('semaglutide');
    c.prose.receptor += ' It works well.';
    expect(errors(c)).toContain('uncited sentence "It works well."');
  });
  it('enforces the ceiling even where a gap is recorded, and waives only the minimum', () => {
    const c = get('semaglutide');
    c.prose.receptor = '<!-- gap: no receptor or half-life in the cited sources -->';
    expect(errors(c)).toBe('');
    c.prose.receptor = `${'word '.repeat(81)}[1]. <!-- gap: x -->`;
    expect(errors(c)).toContain('over the 80-word limit');
    c.prose.receptor = 'Too short [1].';
    expect(errors(c)).toContain('under the 40-word minimum');
  });
  it('swaps the receptor note for a pointer on sequence-only records', () => {
    const c = get('bam22');
    c.prose.receptor = c.prose.readInstead;
    delete c.prose.readInstead;
    expect(errors(c)).toMatch(/readInstead: required[\s\S]*receptor: replaced/);
  });
  it('requires the disambiguation to quote a known gap', () => {
    const c = get('exenatide');
    c.todos = [];
    expect(errors(c)).toContain('word for word');
  });
  it('lists the positions to cover in order', () => {
    expect(modifiedPositions(get('semaglutide'))).toEqual([8, 26, 34]);
    expect(modifiedPositions(get('retatrutide'))).toEqual([2, 13, 17, 20, 39]);
    expect(modifiedPositions(get('glucagon'))).toEqual([null]);
  });
});

describe('structure caveats', () => {
  const differences = (slug: string) => {
    const c = get(slug);
    return modelDifferences(c, readFileSync(`public${structureFile(c.structure)}`, 'utf8'));
  };
  it('finds missing residues, amides and side chains in the model file', () => {
    expect(differences('semaglutide')).toEqual(['3 of 31 residues have no coordinates', 'no group bonded at position 26']);
    expect(differences('exenatide')).toEqual(['no C-terminal amide in the model']);
    expect(differences('substance-p')).toEqual([]);
    // An acetyl cap is checked like a fatty acid: present in the entry's sequence, absent from the map.
    expect(differences('alpha-msh')).toEqual(['no C-terminal amide in the model', 'no group bonded at position 1']);
    expect(differences('bremelanotide')).toEqual(['no group bonded at position 4']);
  });
  it('has a caveat exactly where the model differs', () => {
    for (const [slug, c] of records) {
      if (c.structure.source === 'none') continue;
      expect(!!c.prose.structureCaveat, slug).toBe(differences(slug).length > 0);
    }
  });
});
