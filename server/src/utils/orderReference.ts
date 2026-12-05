import { randomInt } from 'node:crypto';

// No 0/O or 1/I/L, so references are easy to read out over the phone
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function newOrderReference(): string {
  let code = '';
  for (let i = 0; i < 6; i++) code += ALPHABET[randomInt(ALPHABET.length)];
  return `GBGH-${code}`;
}