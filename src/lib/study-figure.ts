import { alignFamily, refKey } from './align';
import type { CompoundEntry } from './compounds';
import type { Study } from './discovery';
import { featuredTrace } from './featured-trace';
import { paperForPdb } from './literature';

export function studyFigure(study: Study, all: CompoundEntry[]) {
  const records = study.pair.map(slug => {
    const entry = all.find(c => c.id === slug);
    if (!entry) throw new Error(study.slug + ' · unknown record ' + slug);
    let ancestor: CompoundEntry | undefined = entry;
    while (ancestor && ancestor.id !== study.pair[0]) {
      const parent: string | undefined = ancestor.data.derivedFrom?.slug;
      ancestor = all.find(c => c.id === parent);
    }
    return { slug, data: entry.data, sharesNumbering: !!ancestor };
  });
  const { columns, rows } = alignFamily(records[0], records);
  const panels = records.map(({ slug, data }, i) => {
    const s = data.structure;
    if (s.source !== 'pdb') throw new Error('Missing structure for ' + slug);
    const paper = paperForPdb(s.id);
    if (!paper) throw new Error('Missing publication for ' + s.id);
    const trace = featuredTrace(data);
    const cells = rows[i].cells.map(cell => {
      const site = trace.sites.find(t => t.position === cell.number);
      if (!site) return { code: '–', label: 'Alignment gap', point: undefined };
      const coordinate = site.point ? 'PDB ' + (site.position + (s.numberOffset ?? 0)) + ' · Cα present' : 'No Cα coordinates';
      return { code: site.code, label: site.label + ' · ' + coordinate, point: site.point };
    });
    return { slug, data, s, paper, trace, cells };
  });
  const stops = study.stops.map(stop => {
    const index = columns.findIndex(c => c.key === refKey(stop.position));
    if (index < 0) throw new Error(study.slug + ' · missing position ' + stop.position);
    return { ...stop, index };
  });
  return { columns, panels, stops, pairwise: rows[1].method === 'pairwise' };
}
