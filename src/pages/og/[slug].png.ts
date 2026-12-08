import type { APIRoute, GetStaticPaths } from 'astro';
import { allCompounds, structureLabel, type CompoundEntry } from '../../lib/compounds';
import { derive } from '../../lib/compound';
import { renderOg } from '../../lib/og';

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
        return renderOg({
          title: entry.data.name,
          subtitle: `${entry.data.class} · ${d.tokens.length} residues · ${d.average.toFixed(1)} Da`,
          tokens: d.tokens,
          footer: structureLabel(entry.data.structure),
        });
      })()
    : await renderOg({ title: 'See the molecule, not just the monograph.', subtitle: 'Structure-first reference for research peptides', footer: 'peptidehelix.com' });
  return new Response(png as BodyInit, { headers: { 'Content-Type': 'image/png' } });
};
