import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { pool } from './db';
import { putImage } from '../services/storage.service';

// Moves product images that are still files in client/public into R2.
// Run from the server folder:  npm run images:to-r2 -- --dry-run   (then without --dry-run)

const DRY_RUN = process.argv.includes('--dry-run');
const PUBLIC_DIR = path.resolve(process.cwd(), '../client/public');

const isRemote = (url: string) => /^(https?:)?\/\//.test(url);
// "vanguard.webp" lives in /public/products; "/products/x.webp" is already a path from /public
const localPath = (url: string) => (url.startsWith('/') ? path.join(PUBLIC_DIR, url) : path.join(PUBLIC_DIR, 'products', url));

async function main() {
  const { rows } = await pool.query<{ id: number; productId: number; url: string }>(
    `SELECT id, product_id AS "productId", image_url AS url FROM product_images ORDER BY id`,
  );
  const local = rows.filter((r) => !isRemote(r.url));
  console.log(`${local.length} local image(s) to move${DRY_RUN ? ' (dry run: nothing will change)' : ''}`);

  const uploaded = new Map<string, string>(); // a file used by two rows is uploaded once
  let missing = 0;

  for (const img of local) {
    const file = localPath(img.url);
    if (!existsSync(file)) {
      console.warn(`  ✗ missing: ${img.url} (looked for ${file})`);
      missing++;
      continue;
    }
    if (DRY_RUN) {
      console.log(`  would move ${img.url}`);
      continue;
    }

    let newUrl = uploaded.get(img.url);
    if (!newUrl) {
      // Same treatment as admin uploads: upright, at most 1600px, WebP
      const buffer = await sharp(await readFile(file))
        .rotate()
        .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 82 })
        .toBuffer();
      newUrl = await putImage(`products/${img.productId}/${randomUUID()}.webp`, buffer);
      uploaded.set(img.url, newUrl);
    }

    await pool.query(`UPDATE product_images SET image_url = $2 WHERE id = $1`, [img.id, newUrl]);
    // Past orders copied the old link; point them at the new one so their pictures keep working
    const { rowCount } = await pool.query(`UPDATE order_items SET image_url = $2 WHERE image_url = $1`, [img.url, newUrl]);
    console.log(`  ✓ ${img.url} → ${newUrl}${rowCount ? ` (+ ${rowCount} order line${rowCount === 1 ? '' : 's'})` : ''}`);
  }

  console.log(missing ? `Done, but ${missing} file(s) were missing. Add them and run again.` : 'Done.');
  await pool.end();
}

main().catch(async (err) => {
  console.error(err);
  await pool.end();
  process.exit(1);
});