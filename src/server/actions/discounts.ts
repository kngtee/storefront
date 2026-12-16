"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { discounts, products } from "@/db/schema";
import { fail, guarded, optionalText, text, wholeNumber, type FormState } from "@/lib/form";
import { parseNaira } from "@/lib/money";
import { requirePermission } from "../membership";

export const createDiscount = guarded(async (_prev: FormState, fd: FormData) => {
  const m = await requirePermission(text(fd, "$shop"), "discounts.manage");
  const name = text(fd, "name");
  const kind = text(fd, "kind") === "amount" ? "amount" : "percent";
  const value = kind === "percent" ? wholeNumber(fd, "percent") : parseNaira(fd.get("amount"));
  const code = optionalText(fd, "code")?.toUpperCase().replace(/\s+/g, "") ?? null;
  const productId = optionalText(fd, "productId");
  const minSpendRaw = text(fd, "minSpend");
  const minSpend = minSpendRaw ? parseNaira(minSpendRaw) : 0;
  const startsAt = text(fd, "startsAt") ? new Date(text(fd, "startsAt")) : new Date();
  const endsAt = text(fd, "endsAt") ? new Date(`${text(fd, "endsAt")}T23:59:59+01:00`) : null;

  const errors: Record<string, string> = {};
  if (name.length < 2) errors.name = "Name it so your team knows what it is, like “Christmas week”.";
  if (kind === "percent" && (value == null || value < 1 || value > 90)) errors.percent = "Use a number from 1 to 90.";
  if (kind === "amount" && (value == null || value <= 0)) errors.amount = "Write the naira off, like 500.";
  if (code && !/^[A-Z0-9-]{3,20}$/.test(code)) errors.code = "Use 3 to 20 letters, numbers or dashes.";
  if (minSpend == null) errors.minSpend = "Write a naira amount or leave it empty.";
  if (Number.isNaN(startsAt.getTime())) errors.startsAt = "Pick a date.";
  if (endsAt && (Number.isNaN(endsAt.getTime()) || endsAt <= startsAt)) errors.endsAt = "The end has to be after the start.";
  if (Object.keys(errors).length) return fail(fd, errors);

  if (productId) {
    const [p] = await db.select({ id: products.id }).from(products).where(and(eq(products.id, productId), eq(products.shopId, m.shop.id))).limit(1);
    if (!p) return fail(fd, { productId: "Pick a product from the list." });
  }
  if (code) {
    const [clash] = await db.select({ id: discounts.id }).from(discounts).where(and(eq(discounts.shopId, m.shop.id), eq(discounts.code, code))).limit(1);
    if (clash) return fail(fd, { code: "You’ve used this code before. Pick another." });
  }

  await db.insert(discounts).values({
    shopId: m.shop.id,
    name,
    kind,
    value: value!,
    code,
    productId,
    minSpendKobo: minSpend ?? 0,
    startsAt,
    endsAt,
  });
  revalidatePath(`/manage/${m.shop.slug}`, "layout");
  revalidatePath(`/${m.shop.slug}`, "layout");
  return { status: "success", message: "Discount is set.", at: Date.now() };
});

export async function endDiscount(fd: FormData) {
  const m = await requirePermission(text(fd, "$shop"), "discounts.manage");
  await db.update(discounts).set({ active: false }).where(and(eq(discounts.id, text(fd, "$id")), eq(discounts.shopId, m.shop.id)));
  revalidatePath(`/manage/${m.shop.slug}`, "layout");
  revalidatePath(`/${m.shop.slug}`, "layout");
}
