type Rate = { code: string; ngnPerUnit: number };

const EPSILON = 1e-9;

export function koboTo(rate: Rate, kobo: number, round: 'up' | 'down' = 'up'): number {
  if (rate.code === 'NGN') return kobo;
  const exact = kobo / rate.ngnPerUnit;
  const value = round === 'up' ? Math.ceil(exact - EPSILON) : Math.floor(exact + EPSILON);
  return value || 0; // Math.ceil(-tiny) gives -0, which shows up as "-$0.00"
}

const LOCALES: Record<string, string> = { NGN: 'en-NG', USD: 'en-US', GBP: 'en-GB' };
const formatters = new Map<string, Intl.NumberFormat>(); // build each formatter once, reuse it

export function formatMoney(minor: number, code: string): string {
  let formatter = formatters.get(code);
  if (!formatter) {
    const digits = code === 'NGN' ? 0 : 2;
    formatter = new Intl.NumberFormat(LOCALES[code] ?? 'en-US', {
      style: 'currency',
      currency: code,
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
    formatters.set(code, formatter);
  }
  return formatter.format(minor / 100 || 0); // never show "-0"
}

// Kept for places that are always in naira (e.g. the price filter)
export function formatNaira(kobo: number): string {
  return formatMoney(kobo, 'NGN');
}