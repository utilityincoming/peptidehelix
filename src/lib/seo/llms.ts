import type { CompoundEntry, FamilyEntry } from '../compounds';
import { familyMembers } from '../family-order';
import { classes } from '../classes';
import { LABEL, states } from '../structure';
import { derive, structureLabel } from '../compound';
import { plateLabel } from '../plate';
import { comparisonPath, comparisons } from '../compare';
import { DATA_LICENSE, DISCLAIMER, SITE_DESCRIPTION, SITE_NAME, abs } from './site';

/**
 * /llms.txt and /llms-full.txt (https://llmstxt.org): Markdown overviews built only from the same
 * records the pages render. No text here that is not on the site.
 */

const oneLine = (s: string) => s.replace(/\s+/g, ' ').trim();
const link = (name: string, path: string) => `[${name}](${abs(path)})`;

function compoundLine(c: CompoundEntry): string {
  const d = derive(c.data);
  const plate = c.data.plate !== undefined ? `${plateLabel(c.data.plate, 'prose')}. ` : '';
  return `- ${link(c.data.name, `/compounds/${c.id}`)}: ${plate}${c.data.class}; ${d.tokens.length} residues, ${d.formulaString}, ${d.average.toFixed(2)} Da average. ${structureLabel(c.data.structure)}.`;
}

function groups(all: CompoundEntry[], families: FamilyEntry[]) {
  return [
    ...families.map((f) => ({ title: `${f.data.title} family`, path: `/analogs/${f.id}`, description: oneLine(f.data.description), members: familyMembers(all, f.id) })),
    { title: 'Other compounds', path: null as string | null, description: 'Compounds that are not part of an analog family.', members: all.filter((c) => !c.data.family) },
  ].filter((g) => g.members.length > 0);
}

const HEADER = (all: CompoundEntry[]) => [
  `# ${SITE_NAME}`,
  '',
  `> ${SITE_DESCRIPTION}`,
  '',
  `${SITE_NAME} covers chemistry and structure: sequences, modifications, formulas, masses, experimental or predicted 3D structures and residue-level properties, plus receptor targets and reported half-lives where a primary source gives them. Every sequence, structure, formula, cited mass and pharmacology value links to its primary source (UniProt, PubChem, PDB, FDA labels, DOI/PMID). Structure labels: ${states.map(state => LABEL[state]).join(' · ')}. ${DISCLAIMER}`,
  '',
  `The reference currently has ${all.length} compounds. Data and text are licensed under ${DATA_LICENSE.name} (${DATA_LICENSE.url}); credit ${SITE_NAME}.`,
];

export function llmsTxt(all: CompoundEntry[], families: FamilyEntry[]): string {
  const out = [...HEADER(all), ''];
  for (const g of groups(all, families)) {
    out.push(`## ${g.title}`, '', g.description, '');
    if (g.path) out.push(`- ${link(`${g.title}: lineage and aligned sequences`, g.path)}`);
    out.push(...g.members.map(compoundLine), '');
  }
  const cmps = comparisons(all);
  if (cmps.length) {
    out.push('## Comparisons', '', 'Pairs the records already relate (derived from, or compared with, with a citation), aligned residue by residue.', '');
    out.push(...cmps.map((x) => `- ${link(`${x.b.data.name} vs ${x.a.data.name}`, comparisonPath(x.slug))}: ${x.kind === 'derived' ? `${x.b.data.name} is derived from ${x.a.data.name}.` : oneLine(x.reason ?? '')}`), '');
  }
  out.push(
    '## Reference pages', '',
    `- ${link('Compare peptides', '/compare')}: two to four peptides side by side.`,
    ...classes.map((group) => `- ${link(group.title, '/classes/' + group.id)}: ${group.description}`),
    `- ${link('Compound atlas', '/atlas')}: every compound, filterable by family, length, receptor target, PDB availability and chemistry.`,
    `- ${link('Structures and wheels', '/atlas#structures')}: links to individual PDB models and helical wheel projections.`,
    `- ${link('Methodology', '/methodology')}: the rules that fail the build, structure labels, computation methods and known data gaps.`,
    `- ${link('Changelog', '/changelog')}: latest verification run, citation coverage and record history.`,
    `- ${link('About', '/about')}: scope, data licence and embedding.`,
    `- ${link('Mass check', '/mass-check')}: compare a reported mass with the expected average and monoisotopic mass of a sequence.`,
    '',
    '## Optional', '',
    `- ${link('Full text of every compound record', '/llms-full.txt')}: sequences, modifications, structures and citations in one Markdown file.`,
    `- ${link('Sitemap', '/sitemap.xml')}`,
    '',
  );
  return out.join('\n');
}

function compoundSection(c: CompoundEntry, all: CompoundEntry[]): string[] {
  const x = c.data;
  const d = derive(x);
  const s = x.structure;
  const parent = x.derivedFrom ? all.find((p) => p.id === x.derivedFrom!.slug) : undefined;
  const lines = [
    `### ${x.name}`,
    '',
    `URL: ${abs(`/compounds/${c.id}`)}`,
    '',
    oneLine(x.summary),
    '',
    `- Class: ${x.class}`,
    ...(x.plate !== undefined ? [`- Plate: ${plateLabel(x.plate, 'prose')}`] : []),
    ...(x.aliases.length ? [`- Also known as: ${x.aliases.join(', ')}`] : []),
    `- Sequence (${d.tokens.length} residues, numbered from ${x.numbering.start}): ${x.sequence}`,
    `- Sequence source: ${x.sequenceCitation.url}`,
    `- Molecular formula (computed): ${d.formulaString}`,
    `- Average mass (computed): ${d.average.toFixed(2)} Da; monoisotopic: ${d.monoisotopic.toFixed(4)} Da`,
    ...(x.formula ? [`- Cited formula: ${x.formula.value} (${x.formula.citation.url})`] : []),
    `- Structure: ${structureLabel(s)}${s.source === 'pdb' && s.chain ? `, chain ${s.chain}` : ''}${'method' in s && s.method ? `; ${s.method}` : ''}`,
    ...('note' in s && s.note ? [`- Structure note: ${oneLine(s.note)}`] : []),
    ...(parent ? [`- Derived from: ${parent.data.name} (${abs(`/compounds/${parent.id}`)})`] : []),
  ];
  if (x.modifications.length) {
    lines.push('- Modifications:');
    for (const m of x.modifications) lines.push(`  - ${m.position ?? '—'} ${m.type}: ${oneLine(m.description)} (${m.citation.url})`);
  }
  lines.push('- References:', ...[...new Set(x.references.map((r) => r.url))].map((u) => `  - ${u}`), '');
  return lines;
}

export function llmsFullTxt(all: CompoundEntry[], families: FamilyEntry[]): string {
  const out = [...HEADER(all), ''];
  for (const g of groups(all, families)) {
    out.push(`## ${g.title}`, '', g.description, ...(g.path ? ['', `Family page: ${abs(g.path)}`] : []), '');
    for (const c of g.members) out.push(...compoundSection(c, all));
  }
  return out.join('\n');
}
