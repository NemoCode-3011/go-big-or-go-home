import { afterEach, describe, expect, it, vi } from 'vitest';
import { signOrderToken, verifyOrderToken } from '../../src/utils/orderToken';

describe('signed order links', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('opens the order it was made for', () => {
    const token = signOrderToken('GBGH-ABC234');
    expect(verifyOrderToken(token, 'GBGH-ABC234')).toBe(true);
  });

  it("doesn't open a different order", () => {
    const token = signOrderToken('GBGH-ABC234');
    expect(verifyOrderToken(token, 'GBGH-XYZ789')).toBe(false);
  });

  it('stops working after two hours', () => {
    vi.useFakeTimers();
    const token = signOrderToken('GBGH-ABC234');

    vi.advanceTimersByTime(2 * 60 * 60 * 1000 - 1000); // just under two hours
    expect(verifyOrderToken(token, 'GBGH-ABC234')).toBe(true);

    vi.advanceTimersByTime(2000); // just over
    expect(verifyOrderToken(token, 'GBGH-ABC234')).toBe(false);
  });

  it("can't be stretched by editing the expiry time", () => {
    const [ref, expires, signature] = signOrderToken('GBGH-ABC234').split('.');
    const forged = `${ref}.${Number(expires) + 86_400_000}.${signature}`;
    expect(verifyOrderToken(forged, 'GBGH-ABC234')).toBe(false);
  });

  it('rejects a tampered signature', () => {
    const token = signOrderToken('GBGH-ABC234');
    const tampered = token.slice(0, -2) + (token.endsWith('AA') ? 'BB' : 'AA');
    expect(verifyOrderToken(tampered, 'GBGH-ABC234')).toBe(false);
  });

  it('rejects junk without throwing', () => {
    expect(verifyOrderToken('', 'GBGH-ABC234')).toBe(false);
    expect(verifyOrderToken('not-a-token', 'GBGH-ABC234')).toBe(false);
    expect(verifyOrderToken('a.b.c.d', 'GBGH-ABC234')).toBe(false);
  });
});
