---
title: Reading a structure
description: Learn to read the structure on a peptide record, what its label and method tell you, which residues have no coordinates, and what a model cannot show.
lesson: "04"
prereq: "03"
next: /compounds/oxyntomodulin
reading: 9 min
order: 4
objectives:
  - Tell the four structure labels apart.
  - Find which residues have no coordinates.
  - Check whether the model is the compound on the page.
  - Say what surrounded the peptide when it was measured.
readNext: "read the caveat beside its model, then open glucagon and compare which residues each structure covers."
questions:
  - question: One structure is reported at 2.3 Å and another at 3.7 Å. Which shows more of its peptide?
    key: "You can't tell from those numbers. Resolution describes the detail in the map, not how much of the chain was located. Oxyntomodulin's entry, at 2.3 Å, lacks ten residues. Glucagon's, at 3.7 Å, lacks none."
  - question: A record says "No structure available". Does the peptide have no shape?
    key: "The label doesn't say that. It says that this site has no experimental coordinates to show and publishes no prediction. That describes the evidence, not the molecule."
  - question: A model stops at residue 28 of 29. Is the compound 28 residues long?
    key: "Not on that evidence. Compare the model with the sequence and read the structure note. This is sermorelin's record: the compound has 29 residues, and the model shown is a different peptide, native GHRH, whose located part ends at 28."
sources:
  - citation: "Zhang X, Jiang Y, Belousoff MJ, Wootten D, Sexton PM. Cryo-EM structure of GCGR-Gs complex with oxyntomodulin. PDB entry 9N0E."
    doi: 10.2210/pdb9N0E/pdb
  - citation: "Qiao A, et al. Structural basis of Gs and Gi recognition by the human glucagon receptor. Science 2020;367:1346. The paper for PDB entry 6LMK."
    doi: 10.1126/science.aaz5346
  - citation: "Wlodawer A, Minor W, Dauter Z, Jaskolski M. Protein crystallography for non-crystallographers, or how to get the best (but not more) from published macromolecular structures. FEBS J 2008;275:1–21."
    doi: 10.1111/j.1742-4658.2007.06178.x
  - citation: "Steensgaard DB, Thomsen JK, Strauss H, Normann M, Ludvigsen S. Liraglutide. PDB entry 4APD."
    doi: 10.2210/pdb4APD/pdb
  - citation: "Zhao F, et al. Structural insights into multiplexed pharmacological actions of tirzepatide and peptide 20 at the GIP, GLP-1 or glucagon receptors. Nat Commun 2022;13:1057."
    doi: 10.1038/s41467-022-28683-0
  - citation: "Neidigh JW, Fesinmeyer RM, Prickett KS, Andersen NH. Exendin-4 and glucagon-like-peptide-1: NMR structural comparisons in the solution and micelle-associated states. Biochemistry 2001;40:13188–13200."
    doi: 10.1021/bi010902s
---

Lesson 03 ended on a hypothesis: a wheel shows what a sequence would look like as a helix. A structure is where you check it. But a structure has limits of its own, and the one shown here, for oxyntomodulin, stops ten residues before the peptide does.

## Start with the label

Every record states what kind of structure it has. There are four labels.

| Label | Records | What it tells you |
| --- | --- | --- |
| Experimental | 30 | Coordinates measured by experiment, with a PDB code |
| Predicted | 0 | A computed model, named with its method and confidence |
| Sequence only | 19 | No matching chain was verified in the PDB links of the precursor's UniProt entry |
| No structure available | 8 | This site has no experimental coordinates to show, and publishes no prediction |

The last two describe what this site could find and show, not the molecule. [Tesamorelin](/compounds/tesamorelin) reads "No structure available" because a search of the PDB by name found no entry. That doesn't mean the peptide has no shape.

## How it was measured

The 30 experimental structures here come from three methods.

| Method | Records | What to look for |
| --- | --- | --- |
| Cryo-electron microscopy | 18 | A resolution in ångströms, and what the peptide is bound to |
| Solution NMR | 8 | A set of models, and the solvent |
| X-ray diffraction | 4 | A resolution in ångströms, and what was crystallised |

For X-ray work, [a guide for non-crystallographers](https://doi.org/10.1111/j.1742-4658.2007.06178.x) describes resolution as the smallest distance between features you can tell apart in the map. Smaller is better, so 2 Å shows more detail than 4 Å. Cryo-EM entries quote a resolution too, and there as well a smaller number means a finer map.

NMR models have no resolution at all, as the same guide points out. What you get is a set. [The liraglutide entry](https://doi.org/10.2210/pdb4APD/pdb) holds 20 models, and this site shows the first of them.

## Count the residues that are there

Now the figure that opens this lesson. Chain P of [PDB 9N0E](https://doi.org/10.2210/pdb9N0E/pdb) is oxyntomodulin, all 37 residues of it. The entry has coordinates for His1 to Met27. It lists the other ten, Asn28 to Ala37, as residues that were not located in the experiment.

Those ten were in the sample. They are missing from the picture. The usual suspect is movement: when part of a chain takes many positions, its signal is smeared across all of them and can sink into the noise. The crystallography guide describes this for crystals. The oxyntomodulin entry gives no reason of its own, and it has no published paper yet.

This is common. In 12 of the 30 experimental records, the model has fewer residues than the sequence on the page. So count before you interpret. A short model is not a short peptide.

## Detail is not completeness

[Glucagon](/compounds/glucagon) makes the point, because its structure was measured on the same receptor.

| Peptide | PDB entry | Resolution | Residues with coordinates |
| --- | --- | --- | --- |
| Oxyntomodulin | 9N0E | 2.3 Å | 27 of 37 |
| Glucagon | 6LMK | 3.7 Å | 29 of 29 |

The finer map has the gap. [The glucagon structure](https://doi.org/10.1126/science.aaz5346) is less detailed and covers the whole peptide. Resolution is one number for a whole map. It doesn't tell you which residues were located.

## Is it the same molecule?

Next, compare the model with the compound on the page. Three records here give three different answers.

**All of it.** [Liraglutide](/compounds/liraglutide) has all 31 residues in its model, and the fatty acid on Lys26 as well.

**Missing a group.** [Tirzepatide](/compounds/tirzepatide) carries a fatty diacid on Lys20. Its model has the lysine and not the attachment. [The authors](https://doi.org/10.1038/s41467-022-28683-0) say that group was not resolved, and take this as a sign that it is highly flexible. The model also stops at residue 29 of 39.

**A different peptide.** [Sermorelin](/compounds/sermorelin) has no PDB entry of its own that a search could find. The record shows native GHRH instead, whose located residues, 1 to 28, match sermorelin's. Its Arg29 and C-terminal amide aren't in the model.

Each of these is written in the structure note on the record. Read the note before the picture.

## What was around it?

A structure records one set of conditions. Oxyntomodulin's was measured on the glucagon receptor with a G protein attached. It shows the bound peptide, and says nothing direct about the same chain loose in water.

The solvent counts too. [Exenatide](/compounds/exenatide)'s model was solved in 30% trifluoroethanol. [The paper behind it](https://doi.org/10.1021/bi010902s) reports that the compact fold near the C-terminus is fully populated in that solvent mixture and only partly populated in water. The same peptide on detergent micelles showed no such fold.

So "the structure of exenatide" is short for something longer: its structure in that solvent. The method line on a record tells you which one you are looking at.

## Worked example

Suppose you had only the model in 9N0E, with no title and no sequence. Which peptide is it? Here are the residues with coordinates.

`HSQGTFTSDYSKYLDSRRAQDFVQWLM`

Now the full sequences of two candidates, glucagon and then oxyntomodulin.

`HSQGTFTSDYSKYLDSRRAQDFVQWLMNT`

`HSQGTFTSDYSKYLDSRRAQDFVQWLMNTKRNRNNIA`

The 27 residues fit both. Everything that separates oxyntomodulin from glucagon is in the last eight, `KRNRNNIA`, and none of those has coordinates. The model alone can't tell you which hormone it is. The entry's sequence can.

That is the method for any structure: read the label, count the residues, compare the molecule, then ask what surrounded it.
