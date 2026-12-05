import type { Request, Response } from 'express';
import {
  findCollectionProducts,
  findDeals,
  findHomeCategories,
  findTrending,
} from '../models/home.model';

type HomeData = {
  categories: Awaited<ReturnType<typeof findHomeCategories>>;
  trending: Record<'all' | 'playstation' | 'xbox' | 'nintendo' | 'pc', Awaited<ReturnType<typeof findTrending>>>;
  deals: Awaited<ReturnType<typeof findDeals>>;
  newArrivals: Awaited<ReturnType<typeof findCollectionProducts>>;
};

const CACHE_MS = 60_000;
let cache: { data: HomeData; expires: number } | null = null;

export async function getHome(_req: Request, res: Response) {
  if (!cache || cache.expires < Date.now()) {
    const [categories, all, playstation, xbox, nintendo, pc, deals, newArrivals] = await Promise.all([
      findHomeCategories(),
      findTrending(null),
      findTrending('playstation'),
      findTrending('xbox'),
      findTrending('nintendo'),
      findTrending('pc'),
      findDeals(),
      findCollectionProducts('new-releases'),
    ]);
    cache = {
      data: { categories, trending: { all, playstation, xbox, nintendo, pc }, deals, newArrivals },
      expires: Date.now() + CACHE_MS,
    };
  }
  res.json({ data: cache.data });
}