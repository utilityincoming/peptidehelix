import type { APIRoute } from 'astro';
import { allCompounds, allFamilies } from '../lib/compounds';
import { llmsFullTxt } from '../lib/seo/llms';

export const GET: APIRoute = async () =>
  new Response(llmsFullTxt(await allCompounds(), await allFamilies()), { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
