import type { Request, Response } from 'express';
import { findActiveCategories } from '../models/category.model';

export async function listCategories(_req: Request, res: Response) {
  const categories = await findActiveCategories();
  res.json({ data: categories });
}