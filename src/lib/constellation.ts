import { literature } from './literature';
import { timelineEntries, type TimelineMember } from './timeline';

/** Keep records, deposits and articles separate. No node stands for an experiment. */
export function constellation(members: TimelineMember[]) {
  const entries = timelineEntries(members);
  const papers = literature();
  const unlisted = entries.filter(e => !e.publication);
  // Put siblings together so the only joins in the drawing are real ones.
  const groups = papers.map(paper => ({
    paper, entries: paper.ids.map(id => entries.find(e => e.id === id)!),
  })).sort((a, b) => b.entries.length - a.entries.length || a.paper.year - b.paper.year);
  const paths = [
    ...groups.filter(g => g.entries.length > 1),
    ...unlisted.map(entry => ({ paper: null, entries: [entry] })),
    ...groups.filter(g => g.entries.length === 1),
  ];
  // Records stay alphabetical on the left. Order the middle column by citation,
  // allocating space for all records even if several use a single deposit.
  const ordered = [...members].sort((a, b) => a.name.localeCompare(b.name, 'en'));
  let track = 0;
  const branches = paths.map(({ paper, entries: deposits }) => {
    const nodes = deposits.map(entry => {
      const records = entry.members.map(member => ({ ...member, y: 10 + 14 * ordered.indexOf(member) }));
      const y = 10 + 14 * (track + (records.length - 1) / 2);
      track += records.length;
      return { ...entry, records, y };
    });
    const y = (nodes[0].y + nodes[nodes.length - 1].y) / 2;
    return { paper, nodes, y, ids: nodes.map(n => n.id) };
  });
  return { entries, papers, unlisted, branches, height: 6 + track * 14 };
}
