import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { compoundSchema } from './lib/schema';

const compounds = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './src/content/compounds' }),
  schema: compoundSchema,
});

export const collections = { compounds };
