---
title: Checking a mass
description: Learn to check a peptide's mass. Pick average or monoisotopic, turn a peak into a mass, read a small mismatch, and know what a match can't prove.
lesson: "06"
prereq: "05"
next: /compounds/exenatide
reading: 9 min
order: 6
objectives:
  - Tell an average mass from a monoisotopic one, and compare like with like.
  - Turn the peaks of a charged peptide back into its mass.
  - Read a small mismatch as a list of candidates, not an answer.
  - Name three differences a mass can't show.
readNext: "compare its average and monoisotopic masses, then find the amide in its Modifications table."
questions:
  - question: A paper gives exenatide's mass as 4184.03, and this site's average mass is 4186.57. Is the paper describing a different molecule?
    key: "Not on that evidence. 4184.03 is exenatide's monoisotopic mass. Compare it with the monoisotopic figure on the record and the two agree."
  - question: Two neighbouring peaks of one peptide sit at 1047.65 and 838.32. How many charges does the first one carry?
    key: "Four. Take a proton from the lower peak, which leaves 837.31, and divide by the gap between the peaks, 209.33. The answer is 4.00."
  - question: A measured mass matches the expected one to the second decimal. Is the sequence confirmed?
    key: "No. The atoms match. The same residues in another order, a leucine in place of an isoleucine, or a D residue in place of an L one would all give the same number."
sources:
  - citation: "Smith R, Mathis AD, Ventura D, Prince JT. Proteomics, lipidomics, metabolomics: a mass spectrometry tutorial from a computer scientist's point of view. BMC Bioinformatics 2014;15(Suppl 7):S9."
    doi: 10.1186/1471-2105-15-S7-S9
  - citation: "Lermyte F, et al. MIND: a double-linear model to accurately determine monoisotopic precursor mass in high-resolution top-down proteomics. Anal Chem 2019;91:10310–10319."
    doi: 10.1021/acs.analchem.9b02682
  - citation: "Fenn JB, Mann M, Meng CK, Wong SF, Whitehouse CM. Electrospray ionization for mass spectrometry of large biomolecules. Science 1989;246:64–71."
    doi: 10.1126/science.2675315
  - citation: "Creasy DM, Cottrell JS. Unimod: protein modifications for mass spectrometry. Proteomics 2004;4:1534–1536."
    doi: 10.1002/pmic.200300744
  - citation: "Maibom-Thomsen S, Heissel S, Mørtz E, Højrup P, Bunkenborg J. Discrimination of isoleucine and leucine by dimethylation-assisted MS3. Anal Chem 2018;90:9055–9059."
    doi: 10.1021/acs.analchem.8b01375
  - citation: "Jeanne Dit Fouque K, et al. Fast and effective ion mobility-mass spectrometry separation of D-amino-acid-containing peptides. Anal Chem 2017;89:11787–11794."
    doi: 10.1021/acs.analchem.7b03401
---

Lesson 02 built a mass up, one change at a time. This lesson runs the other way: someone gives you a number, and you work out which molecules it fits. The figure shows where exenatide, a peptide of 39 residues, would appear in a mass spectrum. It is one molecule with one mass, in five places.

## One molecule, two masses

Every record prints two masses, in daltons (Da). Neither is wrong.

Atoms come in heavier and lighter isotopes. [About one carbon atom in a hundred](https://ciaaw.org/carbon.htm) is carbon-13, which is heavier than the usual carbon-12. A real sample is a mixture of slightly lighter and slightly heavier copies of the same molecule, and it shows up as [a cluster of peaks, not one](https://doi.org/10.1186/1471-2105-15-S7-S9).

**Monoisotopic mass** is the mass of the copy with no heavy isotopes.

**Average mass** is the mean over the whole mixture.

The gap between them tends to grow with size.

| Peptide | Average | Mono-isotopic | Gap |
| --- | --- | --- | --- |
| [Leu-enkephalin](/compounds/leu-enkephalin) | 555.62 | 555.27 | 0.35 |
| [Exenatide](/compounds/exenatide) | 4186.57 | 4184.03 | 2.54 |
| [Tesamorelin](/compounds/tesamorelin) | 5135.78 | 5132.72 | 3.06 |

So the first question about any reported mass is which kind it is. Set a monoisotopic number against an average one and exenatide looks more than two daltons wrong when nothing is.

Average mass has a second weakness. It depends on the isotope mixture, and [it can vary for natural and technical reasons](https://doi.org/10.1021/acs.analchem.9b02682). Its later decimals deserve less trust than they seem to ask for.

## From a peak back to a mass

A mass spectrometer doesn't weigh a molecule directly. It measures m/z, the mass of a charged particle divided by its number of charges. A peptide often gets its charge by picking up protons, and each one adds 1.007 to the mass as well.

That gives exenatide a different position for each number of protons: 4187.58 with one, 2094.29 with two, 1396.53 with three. A peak at 1396.53 is not a fragment or a smaller peptide. It is the whole molecule carrying three charges.

To undo it, multiply by the charge and take the protons away:

3 × 1396.53 − 3 × 1.007 = 4186.57

You need the charge to do that, and the peaks give it to you. In an electrospray spectrum, [neighbouring peaks in the series differ by one charge](https://doi.org/10.1126/science.2675315). Take two neighbours. Subtract a proton from the lower one, then divide by the gap between them. The result is the charge on the higher one.

Settle the charge this way before you look at the expected mass. The [mass check](/mass-check) tool can guess it, but it ranks charges by how well they fit the sequence you typed. That makes it a poor judge of whether the sequence is right.

## Reading a small mismatch

When the kinds match and the charge is settled, whatever is left over is a clue. Common changes have known sizes. These are average masses, given as reported minus expected, and [Unimod](https://doi.org/10.1002/pmic.200300744) is a public database of many more.

| Change that fits | Difference (Da) |
| --- | --- |
| A free acid where an amide was expected | +0.98 |
| One Asn or Gln whose amide has become an acid (deamidation) | +0.98 |
| One oxygen gained (oxidation) | +16.00 |
| Sodium in place of a hydrogen | +21.98 |
| One water lost | −18.02 |
| One glycine missing | −57.05 |

Look at the first two rows. They are the same change in atoms, an NH swapped for an O, at different places in the molecule. The mass can't separate them.

A mismatch gives you candidates. It never gives you a verdict.

Try it: here is [exenatide checked against 4187.55](/mass-check?seq=HGEGTFTSDLSKQMEEEAVRLFIEWLKNGGPSSGAPPPS&mass=4187.55&amide=1). The tool puts both explanations level at the top, and it's right to. Exenatide has a C-terminal amide, and it has an `N` and a `Q`.

The tool always lists something, even when nothing fits. Read the "Within tolerance" column before you read the explanation.

## How close is close enough

There is no single answer. It depends on the instrument, on the kind of mass and on the size of the peptide. The tool starts with a tolerance of 0.5, which for exenatide is about 119 parts per million.

What you can do is ask which mistakes a tolerance would let through. At 1.0, a free acid passes for an amide. So does something far stranger. [Liraglutide](/compounds/liraglutide) and [teduglutide](/compounds/teduglutide) have different sequences and different formulas, and their average masses are 3751.20 and 3752.08. They are 0.88 apart.

A tolerance is only useful if it is smaller than the difference you care about.

## What a match can't show

A mass counts atoms. Anything that keeps the same atoms keeps the same mass.

| Swap | Difference in average mass (Da) |
| --- | --- |
| The same residues in another order | 0 |
| `L` for `I` | 0 |
| A D residue for its L form | 0 |
| `GG` for `N` | 0 |
| `K` for `Q` | 0.04 |

These aren't curiosities. Telling leucine from isoleucine takes [extra chemistry and further rounds of fragmentation](https://doi.org/10.1021/acs.analchem.8b01375). Swapping an L residue for its D form [changes neither the mass of the peptide nor the masses of its fragments](https://doi.org/10.1021/acs.analchem.7b03401), so standard methods miss it.

A match also says nothing about what else is in the sample. It tells you that something with the right atoms is there.

## Worked example

You expect [melanotan II](/compounds/melanotan-ii), average mass 1024.18. The spectrum has neighbouring peaks at 1026.17 and 513.59. Does it fit?

1. **Find the charge.** Take a proton from the lower peak: 512.58. The gap between the peaks is also 512.58. The charge on the higher peak is 1.
2. **Find the mass.** 1026.17 − 1.007 = 1025.16.
3. **Compare.** That is 0.98 more than expected, and both numbers are average masses.
4. **List what fits.** A free acid at the C-terminus does, and so does deamidation. But deamidation needs an `N` or a `Q`.

Check the letters:

`[Nle]DHFRWK`

There is neither. That leaves the C-terminal amide, which the record lists. A free acid there would fit.

That molecule has a record of its own. [Bremelanotide](/compounds/bremelanotide) has the same seven residues, ending in a free acid instead of an amide, and its average mass is 1025.16.

The mass has narrowed the question, not closed it. Both records contain a D residue, and this number would be the same without it.

That is the method for any reported mass: match the kinds, settle the charge, size the mismatch, then ask what else would give the same number.
