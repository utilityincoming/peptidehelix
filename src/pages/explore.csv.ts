import type { APIRoute } from 'astro';
import { allCompounds, allFamilies } from '../lib/compounds';
import { derive } from '../lib/compound';

function cell(value: string | number): string {
  const s = String(value);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** The atlas as one table; the Dataset JSON-LD lists this file as its distribution. */
export const GET: APIRoute = async () => {
  const all = await allCompounds();
  const families = new Map((await allFamilies()).map((f) => [f.id, f.data.title]));
  const header = ['slug', 'name', 'class', 'family', 'sequence', 'residues', 'formula', 'average_mass_da', 'monoisotopic_mass_da', 'receptor_targets', 'sequence_source', 'sequence_source_url'];
  const lines = all.map(({ id, data }) => {
    const d = derive(data);
    return [
      id, data.name, data.class, families.get(data.family ?? '') ?? '', data.sequence, d.tokens.length, d.formulaString,
      d.average.toFixed(2), d.monoisotopic.toFixed(4), data.receptorProfile?.targets.join('; ') ?? '',
      `${data.sequenceCitation.source} ${data.sequenceCitation.id}`, data.sequenceCitation.url,
    ].map(cell).join(',');
  });
  return new Response([header.join(','), ...lines].join('\n') + '\n', {
    headers: { 'Content-Type': 'text/csv; charset=utf-8' },
  });
};
