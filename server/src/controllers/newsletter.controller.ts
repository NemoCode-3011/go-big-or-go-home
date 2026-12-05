import type { Request, Response } from 'express';
import { z } from 'zod';
import { subscribe } from '../models/newsletter.model';

const schema = z.object({ email: z.string().trim().toLowerCase().pipe(z.email()) });

export async function joinNewsletter(req: Request, res: Response) {
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Enter a valid email address.' } });
    return;
  }
  await subscribe(parsed.data.email);
  // Same answer whether they were new or already on the list, so nobody can use this
  // form to check whether someone else's email is subscribed.
  res.json({ data: { subscribed: true } });
}