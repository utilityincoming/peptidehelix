/** Reading order for the six essays. Paired studies keep their own numbering. */
export const gallery = [
  {
    slug: 'scale', title: 'The Molecular Scale', theme: 'Perspective',
    intro: 'Turn a peptide end-on and it seems to shrink. Keep the ruler fixed and watch what happens to the distance between its atoms.',
    caption: '4ZGM · One chain, two viewing angles',
    alt: 'Two projections of the same semaglutide backbone at equal magnification.',
  },
  {
    slug: 'invisible-molecule', title: 'The Invisible Molecule', theme: 'Omission',
    intro: 'Zoom in on lysine 26. You can see where semaglutide carries its lipid. Can you see the lipid itself?',
    caption: '4ZGM · Lys26 highlighted in chain B',
    alt: 'Non-hydrogen atoms of the peptide with the atoms of lysine 26 picked out in larger circles.',
  },
  {
    slug: 'evidence-illusion', title: 'The Illusion of Evidence', theme: 'Independence',
    intro: 'Two structures sit in separate archive entries. Follow their citations and the paths converge. How many independent tests have you found?',
    caption: 'PDB entries and their primary papers',
    alt: 'Two pairs of PDB entries. Each pair points to a single shared publication.',
  },
  {
    slug: 'twenty-shapes', title: 'The Twenty Shapes of One Molecule', theme: 'Uncertainty',
    intro: 'A single line looks decisive. Bring the other liraglutide models into view and decide which trace you would put in a textbook.',
    caption: '4APD · Backbone traces aligned to model 1',
    alt: 'The liraglutide NMR ensemble with the first model drawn in a heavier line.',
  },
  {
    slug: 'observer-effect', title: 'The Observer Effect', theme: 'Interpretation',
    intro: 'Hold a different model still. The original coordinates stay the same, yet a different member can come closest to the group.',
    caption: '4APD · Anchor above, representative below',
    alt: 'Each anchor connects to the model with the lowest mean distance in that alignment. Several paths meet at model 8.',
  },
  {
    slug: 'never-existed', title: 'The Molecule That Never Existed', theme: 'Averaging',
    intro: 'Measure first, then average. Reverse the order and two neighbouring positions come remarkably close. Where did the distance go?',
    caption: '4APD · Model 8 and the coordinate mean',
    alt: 'A dashed model 8 trace overlaid with the solid mean trace. Rings mark the endpoints of the shortest mean interval.',
  },
].map((item, i) => ({ ...item, number: String(i + 1).padStart(2, '0'), path: '/discovery/' + item.slug }));
