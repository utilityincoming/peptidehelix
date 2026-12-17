import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import nodemailer from 'nodemailer';

export function outboxDir(): string {
  return process.env.OUTBOX_DIR ?? join(process.cwd(), 'var', 'outbox');
}

/** SMTP_URL when set; otherwise the message is written to the outbox directory. */
export async function sendMail(to: string, subject: string, text: string): Promise<void> {
  const url = process.env.SMTP_URL;
  if (!url) {
    const dir = outboxDir();
    mkdirSync(dir, { recursive: true });
    const name = `${Date.now()}-${to.replace(/[^a-z0-9]+/gi, '_')}.txt`;
    writeFileSync(join(dir, name), `To: ${to}\nSubject: ${subject}\n\n${text}\n`, 'utf8');
    return;
  }
  const transport = nodemailer.createTransport(url);
  await transport.sendMail({
    from: process.env.MAIL_FROM ?? 'orders@peptidehelix.com',
    to,
    subject,
    text,
  });
}
