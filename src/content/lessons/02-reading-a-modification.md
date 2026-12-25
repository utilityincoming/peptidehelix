---
title: Reading a modification
description: Learn how a changed residue, an attached group or a capped end appears in a peptide record, then account for semaglutide's mass one change at a time.
lesson: "02"
prereq: "01"
next: /compounds/semaglutide
reading: 8 min
order: 2
objectives:
  - Tell which changes show in the letters and which don't.
  - Name the parent a modification is measured from.
  - Account for a mass, one change at a time.
  - Spot when a structure file is missing part of the molecule.
readNext: "find the three changes in its Modifications table, then read the structure note and see which of them the crystal structure leaves out."
questions:
  - question: Liraglutide's letters differ from GLP-1 (7-37) at one position. Its record lists two modifications. Where is the other one?
    key: "On the side chain of Lys26, which carries a fatty acid through a glutamic acid spacer. The letter there is still `K`, so only the Modifications table shows it."
  - question: A measured mass is about one dalton lower than the letters predict. Which change from this lesson fits?
    key: "A C-terminal amide. Swapping -OH for -NH2 takes away about one dalton. It fits, but a mass alone doesn't prove it."
  - question: Two records both list a change at position 8. What do you check before comparing them?
    key: The parent and the numbering. Position 8 in GLP-1 numbering is the second residue of the chain, not the eighth.
sources:
  - citation: Novo Nordisk. Semaglutide prescribing information (Ozempic, Rybelsus). FDA label, on DailyMed.
    dailymed: 27f15fac-7d98-4114-a2ec-92494a91da98
  - citation: Lau J, et al. J Med Chem 2015;58:7370–7380. The paper describing semaglutide.
    doi: 10.1021/acs.jmedchem.5b00726
  - citation: Mentlein R, Gallwitz B, Schmidt WE. Dipeptidyl-peptidase IV hydrolyses gastric inhibitory polypeptide, glucagon-like peptide-1(7-36)amide, peptide histidine methionine and is responsible for their degradation in human serum. Eur J Biochem 1993;214:829–835.
    doi: 10.1111/j.1432-1033.1993.tb17986.x
  - citation: Knudsen LB, Lau J. The discovery and development of liraglutide and semaglutide. Front Endocrinol 2019;10:155.
    doi: 10.3389/fendo.2019.00155
---

Lesson 01 ended with a warning: a sequence with no brackets is not a sequence with no chemistry. This lesson is about the chemistry the letters leave out. It ends with you adding up semaglutide's mass from its parent and three changes.

## Changed from what?

A modification is a difference, so it needs something to differ from. That something is the parent. For semaglutide the parent is GLP-1 (7-37), and "Arg34" means that position 34 holds arginine where the parent has lysine.

The record names the parent under "Derived from". Find it first. The same peptide can look heavily or lightly changed depending on what you compare it with.

The numbering comes from the parent too. GLP-1 (7-37) starts at 7, so position 8 is the second residue in the chain.

## Five changes, and what the letters show

| Change | In the letters | Example on this site |
| --- | --- | --- |
| Standard residue swapped | A different letter, no bracket | `R` for `K` at position 34 of [semaglutide](/compounds/semaglutide) |
| Non-standard residue swapped in | A bracket | `[Aib]` at position 8 of semaglutide |
| Group attached to a side chain | Nothing | The fatty diacid on Lys26 of semaglutide |
| End capped | Nothing | The C-terminal amide of [GHRH](/compounds/ghrh) |
| Residues removed | Fewer letters | [Sermorelin](/compounds/sermorelin), 29 of GHRH's 44 residues |

Two of the five leave no trace in the letters. A swap to a standard residue is nearly as easy to miss: the new letter looks like any other until you line it up with the parent.

Mirror-image residues need the same care. Lesson 01 showed the `[D-Ala]` notation, but not every record uses it. The [CJC-1295 record](/compounds/cjc-1295) writes a plain `A` at position 2 and records the D form in its Modifications table.

So the habit is simple. Read the letters, then read the table.

## What a change does to the mass

Every change adds or removes atoms, and atoms have mass. These are the average-mass steps from GLP-1 (7-37) to semaglutide, calculated from the formulas in the two records. Each figure is rounded separately, so a last digit can be off by one.

| Step | Change in mass (Da) | Running total (Da) |
| --- | --- | --- |
| Parent, GLP-1 (7-37) | — | 3355.67 |
| Ala8 to Aib | +14.03 | 3369.69 |
| Lys34 to Arg | +28.01 | 3397.71 |
| Side chain on Lys26 | +715.87 | 4113.58 |

The [FDA label](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=27f15fac-7d98-4114-a2ec-92494a91da98) gives 4113.58 g/mol for semaglutide. The total matches.

Look at the sizes. Aib is alanine with one more CH2, so that step is small. The attached side chain accounts for nearly all of the difference, and it is the one change the letters don't show.

The sum has a limit. A matching mass says the right atoms are present. It doesn't say where they are attached.

## What a change does to the charge

A free lysine side chain can carry a positive charge. In semaglutide the amine on Lys26 is tied up in an amide bond, so it no longer does. The arginine at 34 replaces one basic residue with another, so that swap barely matters at pH 7.4.

This site's computed net charge at pH 7.4 goes from −1.41 for GLP-1 (7-37) to −2.40 for semaglutide. That is one positive charge lost.

The real molecule should be more negative still. The attached chain carries acid groups of its own, and this site's charge model leaves them out. The note under semaglutide's property table says so. When a modified peptide has a computed charge, check what the model counted.

## Why someone made it

The letters can't tell you why a change was made. A source can, and the three changes in semaglutide have three different reasons.

1. **Position 8.** The enzyme DPP-4 removes two residues at a time from chains whose second residue is alanine or proline. GLP-1 has alanine there, and [DPP-4 cuts it](https://pubmed.ncbi.nlm.nih.gov/8100523/). The [FDA label](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=27f15fac-7d98-4114-a2ec-92494a91da98) says position 8 is modified to stabilise the peptide against that enzyme.
2. **Position 26.** The same label says the spacer and fatty diacid on Lys26 make binding to albumin, a blood protein, easier.
3. **Position 34.** This one is about manufacture. The label says the change ensures that only one fatty diacid attaches. With lysine gone from 34, Lys26 is the only lysine left. [A review by two Novo Nordisk scientists](https://doi.org/10.3389/fendo.2019.00155) says the swap gave an analog whose chain could be made recombinantly, with the fatty acid attached afterwards.

The third is the useful surprise. A change can be there to make the chemistry work, and say nothing about how the finished molecule behaves.

## What the structure may leave out

A structure file holds what was crystallised and what could be seen, which may not be the whole compound. [PDB 4ZGM](https://www.rcsb.org/structure/4ZGM) is the structure shown for semaglutide, and it contains the backbone only. The Lys26 side chain, the largest change of the three, isn't in it.

Residues 7 to 9 weren't located in the crystal either, so the bracketed Aib at position 8 is missing from the model as well. Of the three changes, only Arg34 is there to look at.

## Worked example

Take the letters of parent and analog, one above the other.

`HAEGTFTSDVSSYLEGQAAKEFIAWLVKGRG`

`H[Aib]EGTFTSDVSSYLEGQAAKEFIAWLVRGRG`

Count first. Both have 31 residues, so nothing was added or removed. Now compare. The second residue changed from `A` to `[Aib]`. That is position 8, because this numbering starts at 7. The 28th changed from `K` to `R`, which is position 34.

The letters give you two changes. The mass says there is more: those two swaps reach 3397.71, and the label says 4113.58. About 716 is still unexplained. The Modifications table supplies the rest, a fatty diacid on a lysine that still reads `K`. [The paper describing semaglutide](https://doi.org/10.1021/acs.jmedchem.5b00726) lists the same three changes: Aib8, Arg34 and a group on Lys26.

That is the method for any modified peptide: name the parent, compare the letters, check the mass, then look up whatever is left over.
