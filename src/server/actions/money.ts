"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { ledger, suppliers } from "@/db/schema";
import { fail, guarded, optionalText, text, type FormState } from "@/lib/form";
import { parseNaira } from "@/lib/money";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from "@/lib/words";
import { requirePermission } from "../membership";

export const addEntry = guarded(async (_prev: FormState, fd: FormData) => {
  const m = await requirePermission(text(fd, "$shop"), "money.record");
  const kind = text(fd, "kind") === "in" ? "in" : "out";
  const category = text(fd, "category");
  const amount = parseNaira(fd.get("amount"));
  const dateRaw = text(fd, "date");
  const dueRaw = text(fd, "dueOn");
  const supplierId = optionalText(fd, "supplierId");
  const errors: Record<string, string> = {};
  const allowed = kind === "in" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  if (!allowed.includes(category)) errors.category = "Pick a category.";
  if (amount == null || amount <= 0) errors.amount = "Write the amount in naira, like 15000.";
  if (dateRaw && Number.isNaN(Date.parse(dateRaw))) errors.date = "Pick a date.";
  if (Object.keys(errors).length) return fail(fd, errors);
  if (supplierId) {
    const [s] = await db.select({ id: suppliers.id }).from(suppliers).where(and(eq(suppliers.id, supplierId), eq(suppliers.shopId, m.shop.id))).limit(1);
    if (!s) return fail(fd, { supplierId: "Pick a supplier from the list." });
  }
  await db.insert(ledger).values({
    shopId: m.shop.id,
    kind,
    category,
    amountKobo: amount!,
    note: optionalText(fd, "note"),
    supplierId,
    paid: !dueRaw,
    dueOn: dueRaw ? new Date(dueRaw) : null,
    occurredAt: dateRaw ? new Date(dateRaw) : new Date(),
    memberId: m.member.id,
  });
  revalidatePath(`/manage/${m.shop.slug}`, "layout");
  return { status: "success", message: dueRaw ? "Saved as money owed." : "Saved.", at: Date.now() };
});

export async function markPaid(fd: FormData) {
  const m = await requirePermission(text(fd, "$shop"), "money.record");
  await db
    .update(ledger)
    .set({ paid: true, occurredAt: new Date() })
    .where(and(eq(ledger.id, text(fd, "$id")), eq(ledger.shopId, m.shop.id)));
  revalidatePath(`/manage/${m.shop.slug}`, "layout");
}
