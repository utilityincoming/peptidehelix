---
title: Reading a citation
description: Learn to check where a number came from. Follow a citation to its source, see what the site does and doesn't verify, and read a known gap as a finding.
lesson: "08"
prereq: "07"
next: /compounds/glp-2
reading: 9 min
order: 8
objectives:
  - Say what each kind of identifier opens, and what it can support.
  - Tell a well-formed citation from a correct one.
  - Follow a claim back to the place it was measured.
  - Read a known gap, and settle one with arithmetic.
readNext: "open reference 1, find residues 146 to 178, and compare them with the sequence on the page."
questions:
  - question: A record says "Citation integrity, pass". Does that mean its values are right?
    key: "No. It means every stated value has a citation, and each one is well formed and links to the identifier it prints. The build doesn't open the source, so it can't tell you what the source says."
  - question: Paper A says a peptide binds more tightly than another, and cites paper B. Is paper A a source for that?
    key: "Not a primary one. Paper A repeats the claim. Open paper B and look for the measurement. If B cites someone else, keep going."
  - question: A record has no half-life, and its known gaps say none was found. What have you learned?
    key: "That someone looked, and the sources they read gave no value. You haven't learned that the half-life is short, long or unknown to everyone."
sources:
  - citation: "Jergas H, Baethge C. Quotation accuracy in medical journal articles: a systematic review and meta-analysis. PeerJ 2015;3:e1364."
    doi: 10.7717/peerj.1364
  - citation: "Greenberg SA. How citation distortions create unfounded authority: analysis of a citation network. BMJ 2009;339:b2680."
    doi: 10.1136/bmj.b2680
  - citation: "Pickford P, et al. Signalling, trafficking and glucoregulatory properties of glucagon-like peptide-1 receptor agonists exendin-4 and lixisenatide. Br J Pharmacol 2020;177:3905–3923."
    doi: 10.1111/bph.15134
  - citation: "Tang C, et al. Discovery of lixisenatide analogues as long-acting hypoglycemic agents using novel peptide half-life extension technology based on mycophenolic acid. RSC Adv 2020;10:12089–12104."
    doi: 10.1039/d0ra01002b
---

Seven lessons have taught you to read what a record says. This one is about why you should believe it, and when you shouldn't. The figure shows the first reference on the GLP-2 record: what it is cited for, what it points to, and what was read there.

## What the identifier opens

A citation on this site is a link with a name and a number. The kind of number tells you what you'll find, and what it can support.

| Identifier | What it opens |
| --- | --- |
| UniProt accession | A protein entry. Good for a natural sequence, and for where a peptide sits in its precursor. |
| PubChem CID | A compound entry. Good for a formula and a mass. Its lists of names come from many contributors. |
| PDB ID | An experimental structure. Good for what was in the experiment and which residues were located. |
| PMID | A paper's entry on PubMed. You often see only the abstract. |
| DOI | The paper itself, on the publisher's site. It may not be free to read. |
| FDA label | The approved text for one product. |

The small numbers on a record match its References list. Each entry there says what it is cited for. For the chemistry it often adds a note of what was read, so you can compare it with the source yourself. Receptor and half-life entries link to the source without a note.

## Cited is not the same as correct

Each record shows a line reading "Citation integrity". It is easy to read too much into it.

The build checks that every stated value has a citation, that the identifier has the right form, and that the link opens that same identifier. It recomputes each cited formula too. What it doesn't do is open the source. [The methodology page](/methodology) says so, and prints what each rule catches.

So the check finds a missing or mistyped citation. It can't find one that is tidy and wrong. Someone has to read the source, and people make mistakes.

Those mistakes aren't rare. [A review of 28 studies](https://doi.org/10.7717/peerj.1364) looked at how well medical papers quote their own sources. It estimated that about 25% of quotations contain an error, and that about 12% contain a major one.

## Follow it to the measurement

Papers repeat each other. A claim can pass through several before it reaches you, and only one of them did the experiment.

[Lixisenatide](/compounds/lixisenatide) shows how this goes. It is an analog of exendin-4, and two papers from 2020 disagree about how tightly it binds the GLP-1 receptor.

- [One paper](https://doi.org/10.1111/bph.15134) compared the two peptides directly and found equal binding.
- [The other](https://doi.org/10.1039/d0ra01002b) says lixisenatide binds 4-fold more tightly. It didn't test that. It cites an earlier paper.

Open [that earlier paper](https://doi.org/10.1111/dom.12121) and its abstract describes a clinical trial, not a binding experiment. The measurement, if there is one, is further back still.

That doesn't prove the figure wrong. It means you haven't reached its source yet. The record uses the direct comparison and lists the disagreement under Known gaps.

This can happen to a whole field. [A study of one belief about a muscle disease](https://doi.org/10.1136/bmj.b2680) traced 675 citations through 242 papers. It found the belief spread by papers with no data on it, and guesses that turned into facts through citation alone.

## Reading a gap

When a value can't be cited, this site leaves it out and says so under Known gaps. Gaps come in three kinds, and they mean different things.

- **Nothing was found.** [Melanotan II](/compounds/melanotan-ii) has no half-life. The paper cited says the value was determined, but its abstract doesn't give it. The full paper might.
- **Sources disagree.** Lixisenatide's binding is one. The gap names both sources and says which the record follows.
- **There was a choice.** [GLP-2](/compounds/glp-2)'s half-life is the one measured in volunteers. The gap adds that the same paper reports 8.0 hours in plasma outside the body.

A gap is a finding. It tells you where someone looked and what they didn't find, which a blank cell or a confident guess never does.

## Worked example

How long is human GLP-2? The record says 33 residues.

`HADGSFSDEMNTILDNLAARDFINWLIQTKITD`

1. **Open the source.** Reference 1 is [UniProt P01275](https://www.uniprot.org/uniprotkb/P01275/entry), the precursor. It places GLP-2 at residues 146 to 178. Count both ends and that is 33.
2. **Open the second source.** [PubChem CID 71300624](https://pubchem.ncbi.nlm.nih.gov/compound/71300624) also calls it "Proglucagon (126-158)". That is 33 residues again, with different numbers. UniProt counts from the start of a 20-residue signal peptide, and 146 minus 20 is 126. The two agree.
3. **Read the gap.** The same PubChem entry lists names for a longer peptide, ending in `KITDR`. That would be 34 residues, and it doesn't agree.
4. **Do the arithmetic.** PubChem gives the formula C165H254N44O55S and a mass of 3766.1. The 33 letters above come to 3766.11. Add the extra arginine and you get 3922.29.

So the formula in the entry belongs to the 33-residue peptide, and the longer names don't fit the entry they're listed in. UniProt offers a clue to where they came from: the next residue in the precursor is an arginine. None of these sources explains it, so that part stays a guess.

You didn't have to trust the record. You checked it with two links and one sum.

That is the method for any value: open the source, find the words or the number, ask whether it was measured there, then read the gap.
