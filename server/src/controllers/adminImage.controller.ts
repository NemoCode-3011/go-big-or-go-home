import type { NextFunction, Request, Response } from 'express';
import { randomUUID } from 'node:crypto';
import multer from 'multer';
import sharp from 'sharp';
import { z } from 'zod';
import { withTransaction } from '../database/db';
import { addImages, findProductImages, lockProductForImages, removeImage, reorderImages, setImageAlt } from '../models/adminImage.model';
import { logAdminAction } from '../models/audit.model';
import { deleteImages, putImage } from '../services/storage.service';

const fail = (res: Response, status: number, code: string, message: string) =>
  res.status(status).json({ error: { code, message } });

const MAX_IMAGES = 12;
const ACCEPTED = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif']);


const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024, files: 10 },
  fileFilter: (_req, file, cb) => cb(null, ACCEPTED.has(file.mimetype)),
});

// Runs multer, turning its errors into messages a person can act on
export function receiveImages(req: Request, res: Response, next: NextFunction) {
  upload.array('images', 10)(req, res, (err: unknown) => {
    if (err instanceof multer.MulterError) {
      return fail(res, 400, 'UPLOAD_ERROR', err.code === 'LIMIT_FILE_SIZE' ? 'Each image must be under 8 MB.' : 'Upload up to 10 images at a time.');
    }
    if (err) return next(err);
    next();
  });
}

export async function listProductImages(req: Request, res: Response) {
  res.json({ data: await findProductImages(Number(req.params.id)) });
}

export async function uploadImages(req: Request, res: Response) {
  const productId = Number(req.params.id);
  const files = (req.files as Express.Multer.File[] | undefined) ?? [];
  if (!files.length) return fail(res, 400, 'NO_IMAGES', 'Choose JPG, PNG, WebP or AVIF images.');

  // Quick check before resizing and uploading
  const product = await withTransaction((db) => lockProductForImages(db, productId));
  if (!product) return fail(res, 404, 'NOT_FOUND', 'Product not found.');
  if (product.count + files.length > MAX_IMAGES) {
    return fail(res, 400, 'TOO_MANY', `A product can have up to ${MAX_IMAGES} images. It has ${product.count} already.`);
  }

  // Resize everything first, so one bad file stops the upload before anything is stored.
  // rotate() with no arguments turns phone photos the right way up.
  let processed: Buffer[];
  try {
    processed = await Promise.all(
      files.map((f) =>
        sharp(f.buffer)
          .rotate()
          .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
          .webp({ quality: 82 })
          .toBuffer(),
      ),
    );
  } catch {
    return fail(res, 400, 'BAD_IMAGE', "One of the files isn't a readable image.");
  }

  const urls = await Promise.all(processed.map((buffer) => putImage(`products/${productId}/${randomUUID()}.webp`, buffer)));

  try {
    await withTransaction(async (db) => {
      await addImages(db, productId, urls, product.name);
      await logAdminAction({ userId: req.user!.id, action: 'product.images_added', entityType: 'product', entityId: productId, details: { count: urls.length } }, db);
    });
  } catch (err) {
    await deleteImages(urls);
    throw err;
  }

  res.status(201).json({ data: await findProductImages(productId) });
}

const orderSchema = z.object({ ids: z.array(z.number().int().positive()).min(1).max(MAX_IMAGES) });

export async function reorderProductImages(req: Request, res: Response) {
  const productId = Number(req.params.id);
  const parsed = orderSchema.safeParse(req.body);
  if (!parsed.success) return fail(res, 400, 'VALIDATION_ERROR', 'Invalid image order.');

  const ok = await withTransaction(async (db) => {
    if (!(await lockProductForImages(db, productId))) return false;
    return reorderImages(db, productId, parsed.data.ids);
  });
  if (!ok) return fail(res, 409, 'STALE', 'The images changed in another tab. Reload and try again.');
  res.json({ data: await findProductImages(productId) });
}

const altSchema = z.object({ altText: z.string().trim().max(200) });

export async function updateImageAlt(req: Request, res: Response) {
  const productId = Number(req.params.id);
  const imageId = Number(req.params.imageId);
  const parsed = altSchema.safeParse(req.body);
  if (!parsed.success) return fail(res, 400, 'VALIDATION_ERROR', 'Keep the description under 200 characters.');

  const ok = await withTransaction((db) => setImageAlt(db, productId, imageId, parsed.data.altText));
  if (!ok) return fail(res, 404, 'NOT_FOUND', 'Image not found.');
  res.json({ data: await findProductImages(productId) });
}

export async function removeProductImage(req: Request, res: Response) {
  const productId = Number(req.params.id);
  const imageId = Number(req.params.imageId);

  const url = await withTransaction(async (db) => {
    if (!(await lockProductForImages(db, productId))) return null;
    const removed = await removeImage(db, productId, imageId);
    if (removed) {
      await logAdminAction({ userId: req.user!.id, action: 'product.image_removed', entityType: 'product', entityId: productId }, db);
    }
    return removed;
  });
  if (!url) return fail(res, 404, 'NOT_FOUND', 'Image not found.');

  await deleteImages([url]); // after the commit: if this fails, the store is still correct
  res.json({ data: await findProductImages(productId) });
}