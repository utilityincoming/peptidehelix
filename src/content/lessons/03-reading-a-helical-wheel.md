---
title: Reading a helical wheel
description: Learn to read the helical wheel on a peptide record, find its hydrophobic face, read the moment printed under it, and know when the drawing means nothing.
lesson: "03"
prereq: "02"
next: /compounds/vip
reading: 9 min
order: 3
objectives:
  - Say what the wheel draws and why each step is 100 degrees.
  - Find a hydrophobic face, or decide there isn't one.
  - Read the hydrophobic moment printed under the wheel.
  - Name four cases where the wheel can't be taken at face value.
readNext: "read its wheel, then check the helix note above it: the drawing covers all 28 residues, but the structure records a helix only from position 2 to 26."
questions:
  - question: On a wheel, residue 19 sits on the same spoke as residue 1. Why?
    key: "Each residue advances 100°, so 18 residues make 1800°, exactly five turns. Residue 19 starts the sixth. This site draws it on an inner ring so the two don't overlap."
  - question: A 10-residue peptide has a hydrophobic moment of 0.59, higher than any 28-residue record here. Does that make it more amphipathic?
    key: "Not necessarily. The moment is a mean per residue, so a short sequence has few vectors to cancel each other out. Compare lengths before comparing moments."
  - question: A record's wheel shows a tidy hydrophobic arc, but the structure section says no structure is available. What can you conclude?
    key: "That the sequence could form an amphipathic helix, not that it does. The wheel assumes a helix; it is a hypothesis until a structure or another measurement bears it out."
sources:
  - citation: "Schiffer M, Edmundson AB. Use of helical wheels to represent the structures of proteins and to identify segments with helical potential. Biophys J 1967;7:121–135."
    doi: 10.1016/S0006-3495(67)86579-2
  - citation: "Eisenberg D, Weiss RM, Terwilliger TC. The helical hydrophobic moment: a measure of the amphiphilicity of a helix. Nature 1982;299:371–374."
    doi: 10.1038/299371a0
  - citation: "Kyte J, Doolittle RF. A simple method for displaying the hydropathic character of a protein. J Mol Biol 1982;157:105–132."
    doi: 10.1016/0022-2836(82)90515-0
  - citation: "Bottorf L, Rafferty S, Sahu ID, McCarrick RM, Lorigan GA. Utilizing electron spin echo envelope modulation to distinguish between the local secondary structures of an alpha-helix and an amphipathic 3(10)-helical peptide. J Phys Chem B 2017;121:2961–2967."
    doi: 10.1021/acs.jpcb.7b00626
  - citation: "Barlow DJ, Thornton JM. Helix geometry in proteins. J Mol Biol 1988;201:601–619."
    doi: 10.1016/0022-2836(88)90641-9
---

Lesson 02 was about chemistry the letters leave out. This one is about geometry they leave out: where each residue points once the chain coils. The helical wheel is the drawing that answers it, and the wheel above is VIP's.

## A helix seen end-on

Picture a helix standing on the page with its axis pointing at you. Each residue sits a little further round than the one before. Draw a circle, mark where each side chain points, and you have a helical wheel. Schiffer and Edmundson introduced it in 1967 as a two-dimensional projection of a known helix, and used it in the other direction too: to tell helical segments from non-helical ones.

The step between residues is 100°. An α-helix turns 3.6 residues per turn, and 360 divided by 3.6 is 100. So residue 2 sits 100° clockwise of residue 1, residue 3 at 200°, and so on.

That number also explains a quirk of the drawing. Eighteen residues make 1800°, exactly five turns, so residue 19 lands on the same spoke as residue 1. On VIP's wheel, His1 and Val19 share the 0° spoke; this site moves residue 19 onto an inner ring so the two can be told apart.

## Looking for a face

What Schiffer and Edmundson looked for was an arc. In myoglobin, haemoglobin and lysozyme, most helical segments showed a distinctive hydrophobic arc, with hydrophobic residues clustered at the n±3, n and n±4 positions of neighbouring turns. Segments that were not helical showed no such arc when plotted the same way.

That is what you are looking for on a record: a run of filled circles occupying one side of the circle, with the open ones opposite. A helix like that has a greasy face and a wet one, and it is the greasy face that tends to sit against a membrane or in a binding groove.

VIP is a reasonable, honest example. Split its wheel down the middle and the two halves do differ:

| Half | Residues | Mean hydropathy |
| --- | --- | --- |
| One side | His1, Ala4, Val5, Thr7, Asp8, Thr11, Arg12, Lys15, Ala18, Val19, Tyr22, Leu23, Ser25, Ile26 | 0.12 |
| The other | Ser2, Asp3, Phe6, Asn9, Tyr10, Leu13, Arg14, Gln16, Met17, Lys20, Lys21, Asn24, Leu27, Asn28 | −1.40 |

A real split, and not a tidy one: Arg12 and Lys15 are charged and sit on the greasier half, while Phe6 and Met17 sit opposite. Published wheels of textbook helices look cleaner than most peptides do.

One more thing to watch on these drawings. Hydropathy values here come from the Kyte-Doolittle scale, but the filled circles do not: they mark the hydrophobic residue class, which includes tyrosine and tryptophan. On Kyte-Doolittle those two score −1.3 and −0.9, so a circle can be filled while its number is negative. The colours and the numbers are two different claims.

## The number under the wheel

Under each wheel is a mean hydrophobic moment. Eisenberg, Weiss and Terwilliger defined it in 1982 as the vector sum of the hydrophobicities of a helix's side chains, each vector pointing the way its side chain does, divided by the number of residues. A large value means the helix is amphipathic perpendicular to its axis.

The arithmetic matters when you compare records. Because it is a mean per residue, a short sequence has fewer vectors available to cancel one another out. Across the 23 records here with a recorded helix, the moments run from 0.08 for GLP-1 and GIP to 0.62 for neuromedin-B, which is ten residues long. VIP, at 28 residues, sits at 0.52. Neuromedin-B is not seven times as amphipathic as GLP-1; it is shorter.

Eisenberg's own use of the number was comparative: plotting mean moment against mean hydrophobicity separated transmembrane helices, helices from globular proteins, and helices thought to sit at the boundary between water and lipid. One number on its own classified nothing.

## When the wheel means nothing

The drawing assumes a helix, and the number under it assumes a value for every residue. Here are four cases where one of those fails, all visible on this site:

**No structure.** A wheel appears wherever a record says a helix is relevant and the chain has no more than 36 residues. That includes records with no experimental structure. It is then a hypothesis about a sequence, not a picture of a molecule.

**A different helix.** [Kisspeptin-10](/compounds/kisspeptin-10) has the second-highest moment of those 23 records, 0.59 over ten residues, behind neuromedin-B. But its structure holds a 3-10 helix, not an α-helix, and those turn about 3.1 residues per turn against 3.6. At 100° per residue the drawing is describing geometry the structure does not have.

**Part of a chain.** VIP's wheel covers all 28 residues; the structure records a helix from position 2 to 26 only. The ends are drawn on the same wheel as the middle, with no mark to say they are outside it.

**Residues with no value.** Kyte and Doolittle assigned values to the twenty standard residues. A bracketed residue has none here, so it is drawn on the wheel but left out of the moment:

> `H[Aib]EGTFTSDVSSYLEGQAAKEFIAWLVRGRG`
>
> That is [semaglutide](/compounds/semaglutide). Aib has no Kyte-Doolittle value in this dataset, so one residue in 31 contributes nothing to the number, and the moment is a mean over the 30 that remain. The gap is small here. It grows with every bracket in a sequence.

And even where a helix is real, it is rarely ideal. Barlow and Thornton surveyed 57 protein structures and found 291 α-helices, 71 3-10 helices and no π-helices; of 48 α-helices examined closely, only 15% were linear, while 58% were curved and 17% kinked. The wheel draws a straight, regular helix because it has to draw something.
