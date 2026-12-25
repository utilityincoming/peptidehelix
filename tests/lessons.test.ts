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
import { helicalWheelLayout, hydrophobicMoment } from '../src/lib/chem/wheel';
import { RESIDUES } from '../src/lib/chem/residues';
import { readdirSync } from 'node:fs';
import { projectCa } from '../src/lib/plate/trace';
import { structureProps } from '../src/lib/structure';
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

describe('lesson 03 figures', () => {
  const lesson = readFileSync('src/content/lessons/03-reading-a-helical-wheel.md', 'utf8');
  const record = (slug: string) => compoundSchema.parse(parse(readFileSync(`src/content/compounds/${slug}.yaml`, 'utf8')));
  const vip = record('vip');
  const wheel = (c: ReturnType<typeof record>) => helicalWheelLayout(tokenize(c.sequence), 1)
    .map((p, i) => ({ ...p, n: i + c.numbering.start }));

  it('puts residues 1 and 19 of VIP on the same spoke', () => {
    const pts = wheel(vip);
    expect(pts.length).toBe(28);
    const spoke = pts.filter(p => p.angleDeg === 0).map(p => `${RESIDUES[p.residue].three}${p.n}`);
    expect(spoke).toEqual(['His1', 'Val19']);
    expect(lesson).toContain('His1 and Val19 share the 0° spoke');
  });

  it('states the two halves of the VIP wheel as the record gives them', () => {
    const pts = wheel(vip);
    const half = (inside: boolean) => pts.filter(p => (((p.angleDeg - 230 + 360) % 360) < 180) === inside);
    for (const inside of [true, false]) {
      const side = half(inside);
      const mean = side.reduce((t, p) => t + p.hydropathy!, 0) / side.length;
      // Em dash for the minus sign, as the table prints it.
      expect(lesson).toContain(`| ${mean.toFixed(2).replace('-', '−')} |`);
      expect(lesson).toContain(side.map(p => `${RESIDUES[p.residue].three}${p.n}`).join(', '));
    }
  });

  it('states the moments and the count of records with a helix', () => {
    const helical = readdirSync('src/content/compounds').filter(f => f.endsWith('.yaml'))
      .map(f => record(f.replace('.yaml', ''))).filter(c => c.helix.relevant);
    expect(lesson).toContain(`the ${helical.length} records here with a recorded helix`);
    const moments = helical.map(c => hydrophobicMoment(tokenize(c.sequence)));
    expect(Math.min(...moments).toFixed(2)).toBe('0.08');
    expect(Math.max(...moments).toFixed(2)).toBe('0.62');
    const ranked = helical.map((c, i) => ({ name: c.name, mu: moments[i] })).sort((a, b) => b.mu - a.mu);
    expect(ranked.slice(0, 2).map(r => r.name)).toEqual([record('neuromedin-b').name, record('kisspeptin-10').name]);
    expect(lesson).toContain(`second-highest moment of those ${helical.length} records, 0.59`);
    expect(Math.floor(ranked[0].mu / hydrophobicMoment(tokenize(record('glp-1').sequence)))).toBe(7);
    expect(lesson).toContain('not seven times as amphipathic as GLP-1');
    for (const [slug, mu] of [['vip', '0.52'], ['neuromedin-b', '0.62'], ['kisspeptin-10', '0.59'], ['glp-1', '0.08'], ['gip', '0.08']] as const) {
      expect(hydrophobicMoment(tokenize(record(slug).sequence)).toFixed(2), slug).toBe(mu);
      expect(lesson).toContain(mu);
    }
  });

  it('states the caveats the records and the residue table carry', () => {
    expect(RESIDUES['Y'].hydropathy).toBe(-1.3);
    expect(RESIDUES['W'].hydropathy).toBe(-0.9);
    expect(residueClass('Y')).toBe('hydrophobic');
    expect(residueClass('W')).toBe('hydrophobic');
    expect(lesson).toContain('−1.3 and −0.9');
    const sema = record('semaglutide');
    const tokens = tokenize(sema.sequence);
    const page = readFileSync('src/pages/compounds/[slug].astro', 'utf8');
    const wheelMax = Number(page.match(/WHEEL_MAX = (\d+)/)?.[1]);
    expect(lesson).toContain(`no more than ${wheelMax} residues`);
    expect(sema.helix.relevant && tokens.length <= wheelMax).toBe(true); // Its page shows the wheel
    expect(tokens.filter(t => RESIDUES[t].hydropathy === null)).toEqual(['[Aib]']);
    expect(lesson).toContain(`\`${sema.sequence}\``);
    expect(lesson).toContain(`one residue in ${tokens.length} contributes nothing`);
    expect(lesson).toContain(`the ${tokens.length - 1} that remain`);
    expect(record('kisspeptin-10').helix.note).toContain('3-10 helix');
    expect(vip.helix.note).toContain('2–26');
    const cases = lesson.split('## When the wheel means nothing')[1].match(/^\*\*[^*]+\.\*\*/gm);
    expect(cases).toHaveLength(4);
    expect(lesson).toContain('Name four cases');
    expect(lesson).toContain('Here are four cases');
  });
});

describe('lesson 04 figures', () => {
  const lesson = readFileSync('src/content/lessons/04-reading-a-structure.md', 'utf8');
  const record = (slug: string) => compoundSchema.parse(parse(readFileSync(`src/content/compounds/${slug}.yaml`, 'utf8')));
  const records = readdirSync('src/content/compounds').filter(f => f.endsWith('.yaml')).map(f => record(f.replace('.yaml', '')));
  /** Residue numbers with an alpha carbon in the chain this site serves, in the record's numbering. */
  const located = (c: ReturnType<typeof record>) => {
    if (c.structure.source !== 'pdb') throw new Error(`${c.name} has no PDB chain`);
    const { id, chain, numberOffset = 0 } = c.structure;
    return projectCa(readFileSync(`public/structures/${id.toLowerCase()}-${chain}.pdb`, 'utf8')).map(p => p.resi - numberOffset);
  };
  const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
  const experimental = records.filter(c => c.structure.source === 'pdb');

  it('counts the records under each label and method', () => {
    const count = (state: string) => records.filter(c => structureProps(c.structure).state === state).length;
    for (const [name, state] of [['Experimental', 'experimental'], ['Predicted', 'predicted'], ['Sequence only', 'sequence'], ['No structure available', 'none']]) {
      expect(lesson).toContain(`| ${name} | ${count(state)} |`);
    }
    const methods = experimental.map(c => c.structure.source === 'pdb' ? c.structure.method : '');
    const tallies = [['Cryo-electron microscopy', /^(Cryo-EM|Electron microscopy)/], ['Solution NMR', /^Solution NMR/], ['X-ray diffraction', /^X-ray/]] as const;
    const numbers = tallies.map(([, pattern]) => methods.filter(m => pattern.test(m)).length);
    tallies.forEach(([name], i) => expect(lesson).toContain(`| ${name} | ${numbers[i]} |`));
    expect(numbers.reduce((a, b) => a + b)).toBe(experimental.length);
    expect(lesson).toContain(`The ${experimental.length} experimental structures here`);
  });

  it('counts the models shorter than their sequence', () => {
    const short = experimental.filter(c => located(c).length < tokenize(c.sequence).length);
    expect(lesson).toContain(`In ${short.length} of the ${experimental.length} experimental records`);
  });

  it('states the coverage of oxyntomodulin and glucagon', () => {
    const [oxm, gcg] = [record('oxyntomodulin'), record('glucagon')];
    expect(located(oxm)).toEqual(range(1, 27));
    expect(located(gcg)).toEqual(range(1, 29));
    for (const [name, c] of [['Oxyntomodulin', oxm], ['Glucagon', gcg]] as const) {
      if (c.structure.source !== 'pdb') throw new Error('Expected a PDB chain');
      const resolution = c.structure.method.match(/([\d.]+) Å/)![1];
      expect(lesson).toContain(`| ${name} | ${c.structure.id} | ${resolution} Å | ${located(c).length} of ${c.sequence.length} |`);
      expect(lesson).toContain(`\`${c.sequence}\``);
      expect(c.structure.method).toContain('glucagon receptor');
    }
    expect(lesson).toContain(`\`${oxm.sequence.slice(0, 27)}\``);
    expect(oxm.sequence.startsWith(gcg.sequence)).toBe(true);
    expect(lesson).toContain(`\`${oxm.sequence.slice(gcg.sequence.length)}\``);
  });

  it('states what the other models cover', () => {
    expect(located(record('liraglutide'))).toEqual(range(7, 37));
    const tirzepatide = record('tirzepatide');
    expect(located(tirzepatide)).toEqual(range(1, 29));
    expect(tokenize(tirzepatide.sequence)).toHaveLength(39);
    expect(tirzepatide.modifications.some(m => m.position === 20)).toBe(true);
    const [sermorelin, ghrh] = [record('sermorelin'), record('ghrh')];
    expect(located(sermorelin)).toEqual(range(1, 28));
    expect(sermorelin.sequence).toHaveLength(29);
    expect(sermorelin.sequence.slice(0, 28)).toBe(ghrh.sequence.slice(0, 28));
    expect(sermorelin.structure).toMatchObject({ id: ghrh.structure.source === 'pdb' && ghrh.structure.id });
    expect(record('exenatide').structure).toMatchObject({ method: 'Solution NMR in 30% trifluoroethanol' });
  });

  it('links every listed source in the text', () => {
    const [, front, body] = lesson.split(/^---$/m);
    for (const { citation, doi } of (parse(front) as { sources: { citation: string; doi: string }[] }).sources) {
      expect(body.includes(`https://doi.org/${doi}`), citation).toBe(true);
    }
  });
});
