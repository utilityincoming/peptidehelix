import { changeList, type Compound } from './schema';

export type HistoryId = 'record-history' | 'site-history';
export const historyLabel = (id: HistoryId) => id === 'site-history' ? 'Site history' : 'Record history';
export const newestFirst = (changes: Compound['changes']) => [...changes].sort((a, b) => b.date.localeCompare(a.date));

const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
export const displayDate = (iso: string) => day.format(new Date(iso));

export const siteChanges = newestFirst(changeList.parse([
  { date: '2027-01-02', note: 'Compared the paper cited for every PDB entry with RCSB’s metadata and listed the differences on the literature page.' },
  { date: '2027-01-01', note: 'Added the taspoglutide receptor structure from PDB 7KI1 and rechecked unpublished PDB citations.' },
  { date: '2026-12-29', note: 'Added model and wheel links, length filters, citation exports, interaction counts and side-by-side citation coverage.' },
  { date: '2026-12-26', note: 'Lesson tables keep words whole on narrow phones, and tables in dark plates are readable in the light theme.' },
  { date: '2026-12-26', note: 'Linked record sections, the compare tool and the mass check to the lessons that explain them.' },
  { date: '2026-12-26', note: 'Published the eighth lesson, on reading a citation.' },
  { date: '2026-12-26', note: 'Published the seventh lesson, on comparing two peptides.' },
  { date: '2026-12-26', note: 'Published the sixth lesson, on checking a mass.' },
  { date: '2026-12-26', note: 'Corrected six records that printed a pI of 14.00: their charge never crosses zero, so they have none.' },
  { date: '2026-12-26', note: 'Published the fifth lesson, on reading a charge.' },
  { date: '2026-12-25', note: 'Published the fourth lesson, on reading a structure.' },
  { date: '2026-12-25', note: 'Published the third lesson, on reading a helical wheel.' },
  { date: '2026-12-25', note: 'Added kisspeptin-10, with its receptor structure and cited half-life.' },
  { date: '2026-12-25', note: 'Added the melanocortin family: alpha-MSH with melanotan II and bremelanotide.' },
  { date: '2026-12-25', note: 'Published the second lesson, on reading modifications.' },
  { date: '2026-12-24', note: 'Added sources that close gaps in the notes of eight GHRH and incretin records.' },
  { date: '2026-12-23', note: 'Added cited notes to every record on origin, modifications, pharmacology and status.' },
  { date: '2026-12-23', note: 'Added dated histories to the atlas records and published the first sequence lesson.' },
  { date: '2026-12-22', note: 'Added receptor targets and half-life evidence to the atlas where sources were available.' },
  { date: '2026-12-13', note: 'Added 34 peptide records from UniProt and eight precursor families.' },
]));
