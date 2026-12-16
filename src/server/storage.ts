import "server-only";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * Product photos. Saved to UPLOAD_DIR on disk, which is enough for one server
 * behind PM2 and NGINX. Swap these two functions for S3 or Cloudflare R2 when
 * you run more than one server.
 */
const ROOT = path.resolve(/*turbopackIgnore: true*/ process.env.UPLOAD_DIR ?? "./uploads");
const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/avif": "avif" };
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export async function saveImage(shopId: string, file: File): Promise<string> {
  const ext = TYPES[file.type];
  if (!ext) throw new Error("Use a JPG, PNG, WebP or AVIF photo.");
  if (file.size > MAX_IMAGE_BYTES) throw new Error("That photo is over 5 MB. Try a smaller one.");
  const rel = path.posix.join(shopId, `${crypto.randomUUID()}.${ext}`);
  const abs = path.join(/*turbopackIgnore: true*/ ROOT, rel);
  await mkdir(path.dirname(abs), { recursive: true });
  await writeFile(abs, Buffer.from(await file.arrayBuffer()));
  return rel;
}

export async function readImage(rel: string): Promise<{ body: Buffer; type: string } | null> {
  const abs = path.resolve(/*turbopackIgnore: true*/ ROOT, rel);
  if (!abs.startsWith(ROOT + path.sep)) return null;
  const ext = path.extname(abs).slice(1);
  const type = Object.entries(TYPES).find(([, e]) => e === ext)?.[0];
  if (!type) return null;
  try {
    return { body: await readFile(abs), type };
  } catch {
    return null;
  }
}
