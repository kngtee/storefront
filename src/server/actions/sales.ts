"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { customers, orders } from "@/db/schema";
import { fail, guarded, optionalText, text, type FormState } from "@/lib/form";
import { requirePermission } from "../membership";
import { cancelOrder, OrderError, placeOrder, recordSaleIncome } from "../orders";

function readItems(fd: FormData) {
  const ids = fd.getAll("itemId").map(String);
  const qtys = fd.getAll("itemQty").map((q) => Number(q));
  return ids.map((productId, i) => ({ productId, quantity: qtys[i] ?? 0 })).filter((i) => i.productId);
}

/** A sale recorded at the counter (or by phone) by someone in the shop. */
export const recordSale = guarded(async (_prev: FormState, fd: FormData) => {
  const m = await requirePermission(text(fd, "$shop"), "sales.record");
  const fulfilment = text(fd, "fulfilment") === "delivery" ? "delivery" : "in_shop";
  const customerId = optionalText(fd, "customerId");
  const newName = text(fd, "customerName");
  const address = optionalText(fd, "address");
  const errors: Record<string, string> = {};
  if (fulfilment === "delivery" && !address) errors.address = "Write where to deliver it.";
  if (fulfilment === "delivery" && !customerId && !newName) errors.customerName = "Deliveries need the customer’s name and phone.";
  if (Object.keys(errors).length) return fail(fd, errors);

  if (customerId) {
    const [c] = await db.select({ id: customers.id }).from(customers).where(and(eq(customers.id, customerId), eq(customers.shopId, m.shop.id))).limit(1);
    if (!c) return fail(fd, { customerId: "Pick a customer from the list." });
  }

  try {
    const order = await db.transaction(async (tx) => {
      const priced = await placeOrder(tx, {
        shop: m.shop,
        items: readItems(fd),
        channel: "shop",
        fulfilment,
        customerId,
        customer: newName ? { name: newName, phone: optionalText(fd, "customerPhone"), address, area: optionalText(fd, "area") } : address ? { name: "", address, area: optionalText(fd, "area") } : undefined,
        code: optionalText(fd, "code"),
        note: optionalText(fd, "note"),
        paidNow: fd.get("paid") === "on",
        memberId: m.member.id,
      });
      return priced.commit();
    });
    revalidatePath(`/manage/${m.shop.slug}`, "layout");
    revalidatePath(`/${m.shop.slug}`, "layout");
    redirect(`/manage/${m.shop.slug}/sales/${order.id}?saved=1`);
  } catch (err) {
    if (err instanceof OrderError) return fail(fd, err.field ? { [err.field]: err.message } : {}, err.message);
    throw err;
  }
});

const NEXT: Record<string, string[]> = {
  placed: ["paid", "cancelled"],
  paid: ["packed", "completed", "cancelled"],
  packed: ["out_for_delivery", "completed", "cancelled"],
  out_for_delivery: ["completed", "cancelled"],
  completed: [],
  cancelled: [],
};

export async function moveOrder(fd: FormData) {
  const to = text(fd, "to");
  const m = await requirePermission(text(fd, "$shop"), to === "cancelled" ? "sales.record" : to === "paid" ? "sales.record" : "deliveries.update");
  await db.transaction(async (tx) => {
    const [o] = await tx.select().from(orders).where(and(eq(orders.id, text(fd, "$id")), eq(orders.shopId, m.shop.id))).for("update");
    if (!o || !NEXT[o.status]?.includes(to)) return;
    if (to === "cancelled") return cancelOrder(tx, o, m.member.id);
    if (to === "paid" || (!o.paidAt && to === "completed")) {
      const paid = { ...o, paidAt: new Date(), recordedBy: o.recordedBy ?? m.member.id };
      await tx.update(orders).set({ paidAt: paid.paidAt, status: to }).where(eq(orders.id, o.id));
      await recordSaleIncome(tx, paid);
      return;
    }
    await tx.update(orders).set({ status: to as typeof o.status }).where(eq(orders.id, o.id));
  });
  revalidatePath(`/manage/${m.shop.slug}`, "layout");
}

