import type { Request, Response } from 'express';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { env } from '../config/env';
import { markWebhookProcessed, saveWebhookEvent } from '../models/webhook.model';
import { handleSuccessfulCharge } from '../services/checkout.service';
import { refundExists } from '../models/refund.model';
import { syncRefund } from '../services/refund.service';

export async function paystackWebhook(req: Request, res: Response) {
  // 1. Check seal: Paystack signs the RAW body with our secret key (HMAC SHA-512).
  //    We compute the same signature; if they don't match, it's not from Paystack.
  const raw = req.body as Buffer;
  const received = req.get('x-paystack-signature') ?? '';
  const expected = createHmac('sha512', env.paystackSecretKey).update(raw).digest('hex');

  const valid =
    received.length === expected.length && timingSafeEqual(Buffer.from(received), Buffer.from(expected));
  if (!valid) {
    res.sendStatus(401);
    return;
  }

  const event = JSON.parse(raw.toString('utf8'));

  // 2. Store it once. Paystack retries until it gets a 200, so duplicates are normal.
  const d = event.data ?? {};
  const key = `${event.event}:${d.id ?? d.refund_reference ?? d.reference ?? d.transaction_reference}`;
  const eventId = await saveWebhookEvent(event.event, key, event);

  // 3. Reply straight away. Paystack only needs to know we got it.
  res.sendStatus(200);
  if (eventId === null) return; // a retry of something we already have

  // 4. Do the work after replying
  try {
    if (event.event === 'charge.success' && event.data?.reference) {
      await handleSuccessfulCharge(event.data.reference);
    }
        // Refund updates: find which of our refunds it is, then ask Paystack for the real status
    if (typeof event.event === 'string' && event.event.startsWith('refund.')) {
      for (const candidate of [d.refund_reference, d.reference]) {
        if (typeof candidate === 'string' && (await refundExists(candidate))) {
          await syncRefund(candidate);
          break;
        }
      }
    }
    await markWebhookProcessed(eventId);
  } catch (err) {
    console.error('Webhook processing failed:', err);
    await markWebhookProcessed(eventId, String(err)); // the reconciliation job is the backup
  }
}