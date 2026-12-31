import type { Paper } from '../literature';

export type Format = 'bib' | 'ris' | 'csv';

export function bibliography(selected: Paper[], format: Format) {
  const papers = [...new Map(selected.map(p => [p.doi.toLowerCase(), p])).values()];
  if (format === 'csv') {
    const rows = [['Title', 'Authors', 'Journal', 'Year', 'DOI', 'PMID', 'PDB'],
      ...papers.map(p => [p.title, p.authors.join('; '), p.journal, String(p.year),
        p.doi, p.pmid ?? '', p.ids.join('; ')])];
    return rows.map(row => row.map(cell => '"' + cell.replace(/"/g, '""') + '"').join(',')).join('\r\n') + '\r\n';
  }
  if (format === 'ris') {
    return papers.map(p => ['TY  - JOUR', 'TI  - ' + p.title,
      ...p.authors.map(name => 'AU  - ' + name), 'JO  - ' + p.journal, 'PY  - ' + p.year,
      'DO  - ' + p.doi, 'UR  - https://doi.org/' + p.doi, 'ER  - '].join('\r\n')).join('\r\n\r\n') + '\r\n';
  }
  const tex = (value: string) => value.replace(/[{}%&#_$]/g, '\\$&');
  return papers.map(p => [
    '@article{ph' + p.ids[0] + ',',
    '  title = {{' + tex(p.title) + '}},',
    '  author = {' + tex(p.authors.join(' and ')) + '},',
    '  journal = {' + tex(p.journal) + '},',
    '  year = {' + p.year + '},',
    '  doi = {' + tex(p.doi) + '}',
    '}',
  ].join('\n')).join('\n\n') + '\n';
}
