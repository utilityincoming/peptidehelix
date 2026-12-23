import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { lessonSchema } from './lib/lessons';
import { compoundSchema, familySchema } from './lib/schema';

const compounds = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './src/content/compounds' }),
  schema: compoundSchema,
});

const families = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './src/content/families' }),
  schema: familySchema,
});

const lessons = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/lessons' }),
  schema: lessonSchema,
});

export const collections = { compounds, families, lessons };
