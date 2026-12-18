import "server-only";
import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

/**
 * Product photos live in Neon Object Storage (S3-compatible), so they survive
 * serverless deploys and branch together with the database.
 *
 * Credentials come from the standard AWS env chain that Neon injects:
 * AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_ENDPOINT_URL_S3, AWS_REGION.
 * The bucket is read from PRODUCTS_BUCKET (default "products").
 */
const BUCKET = process.env.PRODUCTS_BUCKET ?? "products";
const TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
};
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

let client: S3Client | undefined;
function s3() {
  // Netlify reserves the AWS_* names, so read them from NEON_S3_* if that is how
  // they were set. Both are accepted; NEON_S3_* wins.
  const accessKeyId = process.env.NEON_S3_ACCESS_KEY_ID ?? process.env.AWS_ACCESS_KEY_ID;
  const secretAccessKey = process.env.NEON_S3_SECRET_ACCESS_KEY ?? process.env.AWS_SECRET_ACCESS_KEY;
  const endpoint = process.env.NEON_S3_ENDPOINT ?? process.env.AWS_ENDPOINT_URL_S3;
  const region = process.env.NEON_S3_REGION ?? process.env.AWS_REGION;
  client ??= new S3Client({
    forcePathStyle: true, // Neon requires path-style addressing
    ...(accessKeyId && secretAccessKey ? { credentials: { accessKeyId, secretAccessKey } } : {}),
    ...(endpoint ? { endpoint } : {}),
    ...(region ? { region } : {}),
  });
  return client;
}

export async function saveImage(shopId: string, file: File): Promise<string> {
  const ext = TYPES[file.type];
  if (!ext) throw new Error("Use a JPG, PNG, WebP or AVIF photo.");
  if (file.size > MAX_IMAGE_BYTES) throw new Error("That photo is over 5 MB. Try a smaller one.");
  const key = `${shopId}/${crypto.randomUUID()}.${ext}`;
  await s3().send(
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: key,
      Body: Buffer.from(await file.arrayBuffer()),
      ContentType: file.type,
      // Keys are unique per upload, so a photo never changes under a cached URL.
      CacheControl: "public, max-age=31536000, immutable",
    }),
  );
  return key;
}

export async function readImage(key: string): Promise<{ body: Buffer; type: string } | null> {
  const ext = key.slice(key.lastIndexOf(".") + 1);
  const type = Object.entries(TYPES).find(([, e]) => e === ext)?.[0];
  if (!type) return null;
  try {
    const res = await s3().send(new GetObjectCommand({ Bucket: BUCKET, Key: key }));
    const body = res.Body;
    if (!body) {
      console.error("[storage] readImage got no body", { bucket: BUCKET, key });
      return null;
    }
    // The SDK hands back a stream in most runtimes; keep the other shapes working too.
    const bytes =
      typeof body.transformToByteArray === "function"
        ? await body.transformToByteArray()
        : body instanceof Uint8Array
          ? body
          : Buffer.isBuffer(body)
            ? new Uint8Array(body)
            : await new Response(body as Blob).arrayBuffer().then((b) => new Uint8Array(b));
    if (bytes.byteLength === 0) {
      console.error("[storage] readImage got an empty object", { bucket: BUCKET, key });
      return null;
    }
    return { body: Buffer.from(bytes), type };
  } catch (err) {
    // Surface the real reason in the function logs instead of a bare 404.
    console.error("[storage] readImage failed", { bucket: BUCKET, key, err });
    return null;
  }
}

