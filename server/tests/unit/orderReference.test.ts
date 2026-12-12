import { describe, expect, it } from 'vitest';
import { newOrderReference } from '../../src/utils/orderReference';

describe('order references', () => {
  it('look like GBGH- plus six readable characters', () => {
    for (let i = 0; i < 500; i++) {
      // No 0, O, 1, I or L, so they can be read out over the phone without confusion
      expect(newOrderReference()).toMatch(/^GBGH-[A-HJKMNP-Z2-9]{6}$/);
    }
  });
});
