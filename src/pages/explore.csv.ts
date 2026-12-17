import type { APIRoute } from 'astro';
import { allCompounds } from '../lib/compounds';

// commerce:start
function cell(s: string): string {
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export const GET: APIRoute = async () => {
  const all = await allCompounds();
  const header = ['slug', 'name', 'price', 'availability'].join(',');
  const lines = all.map((c) => {
    const k = c.data.commerce?.market === 'research_use_only' ? c.data.commerce : undefined;
    return [c.id, c.data.name, k ? k.price.amount.toFixed(2) : '', k ? k.availability : ''].map(cell).join(',');
  });
  return new Response([header, ...lines].join('\n') + '\n', {
    headers: { 'Content-Type': 'text/csv; charset=utf-8' },
  });
};
// commerce:end
