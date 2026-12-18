export const APP_URL = (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, "");

export function shopUrl(shopSlug: string) {
  return `${APP_URL}/${shopSlug}`;
}

export function productUrl(shopSlug: string, productSlug: string, source?: string) {
  return `${APP_URL}/${shopSlug}/p/${productSlug}${source ? `?s=${encodeURIComponent(source)}` : ""}`;
}

/** The link without https://, for showing on screen. */
export function prettyUrl(url: string) {
  return url.replace(/^https?:\/\//, "");
}

// Set when the photo bucket is public_read: images are then read straight from
// object storage instead of going through the /uploads route. The endpoint and
// bucket name are not secrets; the S3 credential stays server-side.
const S3_ENDPOINT = (process.env.NEXT_PUBLIC_S3_ENDPOINT ?? "").replace(/\/$/, "");
const S3_BUCKET = process.env.NEXT_PUBLIC_S3_BUCKET ?? "";

export function imageUrl(rel: string | null | undefined): string | null {
  if (!rel) return null;
  if (S3_ENDPOINT && S3_BUCKET) return `${S3_ENDPOINT}/${S3_BUCKET}/${rel}`;
  return `/uploads/${rel}`;
}
