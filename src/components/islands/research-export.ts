import type { Alignment } from '../../lib/align';
import { NW_LABEL } from '../../lib/align';
import { SITE_URL, DISCLAIMER } from '../../lib/seo/site';
import type { Plate } from '../../lib/ui/comparison-figure';
import { alignmentCsv, bibliographyText, propertiesCsv, researchData, type Research } from '../../lib/ui/research-data';
import { figureFile } from '../../lib/ui/research-figure';
import { track } from './events';

function printReport(data: Research) {
  const report = document.createElement('article');
  report.id = 'comparison-report';
  function add(tag: string, value: string) {
    const node = document.createElement(tag);
    node.textContent = value;
    report.append(node);
    return node;
  }
  function link(label: string, url: string) {
    const a = document.createElement('a');
    a.href = url;
    a.textContent = label;
    return a;
  }
  add('h1', 'PeptideHelix · Comparison report');
  add('p', '').append(link(data.url, data.url));
  add('h2', '1. ' + data.focus);
  for (const { plate, focus, facts, cells, method, context } of data.rows) {
    add('h3', plate.data.name + ' · ' + plate.slug + ' · updated ' + plate.updated);
    add('p', 'Sequence ' + facts.sequence.label + ' ' + data.cite(facts.sequence) + ' · ' +
      (method === 'numbering' ? 'Record numbering' : 'Pairwise alignment'));
    const sequence = add('p', '');
    sequence.className = 'report-sequence';
    for (const c of cells) {
      const token = document.createElement(c.selected ? 'strong' : 'span');
      token.textContent = c.code + (c.notes.length ? '◆' : '');
      sequence.append(token, ' ');
    }
    const pdb = plate.pdb;
    const resolved = pdb?.positions.length;
    add('p', plate.facts.structure + (pdb ? ' · chain ' + (pdb.chain ?? 'unspecified') + ' · ' + resolved + '/' +
      plate.values[0] + ' residues with Cα coordinates' : '') + ' ' + data.cite(facts.structure));
    if (pdb) add('p', pdb.method + ' · PDB numbering offset ' + pdb.offset + ' · ').append(link(pdb.url, pdb.url));
    if (context) {
      add('p', context.dates + ' ' + data.cite(context.record) + ' ' + data.cite(context.article));
      add('p', 'Reference Cα coverage · ' + context.ranges);
    }
    if (plate.structureNote) add('p', plate.structureNote);
    if (focus) add('p', (focus.number === null ? '' : focus.code + focus.number + ' · ') + focus.coverage +
      (focus.pdbNumber === null ? '' : ' · PDB residue ' + focus.pdbNumber));
    for (const [i, m] of plate.data.modifications.entries()) {
      const label = m.position === null ? 'Whole molecule' : (m.type === 'deletion' ? 'Parent ' : 'Position ') + m.position;
      add('p', label + ' · ' + m.description + ' ' + data.cite(plate.modSources?.[i]));
    }
  }
  add('h2', '2. Properties and differences');
  const table = document.createElement('table');
  const header = table.createTHead().insertRow();
  for (const label of ['Property', ...data.rows.map(r => r.plate.data.name)]) {
    const th = document.createElement('th');
    th.scope = 'col';
    th.textContent = label;
    header.append(th);
  }
  const body = table.createTBody();
  for (const property of data.properties) {
    const row = body.insertRow();
    const th = document.createElement('th');
    th.scope = 'row';
    th.textContent = property.label;
    row.append(th);
    for (const cell of property.cells) {
      row.insertCell().textContent = cell.text + (cell.delta ? ' (Δ ' + cell.delta + ')' : '') + ' ' + data.cite(cell.source);
    }
  }
  report.append(table);
  add('h2', '3. Methods and limitations');
  add('p', 'The first peptide is the reference. Rows use shared numbering where applicable, otherwise ' + NW_LABEL +
    '. A dash marks a gap, ◆ an annotation and a box the selected column. An alignment does not establish ancestry.');
  add('p', 'Mass, formula, charge, pI and GRAVY are computed from the recorded inputs. Differences use displayed values. A Cα coordinate does not establish that a modification is resolved.');
  add('p', '').append(link(SITE_URL + '/methodology', SITE_URL + '/methodology'));
  add('h2', '4. References');
  data.bibliography.forEach((ref, i) => add('p', '[' + (i + 1) + '] ' + ref.label + ' · ').append(link(ref.url, ref.url)));
  add('p', DISCLAIMER);
  document.getElementById(report.id)?.remove();
  document.body.append(report);
  window.addEventListener('afterprint', () => report.remove(), { once: true });
  window.print();
}

export async function exportResearch(format: string, plates: Plate[], alignment: Alignment, site: string | null) {
  const data = researchData(plates, alignment, site);
  if (format === 'print') {
    printReport(data);
    track('print_comparison');
    return;
  }
  let blob: Blob;
  let filename = 'peptidehelix-comparison.';
  if (format === 'zip') {
    const { researchBundle } = await import('./research-bundle');
    blob = await researchBundle(data);
    filename = 'peptidehelix-research.zip';
  } else if (format === 'svg' || format === 'png') {
    blob = await figureFile(data, format === 'png');
    filename += format;
  } else if (format === 'alignment' || format === 'properties') {
    blob = new Blob([format === 'alignment' ? alignmentCsv(data) : propertiesCsv(data)], { type: 'text/csv;charset=utf-8' });
    filename = 'peptidehelix-' + format + '.csv';
  } else if (format === 'bib' || format === 'ris') {
    blob = new Blob([bibliographyText(data, format)], { type: format === 'bib' ? 'application/x-bibtex' : 'application/x-research-info-systems' });
    filename += format;
  } else return;
  const anchor = document.createElement('a');
  anchor.href = URL.createObjectURL(blob);
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(anchor.href), 10000);
  track(format === 'zip' ? 'export_workspace' : format === 'svg' ? 'export_svg' : format === 'png' ? 'export_png' :
    format === 'bib' ? 'export_bibtex' : format === 'ris' ? 'export_ris' : 'export_csv');
}
