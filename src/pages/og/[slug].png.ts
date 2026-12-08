import type { APIRoute, GetStaticPaths } from 'astro';
import { allCompounds, structureLabel, type CompoundEntry } from '../../lib/compounds';
import { derive } from '../../lib/compound';
import { renderCompoundOg, renderDefaultOg } from '../../lib/og';

/** Backbone silhouettes for the default card's collage (PDB-structured compounds). */
const DEFAULT_COLLAGE = ['semaglutide', 'ghrh', 'tirzepatide'];

export const getStaticPaths: GetStaticPaths = async () => {
  const entries = await allCompounds();
  return [
    ...entries.map((entry) => ({ params: { slug: entry.id }, props: { entry } })),
    { params: { slug: 'default' }, props: { entry: null } },
  ];
};

export const GET: APIRoute = async ({ props }) => {
  const entry = (props as { entry: CompoundEntry | null }).entry;
  const png = entry
    ? await (async () => {
        const d = derive(entry.data);
        return renderCompoundOg({
          title: entry.data.name,
          meta: `${entry.data.class} · ${d.tokens.length} residues · ${d.average.toFixed(1)} Da`,
          provenance: structureLabel(entry.data.structure),
          slug: entry.id,
        });
      })()
    : await renderDefaultOg(DEFAULT_COLLAGE);
  return new Response(png as BodyInit, { headers: { 'Content-Type': 'image/png' } });
};
