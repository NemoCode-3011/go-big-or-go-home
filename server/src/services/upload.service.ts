import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { putImage } from './storage.service';

export class BadImageError extends Error {}

// Resizes, turns phone photos upright, converts to WebP, then stores in R2.
// sharp drops metadata unless asked to keep it, so the GPS location in phone photos never gets stored.
export async function uploadPhotos(files: Express.Multer.File[], folder: string) {
  let buffers: Buffer[];
  try {
    buffers = await Promise.all(
      files.map((f) =>
        sharp(f.buffer).rotate().resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true }).webp({ quality: 80 }).toBuffer(),
      ),
    );
  } catch {
    throw new BadImageError("One of the files isn't a readable image. Use JPG, PNG or WebP.");
  }
  return Promise.all(buffers.map((b) => putImage(`${folder}/${randomUUID()}.webp`, b)));
}