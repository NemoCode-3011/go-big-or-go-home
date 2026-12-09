import { createHmac, timingSafeEqual } from 'node:crypto';
import { env } from '../config/env';

const TTL_MS = 2 * 60 * 60 * 1000; // two hours is long enough to sort

// "GBGH-7K3Q9X.1765300000000.<signature>": the order, when it expires, and our seal on both
export function signOrderToken(reference: string) {
  const payload = `${reference}.${Date.now() + TTL_MS}`;
  const signature = createHmac('sha256', env.orderTokenSecret).update(payload).digest('base64url');
  return `${payload}.${signature}`;
}

export function verifyOrderToken(token: string, reference: string) {
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  const [ref, expires, signature] = parts;
  if (ref !== reference || Number(expires) < Date.now()) return false;

  const expected = createHmac('sha256', env.orderTokenSecret).update(`${ref}.${expires}`).digest('base64url');
  return signature.length === expected.length && timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
}