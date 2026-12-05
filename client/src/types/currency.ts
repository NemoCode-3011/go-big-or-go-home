export type CurrencyCode = 'NGN' | 'USD' | 'GBP';

export type Currency = {
  code: CurrencyCode;
  name: string;
  symbol: string;
  ngnPerUnit: number;
  canCharge: boolean;
};