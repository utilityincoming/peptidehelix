import { evidence } from './evidence';
import type { Alignment } from '../align';
import { parseSite } from '../query';
import { SITE_URL } from '../seo/site';
import type { Plate, SourceLink } from './comparison-figure';
import { matrixRows } from './comparison-matrix';
import { displayCode } from './residue-class';

export function researchData(plates: Plate[], alignment: Alignment, site: string | null) {
  const index = parseSite(site, alignment.columns);
  const selected = alignment.columns[index];
  const url = new URL('/compare', SITE_URL);
  url.searchParams.set('ids', plates.map(p => p.slug).join(','));
  if (selected) url.searchParams.set('site', selected.key);
  const sources = new Map<string, SourceLink>();
  const rows = alignment.rows.map((row, i) => {
    const plate = plates[i];
    const facts = plate.facts.sources;
    const refs = [...Object.values(facts), ...(plate.modSources ?? [])];
    for (const ref of refs) if (ref && !sources.has(ref.url)) sources.set(ref.url, ref);
    const pdb = plate.pdb;
    const context = pdb ? evidence(pdb, plate.data.numbering.start) : null;
    if (context) {
      for (const ref of [context.record, context.article]) {
        if (ref && !sources.has(ref.url)) sources.set(ref.url, ref);
      }
    }
    const cells = row.cells.map((cell, j) => {
      const notes = plate.data.modifications.flatMap((m, k) => {
        const applies = m.type === 'deletion'
          ? cell.number === null && plate.parent === plates[0].slug && row.method === 'numbering' && m.position === alignment.columns[j].refNumber
          : m.position === cell.number;
        return applies && m.position !== null ? [{ ...m, source: plate.modSources?.[k] }] : [];
      });
      const code = notes.find(m => m.residueLabel)?.residueLabel ?? (cell.residue ? displayCode(cell.residue) : '–');
      const number = pdb && cell.number !== null ? cell.number + pdb.offset : null;
      const resolved = number !== null && pdb?.positions.includes(number);
      const coverage = cell.number === null ? 'Alignment gap' : !pdb ? plate.facts.structure
        : resolved ? 'Cα present' : 'No coordinates';
      return { ...cell, code, notes, coverage, pdbNumber: resolved ? number : null, selected: index === j };
    });
    return { plate, cells, context, method: row.method, focus: cells[index], facts };
  });
  const focus = selected ? selected.refNumber === null ? 'Insertion at column ' + (index + 1)
    : 'Reference residue ' + selected.refNumber : 'Full alignment';
  const bibliography = [...sources.values()];
  const cite = (source?: SourceLink | null) => source ? '[' + (bibliography.findIndex(s => s.url === source.url) + 1) + ']' : '';
  return { rows, columns: alignment.columns, index, focus, bibliography, cite, url: url.href, properties: matrixRows(plates) };
}
export type Research = ReturnType<typeof researchData>;

function csv(rows: (string | number | null)[][]) {
  return rows.map(row => row.map(value => {
    const text = String(value ?? '');
    // Preserve numeric deltas while neutralizing spreadsheet formulas in text.
    const safe = typeof value === 'string' && /^\s*[=+@-]/.test(text) ? "'" + text : text;
    return '"' + safe.replace(/"/g, '""') + '"';
  }).join(',')).join('\r\n') + '\r\n';
}

export function alignmentCsv(data: Research) {
  return csv([
    ['compound','column','site','selected','reference_position','position','residue','relation','annotation',
      'structure','pdb','chain','pdb_position','coverage','sequence_source','annotation_sources','structure_source','comparison',
      'pdb_method','pdb_offset','ca_present','sequence_length','ca_coverage','pdb_url',
      'pdb_release','primary_publication_year','primary_doi','structure_note'],
    ...data.rows.flatMap(({ plate, cells, facts, context }) => cells.map((c, i) => [
      plate.slug, i + 1, data.columns[i].key, Number(c.selected), data.columns[i].refNumber, c.number,
      c.residue ? c.code : '', c.kind, c.notes.map(m => m.description).join(' | '), plate.facts.structure,
      plate.pdb?.id ?? '', plate.pdb?.chain ?? '', c.pdbNumber, c.coverage, facts.sequence.url,
      c.notes.map(m => m.source?.url).join(' | '), facts.structure?.url ?? '', data.url,
      plate.pdb?.method ?? '', plate.pdb?.offset ?? null, plate.pdb?.positions.length ?? null,
      plate.values[0], plate.pdb?.coverage ?? '', plate.pdb?.url ?? '',
      context?.entry.release ?? '', context?.entry.publication?.year ?? '', context?.article?.url ?? '', plate.structureNote ?? '',
    ])),
  ]);
}

export function propertiesCsv(data: Research) {
  return csv([
    ['compound','reference','property','value_with_unit','differs','delta','basis','source','comparison'],
    ...data.properties.flatMap(row => row.cells.map((c, i) => {
      const computed = ['Molecular formula','Average mass','Monoisotopic mass','Net charge at pH 7.4','Isoelectric point (pI)','Hydropathy (GRAVY)'].includes(row.label);
      const plate = data.rows[i].plate;
      return [plate.slug, data.rows[0].plate.slug, row.label, /^-\d+(?:\.\d+)?$/.test(c.text) ? Number(c.text) : c.text, Number(c.differs),
        c.delta ? Number(c.delta.replace('−', '-')) : null, computed ? 'Computed' : c.source ? 'Cited' : 'Record',
        c.source?.url ?? (computed ? SITE_URL + '/methodology' : SITE_URL + '/compounds/' + plate.slug), data.url];
    })),
  ]);
}

// Use database identifiers as labels. No guessed article titles, authors or publication years.
export function bibliographyText(data: Research, format: 'bib' | 'ris') {
  return data.bibliography.map(({ label, url }, i) => {
    const title = label.replace(/[\r\n]+/g, ' ');
    const doi = url.match(/^https:\/\/doi\.org\/(10\..+)$/i)?.[1];
    if (format === 'ris') return ['TY  - ELEC', 'TI  - ' + title, 'UR  - ' + url,
      ...(doi ? ['DO  - ' + doi] : []), 'ER  - ', ''].join('\r\n');
    const escape = (s: string) => s.replace(/[{}%&#_$]/g, ch => '\\' + ch);
    return ['@misc{peptidehelix-' + (i + 1) + ',', '  title = {{' + escape(title) + '}},',
      ...(doi ? ['  doi = {' + escape(doi) + '},'] : []), '  url = {' + url + '}', '}', ''].join('\n');
  }).join(format === 'ris' ? '\r\n' : '\n');
}
