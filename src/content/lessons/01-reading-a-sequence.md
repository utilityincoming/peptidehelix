---
title: Reading a sequence
description: Learn to read a peptide sequence by class, direction and position, then work through the five residues of Met-enkephalin and check your answers.
description: Learn to read a peptide sequence by class, direction and position, interpret brackets, then work through the five residues of Met-enkephalin.
lesson: "01"
prereq: none
next: /compounds/met-enkephalin
reading: 9 min
order: 1
objectives:
  - Name the class of any residue from its letter.
  - Say why sequences run left to right, and what the numbers mean.
  - Read a bracketed position without guessing.
  - State three things a sequence cannot tell you.
readNext: "open it with the classes in mind and find the two glycines in the structure view. Then read the annotations: every position, its class, and what the fold does with it."
questions:
  - question: "`RPKPQQFFGLM` — how many positions are basic, and which?"
    key: "Two, at positions 1 and 3 — `R` and `K`. Both `P` residues are structural."
  - question: A sequence is 31 residues and its parent is 31 residues. How many brackets can it have, and what does a bracket at position 8 mean?
    key: Up to 31; a bracket at 8 means position 8 is a substitution, not an addition.
  - question: Why does GLP-1 (7-37) start at 7 and not 1?
    key: "It's numbered against the full GLP-1 sequence. Residue 7 of GLP-1 is residue 98 of human proglucagon."
sources:
  - citation: IUPAC–IUB Joint Commission on Biochemical Nomenclature. Nomenclature and symbolism for amino acids and peptides. Eur J Biochem 1984;138:9–37.
    doi: 10.1111/j.1432-1033.1984.tb07877.x
  - citation: Pauling L, Corey RB, Branson HR. The structure of proteins. PNAS 1951;37:205–211.
    doi: 10.1073/pnas.37.4.205
  - citation: Kyte J, Doolittle RF. A simple method for displaying the hydropathic character of a protein. J Mol Biol 1982;157:105–132.
    doi: 10.1016/0022-2836(82)90515-0
---

A peptide is a chain of amino acids written in one letter each. Reading that line is the first skill on this site and the one every other lesson assumes. This lesson takes about nine minutes and ends with you able to say what any position in any sequence is doing.

## Why the code exists

Twenty amino acids, one letter each. The shorthand is from the IUPAC–IUB convention of 1984, and it exists for the same reason chemical formulae do: a chain of 44 residues written in full is unreadable, and unreadable data doesn't get checked.

The letters are arbitrary and you will memorise them faster than you expect. What matters is not the alphabet but the classes. Every residue belongs to one of six, and the class is a clue to what the position does.

## One letter, twenty residues, six classes

This site tints every residue by class, everywhere, always. Learn the tints and you can read a sequence's shape before you read its meaning.

| Class | Letters | What the position does |
| --- | --- | --- |
| Hydrophobic | `A V I L M F W Y` | Packs into the interior, away from water |
| Polar | `S T N Q` | Bonds with water, sits at the surface |
| Acidic | `D E` | Carries a negative charge at neutral pH |
| Basic | `K R H` | Can carry a positive charge at neutral pH |
| Structural | `G P C` | Bends or constrains the backbone, or forms disulfide bonds |
| Non-standard | `Aib`, D-residues | Not one of the twenty; always bracketed |

`G` and `P` are the ones beginners underestimate. Glycine is the smallest residue and the most flexible — it can adopt shapes nothing else can, which is why it appears in tight turns. Proline's side chain loops back onto its own backbone nitrogen, so it constrains the backbone. Both are structural, both are load-bearing, and neither is filler.

Charges are not fixed. Acidic and basic letters describe behaviour at pH 7.4. Drop the pH far enough and the acidic residues lose their charge. This site computes net charge at pH 7.4. The isoelectric point (pI) is the pH at which the net charge is zero.

## Direction

Sequences are written N-terminus to C-terminus, left to right, because that is the order ribosomes build them. The first residue you read is the one that was laid down first.

The N-terminus carries the free amine, the C-terminus the free carboxyl. Both are reactive and both are commonly capped in real compounds — an amidated C-terminus (-NH2) is one of the most frequent modifications on this site. Amidation protects the C-terminus from carboxypeptidases. When you see a terminal annotation, it is telling you about stability, not decoration.

## Position

Every position is numbered from the N-terminus, starting at 1 for a sequence written in isolation.

Two conventions break that. First, fragments of a larger precursor can keep the precursor's numbering, which is why you'll see PDYN 207–223 rather than 1–17. Second, a shorter form can keep the numbering of the full peptide. GLP-1 (7-37) spans residues 7 through 37 of GLP-1 — residues 98 through 128 of [human proglucagon](https://www.uniprot.org/uniprotkb/P01275/entry).

Both conventions are in use on this site and both are stated on the plate. Position 26 means nothing until you know which numbering the plate is using. Check before you compare.

## Brackets and terminal marks

A bracketed residue is a substitution at that position, not an insertion.

> `H[Aib]EGTFTSDVSSYLEGQAAKEFIAWLVRGRG`
>
> Read that as: histidine, then a position that is not alanine but 2-aminoisobutyric acid, then glutamate. The bracket replaces, it doesn't add. A sequence written with brackets has the same length as its unbracketed parent — count and check, because that's how you catch a mis-transcription.

D-amino acids are marked the same way, `[D-Ala]`, because they're the same letter mirrored. The mirror matters: a D-residue can resist cleavage by proteases that expect the L form.

## What a sequence cannot tell you

Three things, and they're the three people most often assume:

1. **Shape.** `YGGFM` is five letters and it is not a line. It folds, and the fold decides what the side chains touch. The plate's structure section exists because the sequence doesn't carry this.
2. **Unannotated modifications.** Only the modifications someone has recorded are shown. A sequence with no brackets is not a sequence with no chemistry.
3. **Which residues face out.** Position tells you order, not orientation. The helical wheel exists to answer that, and it only works because the helix turns 3.6 residues at a time.

## Worked example

`YGGFM@1` — Met-enkephalin, five residues, plate 043.

Read it by class: `Y@1` hydrophobic, `G@2` structural, `G@3` structural, `F@4` hydrophobic, `M@5` hydrophobic. Three of five are hydrophobic. That count alone cannot tell you whether the peptide will prefer a membrane over bulk water.

Now count the glycines. Two, adjacent, at positions 2 and 3. Glycine pairs can form a flexible hinge, and a hinge in the middle of five residues means this peptide can fold back on itself rather than extend. That's a shape prediction from letters alone — and it's a prediction, which is why the plate also has an experimental structure from [PDB 1PLW](https://www.rcsb.org/structure/1PLW) rather than a guess.

Nothing in those five letters told you that Met-enkephalin [binds the delta receptor preferentially over mu](https://pubmed.ncbi.nlm.nih.gov/8624732/). That's pharmacology, and it comes later.
