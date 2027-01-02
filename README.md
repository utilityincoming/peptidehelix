# PeptideHelix

A structure-first reference for research peptides: **see the molecule, not just the monograph.**
Chemistry and structure, with cited receptor targets and half-lives. Written for research and education.

Astro (static) + TypeScript + Tailwind, deployed on Vercel.

## Commands (work the same in Windows PowerShell)

| Command | What it does |
| --- | --- |
| `npm ci` | Install exact dependencies |
| `npm run dev` | Local dev server |
| `npm test` | Vitest: chemistry, validators, URL-state fuzzing, data integrity |
| `npm run test:visual` | Build, then check every page for horizontal overflow at 320/390/768/1280 px (needs Playwright) |
| `npm run lint` | ESLint (bans `innerHTML`, `eval` and friends) |
| `npm run typecheck` | `astro check` |
| `npm run check:data` | Strict schema + cross-record checks; warns on >0.05% mass deviation |
| `npm run lint:scope` | Banned-term compliance scan (see `scripts/scope-terms.ts`, `scope-allowlist.json`) |
| `npm run check:prose` | Advisory prose report; add `-- --mode=block` to exit 1 on errors |
| `npm run check:meta` | Titles and descriptions of the built pages: length, presence, no repeats (needs `dist/`) |
| `npm run build` | Runs `check:data` and `lint:scope`, builds, then scope-lints the generated HTML |
| `npm run serve:dist` | Serve `dist/` with the `vercel.json` headers (CSP) for local testing (port: `npm run serve:dist -- 5000`) |
| `npx tsx scripts/fetch-pdb-citations.ts` | Store RCSB's citation metadata for every PDB entry; `--check` reports changes and writes nothing |
| `npx tsx scripts/fetch-structures.ts` | Re-extract PDB chains into `public/structures/` after data changes |

## Layout

- `src/lib/chem/` pure chemistry (masses, pI, charge, GRAVY, ε280, helical wheel, mass check, input validators)
- `src/lib/schema.ts` Zod schema for compound data; `src/content/compounds/*.yaml` the data
- `src/lib/integrity.ts` build-failing data checks; `src/lib/urlstate.ts` validated query-string state
- `src/lib/rules.ts` the rules that fail the build, shown on `/methodology`; `src/lib/dataset.ts` the counts shown on the site
- `src/pages/atlas.astro`, `compare/`, `methodology.astro` the primary nav routes, with `/atlas#structures` for structures and wheels
- `src/pages/index.astro` also leads to `discovery/`, `literature.astro`, `atlas/evidence.astro`, `atlas/timeline.astro` and `learn/`
- `src/pages/changelog.astro` the site history
- `src/components/islands/` the only client JS: 3D viewer, mass check, search palette, atlas filters, comparison matrix, sequence viewer

## Adding a compound

1. Add `src/content/compounds/<slug>.yaml`, with a `title` and `description` for search results. Every sequence, modification, structure and cited mass needs a citation; anything you cannot cite goes in `todos`.
2. Write its `prose` notes. `src/lib/prose.ts` holds the marks, the word limits and the checks: every marker resolves, every modified position is covered in order, and a PDB model that differs from the compound needs a `structureCaveat`. A sequence-only record has `readInstead` in place of `receptor`. `references` is the length of the reference list.
3. If it has a PDB structure, run `npx tsx scripts/fetch-structures.ts` and commit the new file in `public/structures/`.
4. `npm run build` must pass.

## Licence

- **Code:** [MIT](LICENSE).
- **Compiled records, text and drawings:** [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); credit PeptideHelix.
  These are `src/content/`, the prose on the pages, and the drawings in `public/backbones/`. The MIT licence does not cover them.
- **Neither licence covers** the PeptideHelix name and mark, or the cited source records, which keep their own terms.

## Embeds

`/embed/[slug]` is a minimal frameable view (provenance badge, lazy 3D viewer or 2D fallback,
disclaimer, link back). It is the only route `vercel.json` lets other sites frame
(`frame-ancestors *`); every other page sends `frame-ancestors 'none'` and `X-Frame-Options: DENY`.
Embed pages are `noindex`, link to the compound page, and excluded from the sitemap.
Each compound page shows copy-ready iframe code (560×500, which fits the disclaimer down to 360 px wide).

## Analytics

Vercel Web Analytics is loaded only in Vercel builds (`VERCEL=1`), from the same-origin
`/_vercel/insights/script.js`, so the strict CSP needs no changes. Local and CI builds
contain no analytics tag. This is the one script present on pages without islands.

## Analog families and predicted structures

- Analog family pages live under `src/pages/analogs/`. A new family needs a record in `src/content/families/`; `src/pages/analogs/[family].astro` builds the page from that record.
- Predicted structures use the schema's `structure.source: predicted` (with model and confidence) and the dashed provenance badge. No record uses that source at present.
