import { DeleteObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';

// Fail at begining with a clear message, not halfway through someone's upload
function need(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is missing from server/.env`);
  return value;
}

const bucket = need('R2_BUCKET');
const publicUrl = need('R2_PUBLIC_URL').replace(/\/+$/, '');

//"auto" is the region R2 expects
const client = new S3Client({
  region: 'auto',
  endpoint: need('R2_ENDPOINT'),
  credentials: { accessKeyId: need('R2_ACCESS_KEY_ID'), secretAccessKey: need('R2_SECRET_ACCESS_KEY') },
  requestChecksumCalculation: 'WHEN_REQUIRED',
  responseChecksumValidation: 'WHEN_REQUIRED',
});

// Every upload gets a new random name, so it can be cached forever
export async function putImage(key: string, body: Buffer) {
  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: body,
      ContentType: 'image/webp',
      CacheControl: 'public, max-age=31536000, immutable',
    }),
  );
  return `${publicUrl}/${key}`;
}

// Only files in the bucket can be deleted. Imported images live on Icecat or RAWG and aren't for gb.
const keyFromUrl = (url: string) => (url.startsWith(`${publicUrl}/`) ? url.slice(publicUrl.length + 1) : null);


export async function deleteImages(urls: string[]) {
  for (const key of urls.map(keyFromUrl)) {
    if (!key) continue;
    await client
      .send(new DeleteObjectCommand({ Bucket: bucket, Key: key }))
      .catch((err) => console.error('R2 delete failed:', key, err));
  }
}