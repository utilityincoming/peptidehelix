import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { describe, expect, it } from 'vitest';
import { classify, fullName } from '../src/lib/residues';
import { lessonSchema, resolveLessons } from '../src/lib/lessons';
import { scan } from '../scripts/scope-scan';
import { averageMass, massCheck, MOD_DELTAS, formulaMass, isoelectricPoint, mzFromNeutralMass, netChargeAtPH, pIText, residueMass, tokenize, type ChargeOptions } from '../src/lib/chem';
import { C_TERM_DEFAULT, N_TERM_DEFAULT, NEGATIVE_SIDE, POSITIVE_SIDE } from '../src/lib/chem/pka';
import { derive } from '../src/lib/compound';
import { alignFamily } from '../src/lib/align';
import { numberReferences } from '../src/lib/references';
import { readMassCheckState } from '../src/lib/urlstate';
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

describe('lesson 05 figures', () => {
  const lesson = readFileSync('src/content/lessons/05-reading-a-charge.md', 'utf8');
  const record = (slug: string) => compoundSchema.parse(parse(readFileSync(`src/content/compounds/${slug}.yaml`, 'utf8')));
  const records = readdirSync('src/content/compounds').filter(f => f.endsWith('.yaml')).map(f => record(f.replace('.yaml', '')));
  const minus = (q: number) => q.toFixed(2).replace('-', '−');
  const at74 = (slug: string, ends: ChargeOptions = {}) => {
    const { tokens, charge } = derive(record(slug));
    return netChargeAtPH(tokens, 7.4, { ...charge, ...ends });
  };
  const pI = (slug: string, ends: ChargeOptions = {}) => {
    const { tokens, charge } = derive(record(slug));
    return pIText(isoelectricPoint(tokens, { ...charge, ...ends }));
  };

  it('lists the pKa values the site uses', () => {
    const row = (pKa: number, sign: string) => `| ${pKa.toFixed(2).replace(/0$/, '')} | ${sign} |`;
    for (const [code, pKa] of Object.entries(POSITIVE_SIDE)) expect(lesson).toContain(`${RESIDUES[code].three}, \`${code}\` ${row(pKa, 'Positive')}`);
    for (const [code, pKa] of Object.entries(NEGATIVE_SIDE)) expect(lesson).toContain(`${RESIDUES[code].three}, \`${code}\` ${row(pKa, 'Negative')}`);
    expect(lesson).toContain(`| N-terminus ${row(N_TERM_DEFAULT, 'Positive')}`);
    expect(lesson).toContain(`| C-terminus ${row(C_TERM_DEFAULT, 'Negative')}`);
  });

  it('states the pI and charge of each peptide compared', () => {
    for (const slug of ['bremelanotide', 'alpha-msh', 'oxyntomodulin', 'pacap-27']) {
      expect(lesson).toContain(`(/compounds/${slug}) | ${pI(slug)} | ${minus(at74(slug))} |`);
    }
    const { tokens, charge } = derive(record('bremelanotide'));
    for (const pH of [7, 7.4, 8, 9]) expect(Math.abs(netChargeAtPH(tokens, pH, charge))).toBeLessThan(0.1);
    expect(lesson).toContain(`is ${minus(at74('exenatide'))}. With a free acid there instead it would be ${minus(at74('exenatide', { cTermAmidated: false }))}`);
    expect(lesson).toContain(`is given ${minus(at74('semaglutide'))}`);
  });

  it('counts the records whose curve never crosses zero', () => {
    const never = records.filter(c => { const { tokens, charge } = derive(c); return netChargeAtPH(tokens, 14, charge) > 0; });
    const printed = records.filter(c => { const { tokens, charge } = derive(c); return isoelectricPoint(tokens, charge) === null; });
    expect(printed).toEqual(never);
    for (const c of never) {
      expect(derive(c).amidated, c.name).toBe(true);
    }
    expect(never.map(c => c.name)).toContain(record('neuromedin-b').name);
    expect(never).toHaveLength(6);
    expect(lesson).toContain('So do five other records here');
    const nmb = record('neuromedin-b').sequence;
    expect(lesson).toContain(`\`${nmb}\``);
    expect(nmb).not.toMatch(/[DECY]/);
  });

  it('recomputes neuromedin-B with the model-peptide pKa values', () => {
    const plus = (pKa: number) => 1 / (1 + 10 ** (7.4 - pKa));
    expect(record('neuromedin-b').sequence.match(/[KRH]/g)).toEqual(['H']);
    expect(lesson).toContain(`goes from ${at74('neuromedin-b').toFixed(2)} to ${(plus(8.00) + plus(6.54)).toFixed(2)}`);
  });

  it('adds up alpha-MSH', () => {
    const msh = record('alpha-msh');
    const { tokens, charge } = derive(msh);
    expect(charge).toMatchObject({ cTermAmidated: true, nTermBlocked: true, blockedSideChains: [] });
    const charged = tokens.flatMap((code, i) => code in POSITIVE_SIDE || code in NEGATIVE_SIDE ? [{ code, i }] : []);
    for (const { code, i } of charged) {
      const q = netChargeAtPH([code], 7.4, { cTermAmidated: true, nTermBlocked: true });
      const shown = Math.abs(q) < 0.005 ? '0.00' : `${q > 0 ? '+' : '−'}${Math.abs(q).toFixed(2)}`;
      expect(lesson).toContain(`| ${RESIDUES[code].three}${i + 1} | ${shown} |`);
    }
    expect(charged).toHaveLength(5);
    expect(lesson).toContain(`| Sum | ${at74('alpha-msh').toFixed(2)} |`);
    const free = { cTermAmidated: false, nTermBlocked: false };
    expect(lesson).toContain(`give ${at74('alpha-msh', free).toFixed(2)}, and the pI falls from ${pI('alpha-msh')} to ${pI('alpha-msh', free)}`);
  });

  it('links every listed source in the text', () => {
    const [, front, body] = lesson.split(/^---$/m);
    for (const { citation, doi } of (parse(front) as { sources: { citation: string; doi: string }[] }).sources) {
      expect(body.includes(`https://doi.org/${doi}`), citation).toBe(true);
    }
  });
});

describe('lesson 06 figures', () => {
  const lesson = readFileSync('src/content/lessons/06-checking-a-mass.md', 'utf8');
  const record = (slug: string) => compoundSchema.parse(parse(readFileSync(`src/content/compounds/${slug}.yaml`, 'utf8')));
  const mass = (slug: string) => derive(record(slug));
  const two = (n: number) => n.toFixed(2);
  const signed = (n: number) => `${n > 0 ? '+' : '−'}${two(Math.abs(n))}`;
  const exenatide = mass('exenatide');

  it('compares the two masses of each peptide in the table', () => {
    for (const slug of ['leu-enkephalin', 'exenatide', 'tesamorelin']) {
      const { average, monoisotopic } = mass(slug);
      expect(lesson).toContain(`(/compounds/${slug}) | ${two(average)} | ${two(monoisotopic)} | ${two(average - monoisotopic)} |`);
    }
    expect(record('exenatide').citedMasses.map(m => two(m.value))).toContain('4184.03');
  });

  it('places exenatide at the m/z values it states, and recovers the mass', () => {
    const mz = (z: number) => mzFromNeutralMass(exenatide.average, z, 'H');
    expect(lesson).toContain(`${two(mz(1))} with one, ${two(mz(2))} with two, ${two(mz(3))} with three`);
    expect(two(3 * 1396.53 - 3 * 1.007)).toBe(two(exenatide.average));
    expect([two(mz(4)), two(mz(5))]).toEqual(['1047.65', '838.32']);
    expect(two(838.32 - 1.007)).toBe('837.31');
    expect(two(1047.65 - 838.32)).toBe('209.33');
    expect(two(837.31 / 209.33)).toBe('4.00');
  });

  it('gives each change the size the site computes', () => {
    const avg = (f: Parameters<typeof formulaMass>[0]) => formulaMass(f, 'avg');
    expect(lesson).toContain(`| A free acid where an amide was expected | ${signed(-avg(MOD_DELTAS.amidation))} |`);
    expect(lesson).toContain(`| One Asn or Gln whose amide has become an acid (deamidation) | ${signed(avg({ N: -1, H: -1, O: 1 }))} |`);
    expect(lesson).toContain(`| One oxygen gained (oxidation) | ${signed(avg({ O: 1 }))} |`);
    expect(lesson).toContain(`| Sodium in place of a hydrogen | ${signed(avg({ Na: 1, H: -1 }))} |`);
    expect(lesson).toContain(`| One water lost | ${signed(avg({ H: -2, O: -1 }))} |`);
    expect(lesson).toContain(`| One glycine missing | ${signed(-residueMass('G', 'avg'))} |`);
    expect(residueMass('L', 'avg')).toBe(residueMass('I', 'avg'));
    expect(2 * residueMass('G', 'avg')).toBeCloseTo(residueMass('N', 'avg'), 9);
    expect(lesson).toContain(`| \`K\` for \`Q\` | ${two(residueMass('K', 'avg') - residueMass('Q', 'avg'))} |`);
  });

  it('links the mass check to exenatide, where two explanations tie', () => {
    const state = readMassCheckState(lesson.match(/\/mass-check(\?[^)]+)\)/)![1]);
    expect(state).toMatchObject({ seq: record('exenatide').sequence, mass: '4187.55', amidated: true });
    const check = (reported: number, tolerance: number) => massCheck({ tokens: exenatide.tokens, mods: [MOD_DELTAS.amidation], reported, kind: 'avg', tolerance, amidated: true });
    const [first, second, third] = check(4187.55, Number(state.tol)).explanations;
    expect([first.label, second.label].sort()).toEqual(['Deamidation (N/Q → D/E)', 'Missing C-terminal amidation (free acid)']);
    expect(first.residual).toBeCloseTo(second.residual, 6);
    expect([first.withinTolerance, second.withinTolerance, third.withinTolerance]).toEqual([true, true, false]);
    expect(lesson).toContain(`about ${Math.round(Number(state.tol) / exenatide.average * 1e6)} parts per million`);
  });

  it('finds liraglutide and teduglutide within one dalton', () => {
    const [a, b] = [mass('liraglutide'), mass('teduglutide')];
    expect(a.formulaString).not.toBe(b.formulaString);
    expect(lesson).toContain(`are ${two(a.average)} and ${two(b.average)}. They are ${two(b.average - a.average)} apart`);
  });

  it('works the melanotan II example through to bremelanotide', () => {
    const [mt2, bremelanotide] = [mass('melanotan-ii'), mass('bremelanotide')];
    expect(lesson).toContain(`average mass ${two(mt2.average)}.`);
    expect(lesson).toContain(`its average mass is ${two(bremelanotide.average)}`);
    expect([1, 2].map(z => two(mzFromNeutralMass(bremelanotide.average, z, 'H')))).toEqual(['1026.17', '513.59']);
    expect(two(513.59 - 1.007)).toBe('512.58');
    expect(two(1026.17 - 513.59)).toBe('512.58');
    expect(two(1026.17 - 1.007)).toBe('1025.16');
    expect(two(1025.16 - 1024.18)).toBe('0.98');
    expect(mt2.tokens).toEqual(bremelanotide.tokens);
    expect(mt2.tokens.join('')).not.toMatch(/[NQ](?!le)/);
    expect([mt2.amidated, bremelanotide.amidated]).toEqual([true, false]);
    for (const slug of ['melanotan-ii', 'bremelanotide']) {
      expect(record(slug).modifications.some(m => m.residueLabel?.startsWith('D-'))).toBe(true);
    }
  });

  it('links every listed source in the text', () => {
    const [, front, body] = lesson.split(/^---$/m);
    for (const { citation, doi } of (parse(front) as { sources: { citation: string; doi: string }[] }).sources) {
      expect(body.includes(`https://doi.org/${doi}`), citation).toBe(true);
    }
  });
});

describe('lesson 07 figures', () => {
  const lesson = readFileSync('src/content/lessons/07-comparing-two-peptides.md', 'utf8');
  const record = (slug: string) => compoundSchema.parse(parse(readFileSync(`src/content/compounds/${slug}.yaml`, 'utf8')));
  const align = (a: string, b: string, sharesNumbering = false) => {
    const reference = { slug: a, data: record(a), sharesNumbering: true };
    const { rows: [top, bottom] } = alignFamily(reference, [reference, { slug: b, data: record(b), sharesNumbering }]);
    return { top, bottom, same: bottom.cells.filter(c => c.kind === 'same').length, percent: `${Math.round(bottom.identity * 100)}%` };
  };
  const length = (slug: string) => derive(record(slug)).tokens.length;

  it('gives each pair the identity the compare tool prints', () => {
    const names: Record<string, string> = { 'glp-1': 'GLP-1', glucagon: 'Glucagon', 'pacap-27': 'PACAP-27', 'pacap-38': 'PACAP-38' };
    for (const [reference, other] of [['glp-1', 'glucagon'], ['glucagon', 'glp-1'], ['pacap-27', 'pacap-38'], ['pacap-38', 'pacap-27']]) {
      const { same, percent } = align(reference, other);
      expect(lesson).toContain(`| ${names[reference]} | ${names[other]} | ${same} of ${length(reference)}, ${percent} |`);
    }
    expect(align('met-enkephalin', 'leu-enkephalin').percent).toBe('80%');
    expect(align('glp-1', 'liraglutide', true).percent).toBe('97%');
  });

  it('sets position 8 of GLP-1 opposite position 2 of glucagon', () => {
    const { top, bottom } = align('glp-1', 'glucagon');
    const at = top.cells.findIndex(c => c.number === 8);
    expect(bottom.cells[at].number).toBe(2);
    expect(record('glucagon').comparedTo[0]).toMatchObject({ slug: 'glp-1', citation: { id: 'P01275' } });
  });

  it('finds the chance match of substance P and BPC-157', () => {
    const { same, percent } = align('substance-p', 'bpc-157');
    expect([same, length('substance-p'), percent]).toEqual([5, 11, '45%']);
    expect(percent).toBe(align('glp-1', 'glucagon').percent);
    for (const [a, b] of [['substance-p', 'bpc-157'], ['bpc-157', 'substance-p']]) {
      expect(record(a).derivedFrom?.slug).not.toBe(b);
      expect(record(a).comparedTo.map(c => c.slug)).not.toContain(b);
    }
  });

  it('names pairs whose letters hide a difference', () => {
    expect(align('melanotan-ii', 'bremelanotide', true).percent).toBe('100%');
    expect([derive(record('melanotan-ii')).amidated, derive(record('bremelanotide')).amidated]).toEqual([true, false]);
    expect(align('ghrh', 'cjc-1295', true).bottom.cells[1]).toMatchObject({ number: 2, residue: 'A', kind: 'same' });
    expect(record('cjc-1295').modifications.find(m => m.position === 2)?.residueLabel).toBe('D-Ala');
  });

  it('quotes half-lives as the records hold them', () => {
    expect(record('taspoglutide').halfLife!.summary).toMatch(/^9\.8 hours in an in vitro plasma assay/);
    expect(record('taspoglutide').halfLife!.citation.note).toContain('9.8 h vs. 50 min');
    expect(record('glp-1').halfLife!.summary).toMatch(/^1\.5–2 minutes/);
    expect(9.8 * 60 / 2).toBeCloseTo(294, 6);
    expect(Math.round(9.8 * 60 / 50)).toBe(12);
    expect(record('met-enkephalin').halfLife!.summary).toBe('12.8 minutes in human plasma, in vitro.');
    expect(record('exenatide').halfLife!.summary).toContain('2.4 hours in humans');
    expect(record('bremelanotide').halfLife).toBeTruthy();
    expect(record('melanotan-ii').halfLife).toBeFalsy();
  });

  it('works liraglutide against semaglutide', () => {
    const [lira, sema] = ['liraglutide', 'semaglutide'].map(s => ({ c: record(s), d: derive(record(s)) }));
    expect([lira, sema].map(x => [x.c.derivedFrom?.slug, x.c.numbering.start])).toEqual([['glp-1', 7], ['glp-1', 7]]);
    for (const { c } of [lira, sema]) expect(lesson).toContain(`\`${c.sequence}\``);
    const { same, percent, bottom } = align('liraglutide', 'semaglutide');
    expect([same, percent]).toEqual([30, '97%']);
    expect(bottom.cells.find(c => c.kind !== 'same')?.number).toBe(8);
    const gap = sema.d.average - lira.d.average;
    const aib = averageMass('[Aib]') - averageMass('A');
    expect(lesson).toContain(`are ${lira.d.average.toFixed(2)} and ${sema.d.average.toFixed(2)}, a difference of ${gap.toFixed(2)}`);
    expect(lesson).toContain(`adds only ${aib.toFixed(2)}`);
    expect(lesson).toContain(`the missing ${(gap - aib).toFixed(2)}`);
    for (const { d } of [lira, sema]) expect(netChargeAtPH(d.tokens, 7.4, d.charge).toFixed(2)).toBe('-2.40');
    expect(lesson).toContain('/compare?ids=liraglutide,semaglutide');
  });

  it('links every listed source in the text', () => {
    const [, front, body] = lesson.split(/^---$/m);
    for (const { citation, doi, dailymed } of (parse(front) as { sources: { citation: string; doi?: string; dailymed?: string }[] }).sources) {
      expect(body.includes(doi ? `https://doi.org/${doi}` : `setid=${dailymed}`), citation).toBe(true);
    }
  });
});

describe('lesson 08 figures', () => {
  const lesson = readFileSync('src/content/lessons/08-reading-a-citation.md', 'utf8');
  const record = (slug: string) => compoundSchema.parse(parse(readFileSync(`src/content/compounds/${slug}.yaml`, 'utf8')));
  const glp2 = record('glp-2');

  it('counts GLP-2 the same way in both numberings', () => {
    expect(glp2.sequenceCitation).toMatchObject({ source: 'uniprot', id: 'P01275' });
    expect(numberReferences(glp2).numberOf(glp2.sequenceCitation)).toBe(1);
    expect(glp2.sequenceCitation.note).toContain('residues 146-178');
    expect(glp2.formula!.citation.note).toContain('Proglucagon (126-158)');
    expect([178 - 146 + 1, 158 - 126 + 1, 146 - 126]).toEqual([glp2.sequence.length, 33, 20]);
    expect(lesson).toContain(`\`${glp2.sequence}\``);
  });

  it('shows that the cited formula and mass fit 33 residues, not 34', () => {
    expect(lesson).toContain(`the formula ${glp2.formula!.value} and a mass of ${glp2.citedMasses[0].value}.`);
    expect(derive(glp2).formulaString).toBe(glp2.formula!.value);
    expect(lesson).toContain(`come to ${averageMass(glp2.sequence).toFixed(2)}. Add the extra arginine and you get ${averageMass(`${glp2.sequence}R`).toFixed(2)}.`);
  });

  it('describes gaps the records still hold', () => {
    const gaps = (slug: string) => record(slug).todos.join(' ');
    expect(gaps('glp-2')).toContain('...KITDR');
    expect(gaps('glp-2')).toContain('8.0 h in plasma');
    expect(gaps('melanotan-ii')).toContain('gives no value in its abstract');
    expect(record('melanotan-ii').halfLife).toBeFalsy();
    expect(gaps('lixisenatide')).toMatch(/equal affinity.*4-fold more tightly.*direct comparison/);
  });

  it('is right that pharmacology references carry no note', () => {
    const { list } = numberReferences(glp2);
    expect(glp2.halfLife!.citation.note).toBeTruthy();
    expect(list.find(r => r.citation.id === glp2.halfLife!.citation.id)!.notes).toEqual([]);
  });

  it('links every listed source in the text', () => {
    const [, front, body] = lesson.split(/^---$/m);
    for (const { citation, doi } of (parse(front) as { sources: { citation: string; doi: string }[] }).sources) {
      expect(body.includes(`https://doi.org/${doi}`), citation).toBe(true);
    }
  });
});
