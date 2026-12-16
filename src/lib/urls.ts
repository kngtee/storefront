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

export function imageUrl(rel: string | null | undefined): string | null {
  return rel ? `/uploads/${rel}` : null;
}
