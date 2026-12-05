import type { Request, Response } from 'express';
import { listActiveCurrencies } from '../models/currency.model';

export async function getCurrencies(_req: Request, res: Response) {
  res.json({ data: await listActiveCurrencies() });
}