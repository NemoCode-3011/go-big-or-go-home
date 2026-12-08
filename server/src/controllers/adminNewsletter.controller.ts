import type { Request, Response } from 'express';
import { z } from 'zod';
import {
  SUBSCRIBER_FILTERS,
  deleteSubscriber,
  findSubscribedEmails,
  findSubscriberCounts,
  findSubscribers,
  unsubscribe,
} from '../models/adminNewsletter.model';
import { logAdminAction } from '../models/audit.model';

const fail = (res: Response, status: number, code: string, message: string) =>
  res.status(status).json({ error: { code, message } });

const PAGE_SIZE = 50;

const listSchema = z.object({
  filter: z.enum(SUBSCRIBER_FILTERS).catch('subscribed'),
  q: z.string().trim().max(100).catch(''),
  page: z.coerce.number().int().min(1).catch(1),
});

export async function listSubscribers(req: Request, res: Response) {
  const { filter, q, page } = listSchema.parse(req.query);
  const [{ subscribers, total }, counts] = await Promise.all([
    findSubscribers({ filter, q, page, pageSize: PAGE_SIZE }),
    findSubscriberCounts(),
  ]);
  return res.json({ data: subscribers, meta: { page, pageSize: PAGE_SIZE, total, counts } });
}

// A spreadsheet treats a cell starting with = + - @ as a formula. The leading ' makes it plain text.
const csvCell = (value: string) => {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
};

export async function exportSubscribers(req: Request, res: Response) {
  const rows = await findSubscribedEmails();
  const lines = [
    'email,subscribed_at',
    ...rows.map((r) => `${csvCell(r.email)},${csvCell(r.subscribedAt.toISOString())}`),
  ];
  // Exporting personal data is worth a record of who did it
  await logAdminAction({ userId: req.user!.id, action: 'newsletter.exported', entityType: 'newsletter', entityId: 0, details: { count: rows.length } });

  const date = new Date().toISOString().slice(0, 10);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="gbgh-subscribers-${date}.csv"`);
  return res.send(`\uFEFF${lines.join('\r\n')}`); // the BOM makes Excel read it as UTF-8
}

const idOf = (value: unknown) => {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
};

export async function unsubscribeSubscriber(req: Request, res: Response) {
  const id = idOf(req.params.id);
  if (!id || !(await unsubscribe(id))) return fail(res, 404, 'NOT_FOUND', 'Subscriber not found, or already unsubscribed.');
  await logAdminAction({ userId: req.user!.id, action: 'newsletter.unsubscribed', entityType: 'subscriber', entityId: id });
  return res.json({ data: { status: 'unsubscribed' } });
}

export async function removeSubscriber(req: Request, res: Response) {
  const id = idOf(req.params.id);
  if (!id || !(await deleteSubscriber(id))) return fail(res, 404, 'NOT_FOUND', 'Subscriber not found.');
  await logAdminAction({ userId: req.user!.id, action: 'newsletter.deleted', entityType: 'subscriber', entityId: id });
  return res.status(204).end();
}