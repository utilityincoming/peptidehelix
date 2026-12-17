import { dispatch } from '../src/lib/payments/node-handler';

interface NodeReq {
  method?: string;
  url?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
  [Symbol.asyncIterator]?: () => AsyncIterator<Buffer | string>;
}
interface NodeRes {
  statusCode: number;
  setHeader(name: string, value: string): void;
  end(body: string): void;
}

async function rawBody(req: NodeReq): Promise<string> {
  if (typeof req.body === 'string') return req.body;
  if (req.body !== undefined && req.body !== null) return JSON.stringify(req.body);
  if (!req[Symbol.asyncIterator]) return '';
  const chunks: Buffer[] = [];
  for await (const chunk of req as AsyncIterable<Buffer | string>) chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  return Buffer.concat(chunks).toString('utf8');
}

/** Single HTTP entry. Stripe is not imported here. */
export default async function handler(req: NodeReq, res: NodeRes): Promise<void> {
  const host = String(req.headers['x-forwarded-host'] ?? req.headers.host ?? 'peptidehelix.com').split(',')[0].trim();
  const proto = String(req.headers['x-forwarded-proto'] ?? 'https').split(',')[0].trim();
  const url = new URL(req.url ?? '/', `${proto}://${host}`);
  const out = await dispatch({
    method: req.method ?? 'GET',
    path: url.pathname,
    query: url.searchParams,
    body: await rawBody(req),
    origin: `${proto}://${host}`,
  });
  res.statusCode = out.status;
  res.setHeader('content-type', out.type);
  res.end(out.body);
}
