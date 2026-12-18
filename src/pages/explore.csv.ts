import type { APIRoute } from 'astro';
import { allCompounds } from '../lib/compounds';

function cell(s: string): string {
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export const GET: APIRoute = async () => {
  const all = await allCompounds();
  const header = ['slug', 'name', 'class'].join(',');
  const lines = all.map((c) => [c.id, c.data.name, c.data.class].map(cell).join(','));
  return new Response([header, ...lines].join('\n') + '\n', {
    headers: { 'Content-Type': 'text/csv; charset=utf-8' },
  });
};
