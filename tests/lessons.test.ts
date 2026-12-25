import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { describe, expect, it } from 'vitest';
import { classify, fullName } from '../src/lib/residues';
import { lessonSchema, resolveLessons } from '../src/lib/lessons';
import { scan } from '../scripts/scope-scan';
import { averageMass, MOD_DELTAS, formulaMass, netChargeAtPH, tokenize } from '../src/lib/chem';
import { derive } from '../src/lib/compound';
import { compoundSchema } from '../src/lib/schema';
import { residueClass } from '../src/lib/ui/residue-class';
import { scanFile, scopeOf } from '../scripts/check-prose';

describe('residue notation', () => {
  it.each([
    ['AVILMFWY', 'hydrophobic'], ['STNQ', 'polar'], ['DE', 'acidic'],
    ['KRH', 'basic'], ['GPC', 'structural'], ['BZJXUO', 'nonstandard'],
  ])('classifies %s and gives every letter a name', (codes, group) => {
    for (const code of codes) {
      expect(classify(code)).toBe(group);
      expect(fullName(code).length).toBeGreaterThan(1);
    }
  });

  it('handles modified and ambiguous residues', () => {
    expect(residueClass('')).toBe('nonstandard'); // A gap in an alignment
    expect(residueClass('[Aib]')).toBe('nonstandard');
    expect(residueClass('C')).toBe('special');
    expect(classify('Aib')).toBe('nonstandard');
    expect(classify('D-Ala')).toBe('nonstandard');
    expect(fullName('D-Ala')).toBe('D-alanine');
    expect(fullName('U')).toBe('Selenocysteine');
    expect(fullName('O')).toBe('Pyrrolysine');
    expect(fullName('B')).toMatch(/asparagine/i);
    expect(fullName('Z')).toMatch(/glutamine/i);
    expect(fullName('J')).toMatch(/isoleucine/i);
    expect(fullName('X')).toMatch(/unknown/i);
    for (const code of ['?', '', 'AA', 'constructor']) {
      expect(() => classify(code)).toThrow();
      expect(() => fullName(code)).toThrow();
    }
  });
});

const id = '01-reading-a-sequence';
const file = `src/content/lessons/${id}.md`;
const source = readFileSync(file, 'utf8');
const data = parse(source.split(/^---$/m)[1]);
const plates = [{ id: 'met-enkephalin', data: { plate: 43 } }];

describe('lesson publication', () => {
  it('requires the complete source list, lesson number and next plate', () => {
    expect(lessonSchema.safeParse(data).success).toBe(true);
    for (const change of [{ sources: [] }, { sources: data.sources.slice(1) }, { lesson: '1' }, { next: '' }, { next: undefined }]) {
      expect(lessonSchema.safeParse({ ...data, ...change }).success).toBe(false);
    }
  });

  it('rejects missing plates and unpublished prerequisites', () => {
    expect(resolveLessons([{ id, data }], plates)[0].next.id).toBe('met-enkephalin');
    expect(() => resolveLessons([{ id, data }], [])).toThrow(/unresolved next/);
    expect(() => resolveLessons([
      { id, data: { ...data, prereq: '02' } },
      { id: '02', data: { reserved: true, lesson: '02', order: 2 } },
    ], plates)).toThrow(/invalid prereq/);
  });

  it('uses reference scope for the lesson, templates and components', () => {
    const config = JSON.parse(readFileSync('ruo.rules.json', 'utf8'));
    for (const path of [file, 'src/pages/learn/[lesson].astro', 'src/components/lesson/ReadNext.astro']) {
      expect(scopeOf(path, config.scopes)).toBe('reference');
    }
    expect(scanFile(file, source, config)).toEqual([]);
    for (const term of ['price', 'stock', '$29', 'dose']) {
      expect(scan(file, term)).not.toHaveLength(0);
      expect(scan('dist/learn/01.html', term)).not.toHaveLength(0);
    }
  });
});

describe('lesson 02 figures', () => {
  const lesson = readFileSync('src/content/lessons/02-reading-a-modification.md', 'utf8');
  const record = (slug: string) => compoundSchema.parse(parse(readFileSync(`src/content/compounds/${slug}.yaml`, 'utf8')));
  const [glp1, sema] = [record('glp-1'), record('semaglutide')];

  it('states the mass steps the records give', () => {
    const letters = tokenize(glp1.sequence);
    const steps = [averageMass(letters)];
    for (const position of [8, 34]) {
      letters[position - glp1.numbering.start] = tokenize(sema.sequence)[position - sema.numbering.start];
      steps.push(averageMass(letters));
    }
    steps.push(derive(sema).average);
    expect(letters).toEqual(tokenize(sema.sequence));
    steps.forEach((total, i) => {
      expect(lesson).toContain(`| ${total.toFixed(2)} |`);
      if (i) expect(lesson).toContain(`| +${(total - steps[i - 1]).toFixed(2)} |`);
    });
    expect(sema.citedMasses.find(m => m.kind === 'average')?.value).toBe(4113.58);
    expect(formulaMass(MOD_DELTAS.amidation, 'avg')).toBeCloseTo(-1, 1);
  });

  it('links every listed source in the text', () => {
    const [, front, body] = lesson.split(/^---$/m);
    const { sources } = lessonSchema.parse(parse(front)) as { sources: { citation: string; doi?: string; dailymed?: string }[] };
    // The DPP-4 paper is linked through PubMed, where its abstract is free to read.
    const linked: Record<string, string> = { '10.1111/j.1432-1033.1993.tb17986.x': 'pubmed.ncbi.nlm.nih.gov/8100523' };
    for (const { citation, doi, dailymed } of sources) {
      const id = doi ?? dailymed!;
      expect(body.includes(linked[id] ?? id), citation).toBe(true);
    }
  });

  it('states the net charges and sequences the records give', () => {
    for (const c of [glp1, sema]) {
      const { tokens, charge } = derive(c);
      expect(lesson).toContain(netChargeAtPH(tokens, 7.4, charge).toFixed(2).replace('-', '−'));
      expect(lesson).toContain(`\`${c.sequence}\``);
    }
  });
});
