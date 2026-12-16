import "server-only";
import { cache } from "react";
import { and, asc, eq, ilike } from "drizzle-orm";
import { db } from "@/db";
import { aisles, products, shops } from "@/db/schema";
import { applyDiscount, productDiscountMap } from "./pricing";

export const shopBySlug = cache(async (slug: string) => {
  const [s] = await db.select().from(shops).where(eq(shops.slug, slug)).limit(1);
  return s ?? null;
});

export type ShelfItem = {
  id: string;
  slug: string;
  name: string;
  imagePath: string | null;
  priceKobo: number;
  nowKobo: number;
  stock: number;
  inWindow: boolean;
  aisleId: string | null;
  discountEnds: Date | null;
};

/** Only approved products ever reach a customer. */
export async function shelves(shopId: string, q?: string) {
  const [rows, aisleRows, discountMap] = await Promise.all([
    db
      .select()
      .from(products)
      .where(and(eq(products.shopId, shopId), eq(products.status, "approved"), q ? ilike(products.name, `%${q}%`) : undefined))
      .orderBy(asc(products.name)),
    db.select().from(aisles).where(eq(aisles.shopId, shopId)).orderBy(asc(aisles.position), asc(aisles.name)),
    productDiscountMap(shopId),
  ]);
  const items: ShelfItem[] = rows.map((p) => {
    const d = discountMap.get(p.id);
    return {
      id: p.id,
      slug: p.slug,
      name: p.name,
      imagePath: p.imagePath,
      priceKobo: p.priceKobo,
      nowKobo: applyDiscount(p.priceKobo, d),
      stock: p.stock,
      inWindow: p.inWindow,
      aisleId: p.aisleId,
      discountEnds: d?.endsAt ?? null,
    };
  });
  const byAisle = aisleRows
    .map((a) => ({ id: a.id, name: a.name, items: items.filter((i) => i.aisleId === a.id) }))
    .filter((a) => a.items.length > 0);
  const loose = items.filter((i) => !i.aisleId || !aisleRows.some((a) => a.id === i.aisleId));
  if (loose.length) byAisle.push({ id: "other", name: byAisle.length ? "Everything else" : "On the shelves", items: loose });
  return { items, aisles: byAisle, window: items.filter((i) => i.inWindow).slice(0, 6) };
}

export async function productBySlug(shopId: string, slug: string) {
  const [p] = await db
    .select()
    .from(products)
    .where(and(eq(products.shopId, shopId), eq(products.slug, slug), eq(products.status, "approved")))
    .limit(1);
  if (!p) return null;
  const d = (await productDiscountMap(shopId)).get(p.id);
  return { ...p, nowKobo: applyDiscount(p.priceKobo, d), discountEnds: d?.endsAt ?? null };
}

/** Is the shop open right now, Lagos time? */
export function openNow(shop: { opensAt: string; closesAt: string; closedDays: number[] }, now = new Date()) {
  const local = new Date(now.getTime() + 60 * 60 * 1000);
  const mins = local.getUTCHours() * 60 + local.getUTCMinutes();
  const toMins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  const closedToday = shop.closedDays.includes(local.getUTCDay());
  const open = !closedToday && mins >= toMins(shop.opensAt) && mins < toMins(shop.closesAt);
  return { open, closedToday };
}

export function clock(t: string) {
  const [h, m] = t.split(":").map(Number);
  const suffix = h >= 12 ? "pm" : "am";
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, "0")} ${suffix}`;
}
