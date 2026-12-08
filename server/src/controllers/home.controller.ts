import type { Request, Response } from 'express';
import { findCollectionProducts, findDeals, findHomeCategories, findTrending } from '../models/home.model';
import { findLiveCampaign } from '../models/campaign.model';

type HomeData = {
  categories: Awaited<ReturnType<typeof findHomeCategories>>;
  trending: Record<'all' | 'playstation' | 'xbox' | 'nintendo' | 'pc', Awaited<ReturnType<typeof findTrending>>>;
  deals: Awaited<ReturnType<typeof findDeals>>;
  newArrivals: Awaited<ReturnType<typeof findCollectionProducts>>;
  campaign: Awaited<ReturnType<typeof findLiveCampaign>>;
  campaignProducts: Awaited<ReturnType<typeof findCollectionProducts>>;
};

const CACHE_MS = 60_000;
let cache: { data: HomeData; expires: number } | null = null;

// Admin changes that affect the homepage call this, so they show up straight away
export function clearHomeCache() {
  cache = null;
}

export async function getHome(_req: Request, res: Response) {
  if (!cache || cache.expires < Date.now()) {
    const campaign = await findLiveCampaign();
    const [categories, all, playstation, xbox, nintendo, pc, deals, newArrivals, campaignProducts] = await Promise.all([
      findHomeCategories(),
      findTrending(null),
      findTrending('playstation'),
      findTrending('xbox'),
      findTrending('nintendo'),
      findTrending('pc'),
      findDeals(),
      findCollectionProducts('new-releases'),
      campaign?.collectionSlug ? findCollectionProducts(campaign.collectionSlug) : Promise.resolve([]),
    ]);
    cache = {
      data: { categories, trending: { all, playstation, xbox, nintendo, pc }, deals, newArrivals, campaign, campaignProducts },
      expires: Date.now() + CACHE_MS,
    };
  }
  return res.json({ data: cache.data });
}