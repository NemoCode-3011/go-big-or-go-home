import type { Request, Response } from 'express';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { z } from 'zod';
import { withTransaction } from '../database/db';
import {
  THEMES,
  findCampaign,
  findCampaignFormMeta,
  findCampaigns,
  insertCampaign,
  setCampaignActive,
  setCampaignImage,
  updateCampaign,
} from '../models/campaign.model';
import { logAdminAction } from '../models/audit.model';
import { deleteImages, putImage } from '../services/storage.service';
import { clearCampaignCache } from './campaign.controller';
import { clearHomeCache } from './home.controller';

const fail = (res: Response, status: number, code: string, message: string) =>
  res.status(status).json({ error: { code, message } });

// Anything that changes what shoppers see clears the store's caches
const refreshStore = () => {
  clearHomeCache();
  clearCampaignCache();
};

// Database refusals, turned into something staff can work on themselves
function dbProblem(res: Response, err: unknown) {
  const code = (err as { code?: string }).code;
  if (code === '23P01') return fail(res, 409, 'OVERLAP', 'Another switched-on campaign runs during those dates. Change the dates, or switch the other one off first.');
  if (code === '23503') return fail(res, 400, 'BAD_REFERENCE', 'That collection or discount code no longer exists.');
  return null;
}

const campaignSchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    eyebrow: z.string().trim().max(60),
    headline: z.string().trim().min(3).max(120),
    highlight: z.string().trim().max(60),
    subtext: z.string().trim().max(200),
    ctaLabel: z.string().trim().min(2).max(30),
    // Only pages on this site: a campaign can't send shoppers somewhere else
    ctaUrl: z.string().trim().max(200).refine(isOnSiteLink, 'The button link must be a page on this site, like /shop or /collections/black-friday-picks.'),
    announcement: z.string().trim().max(120),
    theme: z.enum(THEMES),
    collectionId: z.number().int().positive().nullable(),
    discountId: z.number().int().positive().nullable(),
    startsAt: z.iso.datetime(),
    endsAt: z.iso.datetime(),
    isActive: z.boolean(),
  })
  .refine((c) => new Date(c.endsAt) > new Date(c.startsAt), { message: 'The end has to be after the start.' })
  .refine((c) => !c.highlight || c.headline.includes(c.highlight), { message: 'The highlighted words have to appear in the headline exactly.' });

const firstIssue = (err: z.ZodError) => err.issues[0]?.message ?? 'Check the form and try again.';

export async function listCampaigns(_req: Request, res: Response) {
  return res.json({ data: await findCampaigns() });
}

export async function getCampaignFormMeta(_req: Request, res: Response) {
  return res.json({ data: await findCampaignFormMeta() });
}

export async function getCampaign(req: Request, res: Response) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return fail(res, 404, 'NOT_FOUND', 'Campaign not found.');
  const campaign = await findCampaign(id);
  if (!campaign) return fail(res, 404, 'NOT_FOUND', 'Campaign not found.');
  return res.json({ data: campaign });
}

function isOnSiteLink(value: string) {
  if (!value.startsWith('/') || value.includes('\\') || /[\u0000-\u001f\s]/.test(value)) return false;
  try {
    const base = 'https://store.invalid';
    return new URL(value, base).origin === base;
  } catch {
    return false;
  }
}

export async function createCampaign(req: Request, res: Response) {
  // A link is only allowed if it's a path on this site. Parsing it the way a browser would
// catches tricks like "/\evil.com" or "//evil.com", which look like paths but leave the site.
  const parsed = campaignSchema.safeParse(req.body);
  if (!parsed.success) return fail(res, 400, 'VALIDATION_ERROR', firstIssue(parsed.error));
  try {
    const id = await withTransaction(async (db) => {
      const newId = await insertCampaign(db, parsed.data);
      await logAdminAction({ userId: req.user!.id, action: 'campaign.created', entityType: 'campaign', entityId: newId, details: { name: parsed.data.name } }, db);
      return newId;
    });
    refreshStore();
    return res.status(201).json({ data: await findCampaign(id) });
  } catch (err) {
    const handled = dbProblem(res, err);
    if (handled) return handled;
    throw err;
  }
}

export async function editCampaign(req: Request, res: Response) {
  const id = Number(req.params.id);
  const parsed = campaignSchema.safeParse(req.body);
  if (!Number.isInteger(id) || !parsed.success) return fail(res, 400, 'VALIDATION_ERROR', parsed.success ? 'Invalid campaign.' : firstIssue(parsed.error));
  try {
    const found = await withTransaction(async (db) => {
      const ok = await updateCampaign(db, id, parsed.data);
      if (ok) await logAdminAction({ userId: req.user!.id, action: 'campaign.updated', entityType: 'campaign', entityId: id }, db);
      return ok;
    });
    if (!found) return fail(res, 404, 'NOT_FOUND', 'Campaign not found.');
    refreshStore();
    return res.json({ data: await findCampaign(id) });
  } catch (err) {
    const handled = dbProblem(res, err);
    if (handled) return handled;
    throw err;
  }
}

export async function toggleCampaign(req: Request, res: Response) {
  const id = Number(req.params.id);
  const isActive = req.body?.isActive;
  if (!Number.isInteger(id) || typeof isActive !== 'boolean') return fail(res, 400, 'VALIDATION_ERROR', 'Invalid request.');
  try {
    const found = await withTransaction(async (db) => {
      const ok = await setCampaignActive(db, id, isActive);
      if (ok) await logAdminAction({ userId: req.user!.id, action: isActive ? 'campaign.switched_on' : 'campaign.switched_off', entityType: 'campaign', entityId: id }, db);
      return ok;
    });
    if (!found) return fail(res, 404, 'NOT_FOUND', 'Campaign not found.');
    refreshStore();
    return res.json({ data: await findCampaign(id) });
  } catch (err) {
    const handled = dbProblem(res, err);
    if (handled) return handled;
    throw err;
  }
}

// Uses the same upload handling as product images (receiveImages), taking the first file
export async function uploadCampaignImage(req: Request, res: Response) {
  const id = Number(req.params.id);
  const file = (req.files as Express.Multer.File[] | undefined)?.[0];
  if (!file) return fail(res, 400, 'NO_IMAGES', 'Choose a JPG, PNG, WebP or AVIF image.');

  let buffer: Buffer;
  try {
    buffer = await sharp(file.buffer).rotate().resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
  } catch {
    return fail(res, 400, 'BAD_IMAGE', "That file isn't a readable image.");
  }

  const url = await putImage(`campaigns/${id}/${randomUUID()}.webp`, buffer);
  const result = await withTransaction((db) => setCampaignImage(db, id, url));
  if (!result.found) {
    await deleteImages([url]);
    return fail(res, 404, 'NOT_FOUND', 'Campaign not found.');
  }
  if (result.oldUrl) await deleteImages([result.oldUrl]);
  refreshStore();
  return res.json({ data: await findCampaign(id) });
}

export async function removeCampaignImage(req: Request, res: Response) {
  const id = Number(req.params.id);
  const result = await withTransaction((db) => setCampaignImage(db, id, null));
  if (!result.found) return fail(res, 404, 'NOT_FOUND', 'Campaign not found.');
  if (result.oldUrl) await deleteImages([result.oldUrl]);
  refreshStore();
  return res.json({ data: await findCampaign(id) });
}