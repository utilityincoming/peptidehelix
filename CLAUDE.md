# PeptideHelix: standing rules

A structure-first reference for research peptides (Astro static + TypeScript + Tailwind, on Vercel).
These rules apply to every change. When a request conflicts with them, amend this file in the same PR and say what changed; stop and
ask only if the amendment would relax the out-of-scope tier.

## Scope
- Chemistry and structure, plus two cited pharmacology facts per compound (both optional):
  - `receptorProfile`: the receptor(s) the compound binds or activates, as the source states it
    ("GLP-1 receptor agonist").
  - `halfLife`: a reported half-life, with the population or assay it was measured in
    ("in healthy subjects", "in an in vitro plasma assay"), worded as the source words it.
  Both follow the Data rules below: primary citation, value read from the source, quoted in `note`.
  They are reported values, never framed as a benefit, indication or reason to use a compound.
- Record notes (`prose` on a compound record) explain what the record already holds: why the molecule exists, what each
  modification does, receptor and half-life, regulatory status, a second meaning of the name, and what the PDB model lacks.
  - Every sentence carries `[n]`, the number of an entry in that record's own reference list. A source is added for
    a note only to close a gap the record already shows, after it was fetched and read. Append it to the end of the record's
    `references`, so the numbers in use stay the same, with what was read in its `note`. A source that covers only part
    of the question leaves the gap in place for the rest. What the sources do not say is written
    `<!-- gap: what is missing -->`, which readers see in place.
  - An effect is stated only as the cited source reports it. Status gives the agency and year, or the trial
    registry ID, with no indication longer than one clause. The out-of-scope tier below applies in full.
- Three tiers. Chemistry and structure are stated on every page. Price, vial size, availability,
  lot, purity, testing laboratory, certificate of analysis and shipping appear only in commerce
  surfaces (`commerce` on a compound record and the material panel). Dosage, route,
  frequency, cycle length, human-use efficacy, vendor comparisons and affiliate links are excluded
  everywhere, including commerce surfaces.
- The scope check scans prose. A `commerce:` block and a `commerce:start` / `commerce:end` region are
  commerce surfaces, not prose. Buying words stay banned in prose. The term list is not weakened to
  pass; a legitimate use goes in `scope-allowlist.json` with a one-line justification.
- Out of scope anywhere: dosing, route, frequency, protocols, cycles,
  reconstitution, efficacy or benefit/effect claims ("supports", "promotes", "proven to"), vendor
  comparisons, affiliate links, "best peptide for X" framing.
- `npm run lint:scope` enforces both tiers at build time. Fixtures in `lint/scope/fixtures/` (tested
  by `tests/scope-fixtures.test.ts`): a change that makes a `fail-` fixture pass is a regression. Legitimate scientific uses of a flagged word go in
  `scope-allowlist.json` with a one-line justification; never weaken the term list to pass.
- `npm run check:prose` is a second, advisory layer (`ruo.rules.json`, `scripts/check-prose.ts`): uncited masses
  and effect verbs, human-use framing, marketing adjectives. It comments on pull requests and gates `main`.
  It adds to the scope check and never replaces it. Its out-of-scope rules stay `error` on every surface, and
  a pragma (`ruo:ignore-next-line -- reason`) silences only this layer.
- An item is `in_stock` only with a lot number, purity, laboratory, test date and a certificate PDF on file. The schema
  enforces it. Leave an unknown lot field out; never write a placeholder.
- No record carries a `commerce` block at present. Only `bpc-157` and `ghk-cu` may (`SOLD_SLUGS`), and only at the owner's request.
  The site has no checkout and no server functions; `/trust` states the maintainer and contact address only.
- The footer closes with a copyright line only: no disclaimer, research-use label or build details. The research-use
  label (`RUO_LABEL`) appears on the product panels, `DISCLAIMER` on embeds and in `llms.txt`, and the About page
  carries the scope note.
- Page metadata (`<title>`, descriptions, OpenGraph, `robots.txt`, sitemap, feed, manifest) describes the citation atlas,
  never a shop. `scripts/check-seo-dist.ts` fails the build on storefront wording there.
- Every page has its own title (60 characters at most, site name included) and description (140 to 160), written only
  through `src/components/Seo.astro`. A compound's are the `title` and `description` fields of its record and state only
  what the record holds. `scripts/check-meta.ts` fails the build on a missing, repeated or out-of-range one.

## Data
- Every sequence, modification, structure, formula, mass and relationship carries a citation
  (UniProt, PubChem, PDB, FDA label, DOI/PMID). If it cannot be cited, leave it out and record it in
  the compound's `todos`. Readers see each one under "Known gaps" on the record and on `/methodology`, so write a
  finding, not a task, and no field names.
- Never fill in chemistry from memory. Fetch the source and read the value; record what was read in
  the citation `note`.
- Where sources disagree, model the cited consensus, record the disagreement in `todos`, and say so
  in the report.
- Structures carry a provenance label: "Experimental (PDB xxxx)", "Predicted (model, confidence)" or
  "No structure available". Never present a predicted model as experimental. If a deposited
  structure differs from the compound (missing side chain, different terminus), say so in `note`.
- `src/lib/citation-audit.ts` compares `publications.json` and `pdb-releases.json` with RCSB's metadata, stored in
  `pdb-citations.json` by script and never edited by hand. A difference fails the build until `citation-discrepancies.json`
  records both values, a finding and its source. Record it there; never change a value silently to match. An entry RCSB lists
  as "To be published" keeps a deposition record, never a publication.

- Family titles are the bare label ("GHRH", not "GHRH peptides"). `src/lib/rules.ts` lists every rule
  that fails the build; `/methodology` runs each one on a broken copy of a record and prints the output.
- Counts and coverage shown on the site are computed from the records (`src/lib/dataset.ts`), never
  typed by hand. The build checks that a citation is present, well formed and linked to the identifier
  it prints. It does not check what the source says, so never describe it as doing that.
- The compiled data and text are CC BY 4.0 (`DATA_LICENSE`). Cited source records keep their own terms, so never say the
  licence covers them. The code is MIT (`LICENSE`); keep the two apart.

## Design
- Primary routes: `/atlas`, `/compare`, `/atlas#structures`, `/methodology`. The homepage also leads to `/discovery`, `/literature`, `/atlas/evidence`, `/atlas/timeline` and `/learn`.
- Neutral surfaces and 1px rules. No gradients, storefront badges or marketing copy.
- Monospace only for sequences, masses, formulas, identifiers (CAS, PubChem, DOI), code and commit hashes.
  In record notes, also for every number and residue position. The notes are set in the serif face.
- State is always a word as well as a colour.
- Text is 12px at least, sentences 13px and never in capitals. Only subscripts, superscripts, chart text and long
  residue codes in sequence cells are smaller.

## Security and performance
- No `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `eval` or `new Function` (ESLint enforces).
  Write untrusted text with `textContent`.
- Strict CSP from `vercel.json`: no inline scripts, no inline `style` attributes, no third-party
  hosts. Self-host every asset (structures in `public/structures/`, fonts from npm).
- JavaScript only in islands (`src/components/islands/`), loaded through an Astro `<script>` import,
  never inline.
  - Every page loads the site navigation island (`WorkbenchNav`: search palette on Ctrl/Cmd+K and
    theme switch, under 3 KB before compression).
  - Every page must stay fully usable without JavaScript: controls that need it start `hidden` and
    the island reveals them.
  - Other islands load only on pages that use them.
  - The only other script is the Vercel Web Analytics tag, in Vercel builds only.
- All user and URL input goes through the validators in `src/lib/chem/parse.ts` (sequences, numbers)
  and `src/lib/query.ts` (search text, compare selections). The compare selection is kept in
  `sessionStorage` as compound IDs and is validated again when read.
- Lighthouse budget: ≥ 95 in every category on each page listed in `scripts/lighthouse-budget.ts`.

## Workflow
- `npm run build` (which runs the data check and scope lint) and CI must pass before anything
  reaches main. Keep CI green.
- Commit in small steps with clear messages; work on a branch and open a PR.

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
| `npm run lint:scope` | Banned-term compliance scan (`scripts/scope-terms.ts`, `scope-allowlist.json`) |
| `npm run check:prose` | Advisory prose report; add `-- --mode=block` to exit 1 on errors |
| `npm run check:meta` | Titles and descriptions of the built pages: length, presence, no repeats (needs `dist/`) |
| `npm run build` | Runs `check:data` and `lint:scope`, builds, then scope-lints the generated HTML |
| `npm run serve:dist` | Serve `dist/` with the `vercel.json` headers (CSP) for local testing (port: `npm run serve:dist -- 5000`) |
| `npx tsx scripts/fetch-pdb-citations.ts` | Store RCSB's citation metadata for every PDB entry; `--check` reports changes and writes nothing |
| `npx tsx scripts/fetch-structures.ts` | Re-extract PDB chains into `public/structures/` after data changes |

## Adding a compound
1. Add `src/content/compounds/<slug>.yaml`. Give it a `title` and `description` for search results.
   Every sequence, modification, structure and cited mass needs a citation; anything you cannot cite goes in `todos`.
2. Write its `prose` notes. `src/lib/prose.ts` holds the marks, the word limits and the checks: every marker resolves,
   every modified position is covered in order, and a PDB model that differs from the compound needs a `structureCaveat`.
   A sequence-only record has `readInstead` in place of `receptor`. `references` is the length of the reference list.
3. If it has a PDB structure, run `npx tsx scripts/fetch-structures.ts` and commit the new file in
   `public/structures/`. A new PDB entry also needs `npx tsx scripts/fetch-pdb-citations.ts`.
4. `npm run build` must pass.
