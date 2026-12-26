---
title: Comparing two peptides
description: Learn to compare two peptides fairly. Line up the letters, ask what a percentage was divided by, and check two numbers were measured the same way.
lesson: "07"
prereq: "06"
next: /compounds/glucagon
reading: 9 min
order: 7
objectives:
  - Match positions between two records that number their residues differently.
  - Say what a percent identity was divided by.
  - Find the differences a percentage leaves out.
  - Decide whether two half-lives can be compared at all.
readNext: "put it next to GLP-1 in the compare tool, then swap which one is the reference and watch the percentage change."
questions:
  - question: PACAP-27 is the first 27 residues of PACAP-38. Are they 100% identical, or 71%?
    key: "Both, depending on the reference. All 27 residues match. Divide by PACAP-27's 27 residues and you get 100%. Divide by PACAP-38's 38 and you get 71%."
  - question: Two short peptides come out 45% identical. Are they related?
    key: "The percentage can't tell you. Substance P and BPC-157 reach 45% with five matching letters. Look for a source that says where each one comes from."
  - question: One record gives a half-life of 12.8 minutes in human plasma, in vitro. Another gives 2.4 hours, measured in people. Can you rank them?
    key: "No. The first was measured in plasma outside the body and the second in people. They answer different questions, so look for one study that measured both peptides."
sources:
  - citation: "Raghava GPS, Barton GJ. Quantification of the variation in percentage identity for protein sequence alignments. BMC Bioinformatics 2006;7:415."
    doi: 10.1186/1471-2105-7-415
  - citation: "Pearson WR. An introduction to sequence similarity (\"homology\") searching. Curr Protoc Bioinformatics 2013;Chapter 3:3.1.1–3.1.8."
    doi: 10.1002/0471250953.bi0301s42
  - citation: "Sebokova E, et al. Taspoglutide, an analog of human glucagon-like peptide-1 with enhanced stability and in vivo potency. Endocrinology 2010;151:2474–2482."
    doi: 10.1210/en.2009-1459
  - citation: "Novo Nordisk. Liraglutide prescribing information. FDA label, on DailyMed."
    dailymed: 5a9ef4ea-c76a-4d34-a604-27c5b505f5a4
  - citation: "Novo Nordisk. Semaglutide prescribing information (Ozempic, Rybelsus). FDA label, on DailyMed."
    dailymed: 27f15fac-7d98-4114-a2ec-92494a91da98
---

The earlier lessons each read one thing on one record. Comparing two records uses all of them, and adds a new way to go wrong: two numbers can sit side by side without being comparable. The figure lines up GLP-1 with glucagon, two peptides [cut from the same precursor](https://www.uniprot.org/uniprotkb/P01275/entry).

## Line up the letters first

Look at the numbers in the figure. GLP-1 starts at 7 and glucagon starts at 1, so position 8 of one sits opposite position 2 of the other. Both numberings are right. Each follows its own convention.

So never match positions by number until you know the two records share a numbering. On this site an analog keeps its parent's numbers. [Liraglutide](/compounds/liraglutide) and [semaglutide](/compounds/semaglutide) both come from GLP-1, and position 26 means the same place in each.

When two peptides don't share a numbering, a program has to line them up. The [compare tool](/compare) does this by giving points for matching letters and taking points away for mismatches and gaps. The result is a calculation, not a finding. Other settings can give another alignment, and the page says which method each row used.

## What the percentage was divided by

Fourteen positions match in the figure. The tool turns that into a percent identity by dividing by the length of the reference, the peptide you choose first.

| Reference | Compared with | Identity |
| --- | --- | --- |
| GLP-1 | Glucagon | 14 of 31, 45% |
| Glucagon | GLP-1 | 14 of 29, 48% |
| PACAP-27 | PACAP-38 | 27 of 27, 100% |
| PACAP-38 | PACAP-27 | 27 of 38, 71% |

Nothing about the molecules changed between the rows of a pair. Only the reference did.

Other sources divide by other things: the shorter sequence, or only the positions that line up. [There is no standard method, and papers rarely say which they used](https://doi.org/10.1186/1471-2105-7-415). A percentage without its method can't be set against another percentage.

## Short peptides match by accident

Now compare two peptides that no source here connects: [substance P](/compounds/substance-p) and [BPC-157](/compounds/bpc-157). The tool finds five matching letters. With substance P as the reference, that is five out of 11, or 45%.

That is the same figure GLP-1 and glucagon get.

Nothing is broken. With only a few letters to place, and gaps allowed, some will fall into line. [A review of sequence searching](https://doi.org/10.1002/0471250953.bi0301s42) says a common rule of thumb takes more than 30% identity over the full length as a sign of common ancestry, and warns that much higher values turn up by chance in short alignments.

Short length exaggerates differences too. [Met-enkephalin](/compounds/met-enkephalin) and [leu-enkephalin](/compounds/leu-enkephalin) differ at one residue and come out 80% identical. Liraglutide differs from GLP-1 at one residue and comes out 97%.

So a percentage describes two strings of letters. For a shared origin, look for a source. GLP-1 and glucagon have one: the precursor's own database entry.

## What the letters leave out

Identity counts letters, and lesson 02 showed how much letters can hide.

- [Bremelanotide](/compounds/bremelanotide) and [melanotan II](/compounds/melanotan-ii) are 100% identical. One ends in a free acid and the other in an amide.
- [CJC-1295](/compounds/cjc-1295) and [GHRH](/compounds/ghrh) count as a match at position 2. Both read `A`, but in CJC-1295 it is the mirror-image form.

The tool lists these differences in other places, under Modifications and Termini. Read those rows before you trust the percentage.

## Same row, same question

The compare table puts two values in one row. That doesn't mean they answer the same question. Ask this first.

| Row | Before you compare |
| --- | --- |
| Mass | Are both average, or both monoisotopic? |
| Net charge | Do both peptides have attached groups the model leaves out? |
| Structure | Is each one experimental or predicted, and is it the whole compound? |
| Half-life | What was measured, and where? |

Half-life is the row that misleads most easily. [Taspoglutide](/compounds/taspoglutide)'s record gives 9.8 hours, and [GLP-1](/compounds/glp-1)'s gives 1.5 to 2 minutes. That looks like a gap of roughly 300 times or more.

But the 9.8 hours was measured in plasma outside the body. The [paper it comes from](https://doi.org/10.1210/en.2009-1459) tested a form of GLP-1 in the same assay and got 50 minutes. Measured side by side, the gap is about 12 times.

Whenever you can, compare two values from one study. When you can't, say what each one is and stop there.

"Not recorded" needs care as well. Bremelanotide has a half-life on its record and melanotan II doesn't. That means this site has no source for one. It doesn't mean the value is zero, or short, or the same.

## Worked example

Compare liraglutide with semaglutide. You can [open the pair in the tool](/compare?ids=liraglutide,semaglutide) and follow along.

`HAEGTFTSDVSSYLEGQAAKEFIAWLVRGRG`

`H[Aib]EGTFTSDVSSYLEGQAAKEFIAWLVRGRG`

1. **Numbering.** Both come from GLP-1 and start at 7, so positions match by number.
2. **Letters.** One differs, at position 8. That is 30 out of 31, or 97%.
3. **Masses.** The averages are 3751.20 and 4113.58, a difference of 362.38. Swapping alanine for Aib adds only 14.03. The letters don't explain the rest.
4. **Modifications.** Both carry a group on Lys26, but not the same one. Liraglutide has a C16 fatty acid on a short spacer. Semaglutide has a C18 fatty diacid on a longer one. That is the missing 348.35.
5. **Charge.** Both show −2.40 at pH 7.4. The match says less than it seems, because the model doesn't count the acid groups on either attachment.
6. **Half-life.** The labels give [about 13 hours](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=5a9ef4ea-c76a-4d34-a604-27c5b505f5a4) for liraglutide and [about one week](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=27f15fac-7d98-4114-a2ec-92494a91da98) for semaglutide, the second in people with type 2 diabetes. These come from separate documents, so quote both and don't work out a ratio.

The percentage said 97%. The real difference was in the rows below it.

That is the method for any pair: line up the letters, ask what the percentage was divided by, read the modifications, then check that each row asks both peptides the same question.
