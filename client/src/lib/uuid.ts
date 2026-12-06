// A random ID for things like checkout idempotency keys.
// crypto.randomUUID only exists on https:// or localhost pages, so when it's missing
// (e.g. testing from a phone on your Wi-Fi) we build the same kind of ID ourselves.
// crypto.getRandomValues works everywhere and is just as random.
export function uuid(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();

  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40; // mark it as a version 4 (random) UUID
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // and set the standard variant bits
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}