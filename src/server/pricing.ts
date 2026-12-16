import "server-only";
import { and, eq, gt, isNull, lte, or } from "drizzle-orm";
import { db } from "@/db";
import { discounts } from "@/db/schema";

export type Discount = typeof discounts.$inferSelect;

export function applyDiscount(priceKobo: number, d: Pick<Discount, "kind" | "value"> | null | undefined): number {
  if (!d) return priceKobo;
  const off = d.kind === "percent" ? Math.round((priceKobo * d.value) / 100) : d.value;
  return Math.max(0, priceKobo - off);
}

/** Discounts running right now that need no code. */
export async function liveAutoDiscounts(shopId: string, now = new Date()) {
  return db
    .select()
    .from(discounts)
    .where(
      and(
        eq(discounts.shopId, shopId),
        eq(discounts.active, true),
        isNull(discounts.code),
        lte(discounts.startsAt, now),
        or(isNull(discounts.endsAt), gt(discounts.endsAt, now)),
      ),
    );
}

/** The best automatic discount for each product. Whole-basket discounts are handled at checkout. */
export async function productDiscountMap(shopId: string) {
  const live = await liveAutoDiscounts(shopId);
  const map = new Map<string, Discount>();
  for (const d of live) {
    if (!d.productId || d.minSpendKobo > 0) continue;
    const prev = map.get(d.productId);
    if (!prev || applyDiscount(100_000, d) < applyDiscount(100_000, prev)) map.set(d.productId, d);
  }
  return map;
}
