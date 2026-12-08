import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { compoundSchema, familySchema } from './lib/schema';

const compounds = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './src/content/compounds' }),
  schema: compoundSchema,
});

const families = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './src/content/families' }),
  schema: familySchema,
});

export const collections = { compounds, families };
