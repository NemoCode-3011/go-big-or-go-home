import type { Request, Response } from 'express';
import { findCollectionBySlug, findCollectionProducts } from '../models/home.model';

export async function getCollectionPage(req: Request, res: Response) {
  const slug = String(req.params.slug).slice(0, 100);
  const collection = await findCollectionBySlug(slug);
  if (!collection) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Collection not found.' } });

  // Published products only, in the order set in the admin
  const products = await findCollectionProducts(slug, 100);
  return res.json({ data: { collection, products } });
}