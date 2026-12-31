/** Editorial questions and reading stops. Coordinates and residue labels come from the records. */
export interface Study {
  slug: string;
  title: string;
  pair: [string, string];
  subject: string;
  description: string;
  lead: string;
  stops: { position: number; heading: string; text: string }[];
}

export const studies: Study[] = [
  {
    slug: 'glp-1-semaglutide', title: 'The change hidden in a K', pair: ['glp-1', 'semaglutide'],
    subject: 'GLP-1 and semaglutide',
    description: 'Compare GLP-1 and semaglutide at positions 8, 26 and 34. See how the sequence, lipid attachment and recorded backbone coordinates tell different stories.',
    lead: 'A sequence alignment flags two substitutions. The letter K at position 26 matches in both rows, yet the chemistry there changes. What can a backbone trace show?',
    stops: [
      { position: 26, heading: 'A shared letter', text: 'Both records have lysine. Semaglutide carries a C18 fatty diacid through a linker here. The crystal includes the lysine backbone and omits the lipid.' },
      { position: 8, heading: 'A missing point', text: 'Alanine becomes Aib. The sequence records this substitution even though chain B of 4ZGM has no Cα coordinate at position 8.' },
      { position: 34, heading: 'One lysine left', text: 'Arginine replaces lysine here. Follow the remaining K back to position 26, the attachment site.' },
    ],
  },
  {
    slug: 'pacap-vip', title: 'Where the sequences meet', pair: ['pacap-27', 'vip'],
    subject: 'PACAP-27 and VIP',
    description: 'Follow PACAP-27 and VIP from a shared opening through a run of matching residues. Compare two peptide chains from one paper and export the selected view.',
    lead: 'Two structures from one paper make it possible to ask a precise question. Where do these peptide sequences agree, and where does the alignment need a gap?',
    stops: [
      { position: 4, heading: 'The first split', text: 'Read from the amino terminus. His, Ser and Asp match. At position 4, PACAP-27 has glycine and VIP has alanine.' },
      { position: 14, heading: 'Ten in a row', text: 'Start at Arg14 and step through Leu23. The sequence R K Q M A V K K Y L appears in both records. A matching stretch alone cannot establish the same receptor contacts.' },
      { position: 27, heading: 'One more residue', text: 'Both rows reach Leu27. Move one column farther. VIP continues to Asn28, while PACAP-27 has ended. The gap belongs to the alignment.' },
    ],
  },
  {
    slug: 'melanocortins', title: 'One letter, two configurations', pair: ['alpha-msh', 'bremelanotide'],
    subject: 'α-MSH and bremelanotide',
    description: 'Inspect two MC4R-bound peptides through the α-MSH numbering system. See D-phenylalanine, the lactam endpoints and the corresponding PDB chain positions.',
    lead: 'The two MC4R structures use different residue numbering. At atlas position 7 the one-letter codes agree, but phenylalanine has a different configuration in each peptide.',
    stops: [
      { position: 7, heading: 'Look beyond F', text: 'The α-MSH record has phenylalanine. Bremelanotide has D-phenylalanine, labelled DPN at chain position 4 in 7F55. The Cα dots alone cannot establish stereochemistry.' },
      { position: 5, heading: 'Start at aspartate', text: 'Asp5 in bremelanotide corresponds to position 2 in chain L. Its side chain forms one end of the lactam.' },
      { position: 10, heading: 'Find the other end', text: 'Lys10 is position 7 in the PDB chain. Its side chain joins Asp5. The trace follows the backbone, so the side-chain bond is absent from this drawing.' },
    ],
  },
];

export const studyPath = (study: Study) => '/discovery/' + study.slug;
