"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { ledger, products, stockMovements, suppliers } from "@/db/schema";
import { fail, guarded, optionalText, text, wholeNumber, type FormState } from "@/lib/form";
import { parseNaira } from "@/lib/money";
import { requirePermission } from "../membership";

const KINDS = ["received", "damaged", "returned", "counted"] as const;

export const recordStock = guarded(async (_prev: FormState, fd: FormData) => {
  const m = await requirePermission(text(fd, "$shop"), "stock.adjust");
  const productId = text(fd, "productId");
  const kind = text(fd, "kind") as (typeof KINDS)[number];
  const qty = wholeNumber(fd, "quantity");
  const costRaw = text(fd, "cost");
  const cost = costRaw ? parseNaira(costRaw) : null;
  const supplierId = optionalText(fd, "supplierId");
  const dueRaw = text(fd, "dueOn");

  const errors: Record<string, string> = {};
  if (!productId) errors.productId = "Pick the product.";
  if (!KINDS.includes(kind)) errors.kind = "Pick what happened.";
  if (qty == null || qty < 0 || (kind !== "counted" && qty === 0))
    errors.quantity = kind === "counted" ? "Write how many you counted, 0 or more." : "Write how many, 1 or more.";
  if (costRaw && cost == null) errors.cost = "Write the amount in naira, like 45000.";
  if (dueRaw && Number.isNaN(Date.parse(dueRaw))) errors.dueOn = "Pick a date.";
  if (Object.keys(errors).length) return fail(fd, errors);

  if (supplierId) {
    const [s] = await db.select({ id: suppliers.id }).from(suppliers).where(and(eq(suppliers.id, supplierId), eq(suppliers.shopId, m.shop.id))).limit(1);
    if (!s) return fail(fd, { supplierId: "Pick a supplier from the list." });
  }
  if (cost != null && !m.can("money.record")) return fail(fd, { cost: "Your role can’t record money. Leave this empty." });

  const result = await db.transaction(async (tx) => {
    const [p] = await tx
      .select()
      .from(products)
      .where(and(eq(products.id, productId), eq(products.shopId, m.shop.id)))
      .for("update");
    if (!p) return null;
    const change = kind === "counted" ? qty! - p.stock : kind === "damaged" ? -qty! : qty!;
    const after = p.stock + change;
    if (after < 0) return { error: `There are only ${p.stock} in stock.` };
    await tx.update(products).set({ stock: after }).where(eq(products.id, p.id));
    await tx.insert(stockMovements).values({
      shopId: m.shop.id,
      productId: p.id,
      change,
      stockAfter: after,
      reason: kind,
      note: optionalText(fd, "note"),
      supplierId: kind === "received" ? supplierId : null,
      memberId: m.member.id,
    });
    if (kind === "received" && cost != null && cost > 0) {
      await tx.insert(ledger).values({
        shopId: m.shop.id,
        kind: "out",
        category: "Stock bought",
        amountKobo: cost,
        note: `${qty} × ${p.name}`,
        supplierId,
        paid: !dueRaw,
        dueOn: dueRaw ? new Date(dueRaw) : null,
        memberId: m.member.id,
      });
    }
    return { name: p.name, after };
  });

  if (!result) return fail(fd, { productId: "That product no longer exists." });
  if ("error" in result) return fail(fd, { quantity: result.error! });
  revalidatePath(`/manage/${m.shop.slug}`, "layout");
  revalidatePath(`/${m.shop.slug}`, "layout");
  return { status: "success", message: `Saved. ${result.name} now has ${result.after} in stock.`, at: Date.now() };
});
