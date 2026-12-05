export type Rate = { code: string; ngnPerUnit: number };

// A tiny margin so floating-point dust (100.00000000001) doesn't round up a whole cent
const EPSILON = 1e-9;

// Kobo → the smallest unit of another currency (cents for USD, pence for GBP).
export function koboTo(rate: Rate, kobo: number, round: 'up' | 'down' = 'up'): number {
  if (rate.code === 'NGN') return kobo;
  const exact = kobo / rate.ngnPerUnit;
  return round === 'up' ? Math.ceil(exact - EPSILON) : Math.floor(exact + EPSILON);
}

const LOCALES: Record<string, string> = { NGN: 'en-NG', USD: 'en-US', GBP: 'en-GB' };

// 76667 cents → "$766.67"; 110000000 kobo → "₦1,100,000"
export function formatMoney(minor: number, code: string): string {
  const digits = code === 'NGN' ? 0 : 2;
  return new Intl.NumberFormat(LOCALES[code] ?? 'en-US', {
    style: 'currency',
    currency: code,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(minor / 100);
}