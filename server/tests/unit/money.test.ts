import { describe, expect, it } from 'vitest';
import { formatMoney, koboTo } from '../../src/utils/money';

// A made-up rate that's easy to check by hand: ₦1,500 to the dollar
const USD = { code: 'USD', ngnPerUnit: 1500 };

describe('converting kobo to other currencies', () => {
  it('leaves naira alone', () => {
    expect(koboTo({ code: 'NGN', ngnPerUnit: 1 }, 123_456)).toBe(123_456);
  });

  it('converts an exact amount without rounding', () => {
    expect(koboTo(USD, 150_000)).toBe(100); // ₦1,500 = $1.00
  });

  it('rounds up by default, so the store never undercharges', () => {
    expect(koboTo(USD, 150_001)).toBe(101);
  });

  it('can round down when asked', () => {
    expect(koboTo(USD, 150_001, 'down')).toBe(100);
  });

  it("doesn't round up a whole cent because of floating-point dust", () => {
    // 0.3 / 0.1 is 2.9999999999999996 in floating point; the result must still be exact
    expect(koboTo({ code: 'USD', ngnPerUnit: 0.1 }, 0.3)).toBe(3);
  });
});

describe('formatting prices', () => {
  it('shows naira without decimals', () => {
    expect(formatMoney(110_000_000, 'NGN')).toBe('₦1,100,000');
  });

  it('shows dollars and pounds with two decimals', () => {
    expect(formatMoney(76_667, 'USD')).toBe('$766.67');
    expect(formatMoney(1_999, 'GBP')).toBe('£19.99');
  });
});
