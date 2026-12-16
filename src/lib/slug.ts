/** Paths a shop can never take, because the app uses them. */
export const RESERVED_SLUGS = new Set([
  "manage", "new-shop", "sign-in", "sign-up", "sign-out", "invite", "api", "uploads", "fonts",
  "_next", "favicon.ico", "icon.svg", "robots.txt", "sitemap.xml", "about", "help", "pricing",
  "admin", "storefront", "settings", "terms", "privacy",
]);

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export function isValidShopSlug(slug: string): boolean {
  return /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/.test(slug) && !RESERVED_SLUGS.has(slug);
}
