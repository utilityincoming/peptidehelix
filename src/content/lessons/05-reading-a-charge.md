---
title: Reading a charge
description: Learn to read net charge and pI on a peptide record, follow the curve that joins them, and spot the cases where the printed number means less than it seems.
lesson: "05"
prereq: "04"
next: /compounds/alpha-msh
reading: 9 min
order: 5
objectives:
  - Name the groups on a peptide that carry charge.
  - Read a net charge at any pH off the curve.
  - Say what pI tells you, and what it doesn't.
  - Say why some peptides have no pI.
readNext: "find pH 7.4 on its charge curve, then follow the line down to where it crosses zero."
questions:
  - question: Two peptides both have a pI near 10. Do they carry the same charge at pH 7.4?
    key: "Not necessarily. Alpha-MSH and PACAP-27 both sit at about 10, and their computed charges at pH 7.4 are 1.03 and 3.58. pI says where the curve crosses zero, not how high it is anywhere else."
  - question: A peptide has no Asp, Glu, Cys or Tyr, and its C-terminus is an amide. What will its pI look like here?
    key: "None. With no group that can turn negative, the curve never crosses zero, so there is no pI to find."
  - question: One tool gives a peptide's pI as 8.4 and another gives 8.9. Has one of them made a mistake?
    key: "Not on that evidence. Tools use different pKa tables, and half a pH unit is within what that alone can do. Check which table each one names."
sources:
  - citation: "Bjellqvist B, et al. The focusing positions of polypeptides in immobilized pH gradients can be predicted from their amino acid sequences. Electrophoresis 1993;14:1023–1031."
    doi: 10.1002/elps.11501401163
  - citation: "Bjellqvist B, Basse B, Olsen E, Celis JE. Reference points for comparisons of two-dimensional maps of proteins from different human cell types defined in a pH scale where isoelectric points correlate with polypeptide compositions. Electrophoresis 1994;15:529–539."
    doi: 10.1002/elps.1150150171
  - citation: "Thurlkill RL, Grimsley GR, Scholtz JM, Pace CN. pK values of the ionizable groups of proteins. Protein Sci 2006;15:1214–1218."
    doi: 10.1110/ps.051840806
  - citation: "Grimsley GR, Scholtz JM, Pace CN. A summary of the measured pK values of the ionizable groups in folded proteins. Protein Sci 2009;18:247–251."
    doi: 10.1002/pro.19
  - citation: "Kozlowski LP. IPC – Isoelectric Point Calculator. Biol Direct 2016;11:55."
    doi: 10.1186/s13062-016-0159-9
---

Lesson 02 compared two net charges and warned that one of them left something out. This lesson takes the number apart. The curve shown here is the computed charge of alpha-MSH, a peptide of 13 residues, at every pH from 0 to 14.

## Which groups count

Most of a peptide carries no charge. Seven side chains can, and so can the two ends of the chain. Each has a pKa, the pH at which half the molecules have the group charged and half don't.

| Group | pKa used here | When charged |
| --- | --- | --- |
| Arg, `R` | 12.0 | Positive |
| Lys, `K` | 10.0 | Positive |
| N-terminus | 7.5 | Positive |
| His, `H` | 5.98 | Positive |
| C-terminus | 3.55 | Negative |
| Asp, `D` | 4.05 | Negative |
| Glu, `E` | 4.45 | Negative |
| Cys, `C` | 9.0 | Negative |
| Tyr, `Y` | 10.0 | Negative |

The two values for the ends are defaults. Some end residues have their own.

Below its pKa a positive group is mostly charged, and above it mostly not. Negative groups work the other way round. At pH 7.4 that makes `R`, `K`, `D` and `E` close to fully charged. Histidine has mostly lost its charge, keeping about 0.04 of one on average.

Net charge is the sum. It comes out as a fraction because it is an average over many molecules, not the charge on any single one.

## Reading the curve

Each record charts its net charge against pH. Follow the curve from left to right and it only ever falls. At low pH the positive groups are charged and the negative ones aren't. As the pH rises, the negative groups switch on and the positive ones switch off.

The curve drops steeply near the pKa of a group the peptide has, and flattens where there is none. A flat stretch means the charge barely depends on pH there. A steep one means a small change in pH matters.

## pI is one point on it

The isoelectric point, pI, is the pH where the curve crosses zero. It is a pH, not a charge, and it says nothing about the height of the curve anywhere else.

| Peptide | pI | Net charge at pH 7.4 |
| --- | --- | --- |
| [Bremelanotide](/compounds/bremelanotide) | 8.99 | 0.04 |
| [Alpha-MSH](/compounds/alpha-msh) | 9.99 | 1.03 |
| [Oxyntomodulin](/compounds/oxyntomodulin) | 9.98 | 2.59 |
| [PACAP-27](/compounds/pacap-27) | 10.00 | 3.58 |

The last three have almost the same pI, and very different charges. Bremelanotide is the odd one: its pI is well above 7.4, yet it is almost neutral there. Its curve runs along the zero line for more than two pH units before it crosses.

What pI does give you is the sign. Below its pI a peptide is positive, and above it negative.

## The ends count too

In a long protein the two ends are a small share of the charge. In a short peptide they can be most of it, so check whether they are free.

An amide at the C-terminus removes a negative charge. [Exenatide](/compounds/exenatide) has one, and its computed charge at pH 7.4 is −2.41. With a free acid there instead it would be −3.40.

An acetyl group on the N-terminus removes a positive one. The size of that change depends on the residue, because the N-terminal pKa sits close to 7.4.

[Bjellqvist and colleagues](https://doi.org/10.1002/elps.1150150171) ran into this with whole proteins. They warned that a sequence alone can't be assumed to be enough to calculate a pI, because of later modifications, and named blocked N-termini in particular.

## When there is no pI

[Neuromedin-B](/compounds/neuromedin-b) has "None" where the pI should be. So do five other records here. Nothing is missing from them. They have no pI to give.

Look at its letters:

`GNLWATGHFM`

There is no `D`, `E`, `C` or `Y`, and the C-terminus is an amide. Nothing in it can turn negative. The curve sinks towards zero and never crosses. This site used to search up to pH 14 and print the place where it stopped, so treat a pI of exactly 14.00 with suspicion wherever you see one. The computed charge at pH 7.4, 0.59, is still worth reading.

## Three things the number leaves out

**Attached groups.** The model counts the peptide's own groups. [Semaglutide](/compounds/semaglutide) is given −2.40, but its attached chain has acid groups that aren't counted. The note under its property table says so.

**The choice of table.** This site uses [the set published by Bjellqvist](https://doi.org/10.1002/elps.11501401163), which was tested on unfolded proteins. Other sets differ. [One measured in short model peptides](https://doi.org/10.1110/ps.051840806) puts histidine at 6.54 and the N-terminus at 8.00. Use those two values for neuromedin-B and its charge at pH 7.4 goes from 0.59 to 0.92, with no change to the molecule.

**The neighbours.** Real pKa values shift with what is nearby. [A survey of folded proteins](https://doi.org/10.1002/pro.19) found histidine averaging 6.6 with a spread of 1.0, and cysteine averaging 6.8 with a spread of 2.7. The calculation gives every histidine the same value.

So how far off is a computed pI? [A benchmark of pKa sets](https://doi.org/10.1186/s13062-016-0159-9) tested this one against measured peptides. Its typical error was 0.67 pH units, against 0.25 for the best set, although it ranked near the top for whole proteins. The second decimal on a peptide's pI is arithmetic, not precision.

## Worked example

Add up alpha-MSH at pH 7.4.

`SYSMEHFRWGKPV`

Start with the ends. The record lists an acetyl group on Ser1 and an amide on Val13, so neither end counts. Now the side chains.

| Group | Charge at pH 7.4 |
| --- | --- |
| Tyr2 | 0.00 |
| Glu5 | −1.00 |
| His6 | +0.04 |
| Arg8 | +1.00 |
| Lys11 | +1.00 |
| Sum | 1.03 |

Each row is rounded separately, so the last digit can be off by one. Two positives and one negative leave about one positive charge.

Now forget to check the ends. With both free, the same letters give 0.29, and the pI falls from 9.99 to 8.33. The letters didn't change. The Modifications table did.

That is the method for any charge: list the groups, check the ends, find pH 7.4 on the curve, then ask what the model left out.
