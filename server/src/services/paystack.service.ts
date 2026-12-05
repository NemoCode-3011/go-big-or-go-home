import { env } from '../config/env';

const BASE_URL = 'https://api.paystack.co';

export class PaystackError extends Error {}

// Every Paystack response looks like { status: true/false, message, data }
async function paystack<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`, // the secret key never leaves the server
      'Content-Type': 'application/json',
    },
    signal: AbortSignal.timeout(15_000), // give up after 15s instead of hanging
  });
  const body = await res.json().catch(() => null);
  if (!res.ok || !body?.status) throw new PaystackError(body?.message ?? `Paystack error ${res.status}`);
  return body.data as T;
}

export function initializeTransaction(input: {
  email: string;
  amount: number; // smallest unit: kobo or cents
  currency: string;
  reference: string;
  callbackUrl: string;
  metadata: Record<string, unknown>;
}) {
  return paystack<{ authorization_url: string; reference: string }>('/transaction/initialize', {
    method: 'POST',
    body: JSON.stringify({
      email: input.email,
      amount: input.amount,
      currency: input.currency,
      reference: input.reference,
      callback_url: input.callbackUrl,
      metadata: input.metadata,
    }),
  });
}

export type PaystackTransaction = {
  id: number;
  status: string; // 'success' | 'failed' | 'abandoned' | 'reversed' | 'ongoing' | 'pending' | …
  amount: number;
  currency: string;
  gateway_response: string;
};

export function verifyTransaction(reference: string) {
  return paystack<PaystackTransaction>(`/transaction/verify/${encodeURIComponent(reference)}`);
}