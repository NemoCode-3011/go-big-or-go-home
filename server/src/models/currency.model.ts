import { pool } from '../database/db';

export type Currency = {
  code: string;
  name: string;
  symbol: string;
  ngnPerUnit: number;
  canCharge: boolean;
};

const COLUMNS = `code, name, symbol, ngn_per_unit AS "ngnPerUnit", can_charge AS "canCharge"`;

export async function listActiveCurrencies(): Promise<Currency[]> {
  const { rows } = await pool.query<Currency>(
    `SELECT ${COLUMNS} FROM currencies WHERE is_active ORDER BY display_order`,
  );
  return rows;
}

export async function findCurrency(code: string): Promise<Currency | null> {
  const { rows } = await pool.query<Currency>(
    `SELECT ${COLUMNS} FROM currencies WHERE code = $1 AND is_active`,
    [code],
  );
  return rows[0] ?? null;
}