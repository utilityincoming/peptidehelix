import { z } from 'zod';

const text = z.string().trim().min(1);
const number = z.string().regex(/^\d{2}$/);
const source = z.strictObject({
  citation: text,
  doi: z.string().regex(/^10\.\d{4,9}\/\S+$/).optional(),
  pmid: z.string().regex(/^\d+$/).optional(),
  /** Set ID of an FDA label on DailyMed. */
  dailymed: z.uuid().optional(),
});
export type Source = z.infer<typeof source>;

const slot = z.strictObject({ lesson: number, order: z.number().int().positive() });
const lesson = slot.extend({
  title: text,
  description: text,
  prereq: text,
  next: text,
  reading: text,
  objectives: z.array(text).min(1),
  readNext: text,
  questions: z.array(z.strictObject({ question: text, key: text })).min(1),
  sources: z.array(source).min(1),
}).refine(data => data.lesson !== '01' || data.sources.length === 3, {
  path: ['sources'], message: 'Lesson 01 requires all three citations.',
});

export type Lesson = z.infer<typeof lesson>;
// A reserved number is a syllabus entry only. It cannot supply a page body or links.
export const lessonSchema = z.union([lesson, slot.extend({ reserved: z.literal(true) })]);
type Entry = { id: string; data: z.infer<typeof lessonSchema> };
export function published<T extends Entry>(entries: T[]) {
  return entries.filter((e): e is T & { data: Lesson } => !('reserved' in e.data));
}

export function resolveLessons<T extends Entry, P extends { id: string; data: { plate?: number } }>(
  entries: T[], plates: P[],
) {
  const pages = published(entries);
  const numbers = new Set(entries.map(e => e.data.lesson));
  if (numbers.size !== entries.length) throw new Error('Duplicate lesson number');
  return pages.map(entry => {
    const { id, data } = entry;
    const prereq = pages.find(e => e.id === data.prereq || e.data.lesson === data.prereq);
    if (data.prereq !== 'none' && (!prereq || prereq.id === id)) {
      throw new Error(`${id}: invalid prereq "${data.prereq}"`);
    }
    const next = plates.find(p => `/compounds/${p.id}` === data.next);
    if (!next?.data.plate) throw new Error(`${id}: unresolved next "${data.next}"`);
    return { entry, prereq: prereq && { id: prereq.id, lesson: prereq.data.lesson }, next };
  });
}
