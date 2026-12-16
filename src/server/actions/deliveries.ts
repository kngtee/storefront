"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { deliveries, members, orders } from "@/db/schema";
import { text } from "@/lib/form";
import { requirePermission } from "../membership";
import { recordSaleIncome } from "../orders";

export async function updateDelivery(fd: FormData) {
  const m = await requirePermission(text(fd, "$shop"), "deliveries.update");
  const step = text(fd, "step");
  await db.transaction(async (tx) => {
    const [d] = await tx
      .select()
      .from(deliveries)
      .where(and(eq(deliveries.id, text(fd, "$id")), eq(deliveries.shopId, m.shop.id)))
      .for("update");
    if (!d) return;
    const [o] = await tx.select().from(orders).where(eq(orders.id, d.orderId)).for("update");
    if (!o || o.status === "cancelled") return;

    if (step === "assign") {
      const riderId = text(fd, "riderId");
      const [r] = await tx.select({ id: members.id }).from(members).where(and(eq(members.id, riderId), eq(members.shopId, m.shop.id))).limit(1);
      if (!r) return;
      await tx.update(deliveries).set({ riderId: r.id, status: d.status === "waiting" ? "assigned" : d.status }).where(eq(deliveries.id, d.id));
    } else if (step === "left") {
      await tx.update(deliveries).set({ status: "on_the_way", leftAt: new Date(), riderId: d.riderId ?? m.member.id }).where(eq(deliveries.id, d.id));
      await tx.update(orders).set({ status: "out_for_delivery" }).where(eq(orders.id, o.id));
    } else if (step === "delivered") {
      await tx.update(deliveries).set({ status: "delivered", deliveredAt: new Date() }).where(eq(deliveries.id, d.id));
      const paidAt = o.paidAt ?? new Date();
      await tx.update(orders).set({ status: "completed", paidAt }).where(eq(orders.id, o.id));
      // Pay-on-delivery: the money comes in when the rider hands it over.
      if (!o.paidAt) await recordSaleIncome(tx, { ...o, paidAt, recordedBy: m.member.id });
    } else if (step === "failed") {
      await tx.update(deliveries).set({ status: "failed", note: text(fd, "note") || d.note }).where(eq(deliveries.id, d.id));
    } else if (step === "retry") {
      await tx.update(deliveries).set({ status: d.riderId ? "assigned" : "waiting" }).where(eq(deliveries.id, d.id));
    }
  });
  revalidatePath(`/manage/${m.shop.slug}`, "layout");
}
