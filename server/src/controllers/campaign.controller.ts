import type { Request, Response } from 'express';
import { findLiveCampaign, type LiveCampaign } from '../models/campaign.model';

// Every page asks for this (the announcement bar), so it's cached like the homepage
let cache: { data: LiveCampaign | null; expires: number } | null = null;

export function clearCampaignCache() {
  cache = null;
}

export async function getLiveCampaign(_req: Request, res: Response) {
  if (!cache || cache.expires < Date.now()) {
    cache = { data: await findLiveCampaign(), expires: Date.now() + 60_000 };
  }
  return res.json({ data: cache.data });
}