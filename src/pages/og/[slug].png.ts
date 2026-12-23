import { structureLabel } from '../../lib/structure';
import type { APIRoute, GetStaticPaths } from 'astro';
import { allCompounds, allFamilies, type CompoundEntry } from '../../lib/compounds';
import { derive } from '../../lib/compound';
import { plateLabel } from '../../lib/plate';
import { plateLegend } from '../../lib/ui/legend';
import { renderCompoundOg, renderDefaultOg } from '../../lib/og';

/** Plate drawings for the default card's row (PDB-structured compounds). */
const DEFAULT_ROW = ['ghrh', 'semaglutide', 'exenatide'];

export const getStaticPaths: GetStaticPaths = async () => {
  const entries = await allCompounds();
  const families = await allFamilies();
  return [
    ...entries.map((entry) => ({
      params: { slug: entry.id },
      props: { entry, familyTitle: families.find((f) => f.id === entry.data.family)?.data.title ?? 'No family' },
    })),
    { params: { slug: 'default' }, props: { entry: null, familyTitle: '' } },
  ];
};

export const GET: APIRoute = async ({ props }) => {
  const { entry, familyTitle } = props as { entry: CompoundEntry | null; familyTitle: string };
  const png = entry
    ? await renderCompoundOg({
        slug: entry.id,
        name: entry.data.name,
        className: entry.data.class,
        plate: entry.data.plate ?? null,
        plateLine: entry.data.plate !== undefined ? `${plateLabel(entry.data.plate)} · ${familyTitle}` : familyTitle,
        legend: plateLegend(entry.data),
        tokens: derive(entry.data).tokens,
        caption: structureLabel(entry.data.structure),
        hasStructure: entry.data.structure.source === 'pdb',
      })
    : await renderDefaultOg(DEFAULT_ROW);
  return new Response(png as BodyInit, { headers: { 'Content-Type': 'image/png' } });
};
