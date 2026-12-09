import { env } from '../config/env';

const BASE_URL = 'https://api.paystack.co';

export class PaystackError extends Error {}

// Every Paystack response looks like { status: true/false, message, data }
async function paystack<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${env.paystackSecretKey}`, // the secret key never leaves the server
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

export type PaystackRefund = { id: number; status: string; amount: number; currency: string };

// We send our own reference: Paystack refuses to reuse one, so a refund can't be sent twice
export function createRefund(input: {
  transaction: string; // the payment's reference
  amount: number;
  currency: string;
  reference: string;
  customerNote: string;
  merchantNote: string;
}) {
  return paystack<PaystackRefund>('/refund', {
    method: 'POST',
    body: JSON.stringify({
      transaction: input.transaction,
      amount: input.amount,
      currency: input.currency,
      reference: input.reference,
      customer_note: input.customerNote,
      merchant_note: input.merchantNote,
    }),
  });
}

export function fetchRefund(id: number) {
  return paystack<PaystackRefund & { refund_reference?: string; reference?: string }>(`/refund/${id}`);
}

// For refunds where we never saved Paystack's ID: find it by the reference we sent.
// Matched on our side as well, so a list of other refunds can never be mistaken for this one.
export async function findRefundByReference(reference: string) {
  const list = await paystack<(PaystackRefund & { refund_reference?: string; reference?: string })[]>(
    `/refund?reference=${encodeURIComponent(reference)}`,
  );
  return list.find((r) => r.refund_reference === reference || r.reference === reference) ?? null;
}