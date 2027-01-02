import { studies, studyPath } from '../discovery';
import { structureFile } from '../compound';
import { getCollection } from 'astro:content';
import { published } from '../lessons';
import { allCompounds, allFamilies, familyMembers, type CompoundEntry } from '../compounds';
import { classes } from '../classes';
import { lastModified } from './lastmod';
import { comparisonPath, comparisons } from '../compare';
import { trials } from '../trials';

/** An indexable, canonical page and the source files its content is built from. */
export interface Route { path: string; sources: string[] }

const compoundFile = (slug: string) => `src/content/compounds/${slug}.yaml`;
const familyFile = (id: string) => `src/content/families/${id}.yaml`;

/** Data files shown on a compound page: its own record plus parent, compared and derived records. */
export function compoundSources(c: CompoundEntry, all: CompoundEntry[]): string[] {
  const related = [
    c.data.derivedFrom?.slug,
    ...c.data.comparedTo.map((r) => r.slug),
    ...all.filter((x) => x.data.derivedFrom?.slug === c.id).map((x) => x.id),
  ].filter((s): s is string => !!s);
  const sources = c.data.structure.source === 'pdb' ? ['src/lib/publications.json', 'src/lib/pdb-releases.json'] : [];
  return [...sources, ...(studies.some(s => s.pair.includes(c.id)) ? ['src/lib/discovery.ts'] : []), compoundFile(c.id), ...related.map(compoundFile), ...(c.data.family ? [familyFile(c.data.family)] : [])];
}

/**
 * Every canonical page that should be indexed. Pages with noindex (404, /brand, /embed/*) and
 * non-HTML endpoints are deliberately absent. scripts/check-seo-dist.ts verifies this list against
 * the built HTML after every build.
 */
export async function indexableRoutes(): Promise<Route[]> {
  const lessons = await getCollection('lessons');
  const lessonFile = (id: string) => `src/content/lessons/${id}.md`;
  const all = await allCompounds();
  const families = await allFamilies();
  const allData = [...all.map((c) => compoundFile(c.id)), ...families.map((f) => familyFile(f.id))];
  const guide = ['src/components/GalleryNav.astro', 'src/lib/gallery.ts'];
  return [
    { path: '/discovery', sources: ['src/pages/discovery/index.astro', 'src/lib/discovery.ts',
      'src/lib/gallery.ts', 'src/lib/illustration.ts', 'src/lib/featured-trace.ts', 'src/lib/molecular-scale.ts',
      'src/lib/backbone.ts', 'src/lib/literature.ts', 'src/lib/publications.json', 'src/lib/pdb-releases.json',
      'src/lib/average.ts', 'src/lib/observer.ts', 'src/lib/ensemble.ts', 'src/lib/4apd.json',
      compoundFile('semaglutide'), 'public/structures/4zgm-B.pdb'] },
    { path: '/discovery/never-existed', sources: [...guide, 'src/pages/discovery/never-existed.astro',
      'src/lib/average.ts', 'src/components/islands/average.ts', 'src/lib/ensemble.ts',
      'src/lib/4apd.json', 'public/structures/4apd-A.pdb'] },
    { path: '/discovery/observer-effect', sources: [...guide, 'src/pages/discovery/observer-effect.astro',
      'src/lib/observer.ts', 'src/components/islands/observer.ts', 'src/lib/ensemble.ts',
      'src/lib/4apd.json', 'public/structures/4apd-A.pdb'] },
    { path: '/discovery/twenty-shapes', sources: [...guide, 'src/pages/discovery/twenty-shapes.astro',
      'src/lib/ensemble.ts', 'src/components/islands/ensemble.ts', 'src/lib/4apd.json', 'public/structures/4apd-A.pdb'] },
    { path: '/discovery/evidence-illusion', sources: [...guide, 'src/pages/discovery/evidence-illusion.astro',
      'src/lib/constellation.ts', 'src/components/islands/constellation.ts', 'src/lib/timeline.ts',
      'src/lib/pdb-evidence.ts', 'src/lib/literature.ts', 'src/lib/paper-links.ts',
      'src/lib/publications.json', 'src/lib/pdb-releases.json', ...allData] },
    { path: '/discovery/invisible-molecule', sources: [...guide, 'src/pages/discovery/invisible-molecule.astro',
      'src/lib/illustration.ts', 'src/components/islands/illustration.ts', 'src/lib/backbone.ts',
      'src/lib/publications.json', 'src/lib/pdb-releases.json', compoundFile('semaglutide'), 'public/structures/4zgm-B.pdb'] },
    { path: '/discovery/scale', sources: [...guide, 'src/pages/discovery/scale.astro', 'src/lib/molecular-scale.ts',
      'src/lib/featured-trace.ts', 'src/lib/backbone.ts', 'src/lib/discovery.ts', 'src/components/islands/molecular-scale.ts',
      ...studies.flatMap(study => study.pair.flatMap(id =>
        [compoundFile(id), 'public' + structureFile(all.find(c => c.id === id)!.data.structure)]))] },
    ...studies.map(study => ({
      path: studyPath(study),
      sources: ['src/pages/discovery/[slug].astro', 'src/lib/discovery.ts', 'src/lib/study-figure.ts',
        'src/lib/featured-trace.ts', 'src/lib/align.ts', 'src/lib/publications.json', 'src/lib/pdb-releases.json',
        ...study.pair.flatMap(id => [compoundFile(id), 'public' + structureFile(all.find(c => c.id === id)!.data.structure)])],
    })),
    { path: '/', sources: ['src/pages/index.astro', 'src/lib/gallery.ts', 'src/lib/discovery.ts', 'src/components/DiscoveryTrace.astro',
      'src/components/DiscoveryStory.astro', 'src/lib/featured-trace.ts', 'src/lib/pdb-evidence.ts',
      'src/lib/pdb-releases.json', 'src/lib/publications.json', 'public/structures/4zgm-B.pdb', ...allData] },
    { path: '/learn', sources: ['src/pages/learn/index.astro', ...lessons.map(l => lessonFile(l.id))] },
    ...published(lessons).map(l => ({ path: `/learn/${l.id}`, sources: [lessonFile(l.id)] })),
    { path: '/atlas', sources: ['src/pages/atlas.astro', ...allData] },
    { path: '/atlas/evidence', sources: ['src/pages/atlas/evidence.astro', 'src/lib/pdb-releases.json',
      'src/lib/pdb-evidence.ts', 'src/lib/ui/evidence.ts', ...allData] },
    { path: '/literature', sources: ['src/pages/literature.astro', 'src/lib/discovery.ts', 'src/lib/publications.json',
      'src/lib/pdb-releases.json', 'src/lib/literature.ts', 'src/lib/citation-audit.ts', 'src/lib/pdb-citations.json',
      'src/lib/citation-discrepancies.json', ...allData] },
    { path: '/atlas/timeline', sources: ['src/pages/atlas/timeline.astro', 'src/lib/pdb-releases.json', 'src/lib/timeline.ts',
      'src/lib/pdb-citations.json',
      'src/lib/pdb-evidence.ts', ...allData] },
    ...all.map((c) => ({ path: `/compounds/${c.id}`, sources: compoundSources(c, all) })),
    ...families.map((f) => ({
      path: `/analogs/${f.id}`,
      sources: [familyFile(f.id), ...familyMembers(all, f.id).map((m) => compoundFile(m.id))],
    })),
    ...comparisons(all).map((cmp) => ({
      path: comparisonPath(cmp.slug),
      sources: [compoundFile(cmp.a.id), compoundFile(cmp.b.id)],
    })),
    { path: '/compare', sources: ['src/pages/compare/index.astro', ...allData] },
    ...classes.map(group => ({ path: '/classes/' + group.id, sources: ['src/pages/classes/[id].astro', ...allData] })),
    { path: '/mass-check', sources: ['src/pages/mass-check.astro'] },
    { path: '/about', sources: ['src/pages/about.astro'] },
    { path: '/methodology', sources: ['src/pages/methodology.astro', 'src/lib/rules.ts', ...all.map((c) => compoundFile(c.id))] },
    { path: '/changelog', sources: ['src/pages/changelog.astro', ...allData] },
    { path: '/trust', sources: ['src/pages/trust.astro'] },
    { path: '/trials', sources: ['src/pages/trials/index.astro', 'src/lib/trials.ts'] },
    ...[...new Set(trials.map((t) => t.id))].map((id) => ({ path: `/trials/${id}`, sources: ['src/lib/trials.ts', 'src/pages/trials/[id].astro'] })),
  ];
}

export const routeLastModified = (r: Route): string | null => lastModified(r.sources);
