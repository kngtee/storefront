import "server-only";
import { and, eq, gt, inArray, isNull, lte, or, sql } from "drizzle-orm";
import type { Tx } from "@/db";
import { customers, deliveries, discounts, ledger, orderItems, orders, products, shops, stockMovements } from "@/db/schema";
import { applyDiscount, type Discount } from "./pricing";

export type OrderInput = {
  shop: typeof shops.$inferSelect;
  items: { productId: string; quantity: number }[];
  channel: "shop" | "online";
  fulfilment: "pickup" | "delivery" | "in_shop";
  customer?: { name: string; phone?: string | null; email?: string | null; address?: string | null; area?: string | null };
  customerId?: string | null;
  code?: string | null;
  note?: string | null;
  paidNow: boolean;
  memberId?: string | null;
};

export class OrderError extends Error {
  constructor(
    message: string,
    public field?: string,
  ) {
    super(message);
    this.name = "OrderError";
  }
}

/**
 * Prices a basket and, when `commit` is set, places the order: takes the stock
 * off the shelves, opens a delivery if needed and writes the sale into the
 * money book once it is paid. Everything happens in the caller's transaction.
 */
export async function placeOrder(tx: Tx, input: OrderInput) {
  const { shop } = input;
  const qty = new Map<string, number>();
  for (const i of input.items) {
    if (!Number.isInteger(i.quantity) || i.quantity <= 0) continue;
    qty.set(i.productId, (qty.get(i.productId) ?? 0) + i.quantity);
  }
  if (qty.size === 0) throw new OrderError("Add at least one product.", "items");

  // Serialise order numbers per shop, and lock the rows whose stock we change.
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${shop.id}))`);
  const rows = await tx
    .select()
    .from(products)
    .where(and(eq(products.shopId, shop.id), inArray(products.id, [...qty.keys()])))
    .for("update");

  const now = new Date();
  const live = await tx
    .select()
    .from(discounts)
    .where(
      and(
        eq(discounts.shopId, shop.id),
        eq(discounts.active, true),
        lte(discounts.startsAt, now),
        or(isNull(discounts.endsAt), gt(discounts.endsAt, now)),
      ),
    );
  const code = input.code?.trim().toUpperCase() || null;
  const coded = code ? live.find((d) => d.code?.toUpperCase() === code) : undefined;
  if (code && !coded) throw new OrderError("That discount code isn’t running right now.", "code");

  const lines = [...qty.entries()].map(([productId, quantity]) => {
    const p = rows.find((r) => r.id === productId);
    if (!p) throw new OrderError("One of the products is no longer in this shop.", "items");
    if (input.channel === "online" && p.status !== "approved") throw new OrderError(`${p.name} is no longer for sale.`, "items");
    if (p.stock < quantity) throw new OrderError(`Only ${p.stock} of ${p.name} left.`, "items");
    // Best automatic product discount, or the typed code if it is for this product.
    const candidates = live.filter((d) => d.productId === p.id && d.minSpendKobo === 0 && (d.code == null || d === coded));
    const best = candidates.reduce<Discount | null>(
      (b, d) => (!b || applyDiscount(p.priceKobo, d) < applyDiscount(p.priceKobo, b) ? d : b),
      null,
    );
    const unit = applyDiscount(p.priceKobo, best);
    return {
      product: p,
      quantity,
      unitPriceKobo: p.priceKobo,
      lineDiscountKobo: (p.priceKobo - unit) * quantity,
      lineTotalKobo: unit * quantity,
      discount: best,
    };
  });

  const subtotal = lines.reduce((a, l) => a + l.unitPriceKobo * l.quantity, 0);
  const afterLines = lines.reduce((a, l) => a + l.lineTotalKobo, 0);
  // One basket-wide discount: the typed code if it is basket-wide, else the best automatic one.
  const basketCandidates = live.filter(
    (d) => d.productId == null && afterLines >= d.minSpendKobo && (d.code == null || d === coded),
  );
  if (coded && coded.productId == null && afterLines < coded.minSpendKobo)
    throw new OrderError(`That code needs a basket of at least ₦${(coded.minSpendKobo / 100).toLocaleString("en-NG")}.`, "code");
  const basket = basketCandidates.reduce<Discount | null>(
    (b, d) => (!b || applyDiscount(afterLines, d) < applyDiscount(afterLines, b) ? d : b),
    null,
  );
  const afterBasket = applyDiscount(afterLines, basket);
  const discountTotal = subtotal - afterBasket;
  const deliveryFee = input.fulfilment === "delivery" ? shop.deliveryFeeKobo : 0;
  const total = afterBasket + deliveryFee;
  const usedDiscount = basket ?? lines.find((l) => l.discount)?.discount ?? null;

  return {
    lines,
    subtotal,
    discountTotal,
    deliveryFee,
    total,
    async commit() {
      let customerId = input.customerId ?? null;
      if (!customerId && input.customer?.name) {
        const phone = input.customer.phone?.replace(/[^\d+]/g, "") || null;
        const [existing] = phone
          ? await tx.select().from(customers).where(and(eq(customers.shopId, shop.id), eq(customers.phone, phone))).limit(1)
          : [];
        if (existing) {
          customerId = existing.id;
          await tx
            .update(customers)
            .set({
              address: input.customer.address ?? existing.address,
              area: input.customer.area ?? existing.area,
              email: input.customer.email ?? existing.email,
            })
            .where(eq(customers.id, existing.id));
        } else {
          const [c] = await tx
            .insert(customers)
            .values({
              shopId: shop.id,
              name: input.customer.name,
              phone,
              email: input.customer.email ?? null,
              address: input.customer.address ?? null,
              area: input.customer.area ?? null,
            })
            .returning();
          customerId = c.id;
        }
      }

      const [{ next }] = await tx
        .select({ next: sql<number>`coalesce(max(${orders.number}), 1000) + 1` })
        .from(orders)
        .where(eq(orders.shopId, shop.id));

      const [order] = await tx
        .insert(orders)
        .values({
          shopId: shop.id,
          number: Number(next),
          customerId,
          channel: input.channel,
          fulfilment: input.fulfilment,
          status: input.paidNow ? (input.fulfilment === "in_shop" ? "completed" : "paid") : "placed",
          subtotalKobo: subtotal,
          discountKobo: discountTotal,
          deliveryFeeKobo: deliveryFee,
          totalKobo: total,
          discountId: usedDiscount?.id ?? null,
          note: input.note ?? null,
          recordedBy: input.memberId ?? null,
          paidAt: input.paidNow ? new Date() : null,
        })
        .returning();

      await tx.insert(orderItems).values(
        lines.map((l) => ({
          orderId: order.id,
          productId: l.product.id,
          name: l.product.name,
          unitPriceKobo: l.unitPriceKobo,
          quantity: l.quantity,
          lineDiscountKobo: l.lineDiscountKobo,
          lineTotalKobo: l.lineTotalKobo,
        })),
      );

      for (const l of lines) {
        const after = l.product.stock - l.quantity;
        await tx.update(products).set({ stock: after }).where(eq(products.id, l.product.id));
        await tx.insert(stockMovements).values({
          shopId: shop.id,
          productId: l.product.id,
          change: -l.quantity,
          stockAfter: after,
          reason: "sold",
          note: `Order #${order.number}`,
          orderId: order.id,
          memberId: input.memberId ?? null,
        });
      }

      if (input.fulfilment === "delivery") {
        const address = input.customer?.address;
        if (!address) throw new OrderError("Write the delivery address.", "address");
        await tx.insert(deliveries).values({ shopId: shop.id, orderId: order.id, address, area: input.customer?.area ?? null });
      }

      if (input.paidNow) await recordSaleIncome(tx, order);
      return order;
    },
  };
}

export async function recordSaleIncome(tx: Tx, order: typeof orders.$inferSelect) {
  await tx.insert(ledger).values({
    shopId: order.shopId,
    kind: "in",
    category: "Sales",
    amountKobo: order.totalKobo,
    note: `Order #${order.number}`,
    orderId: order.id,
    memberId: order.recordedBy,
  });
}

/** Cancelling puts the stock back and, if money came in, books it going out again. */
export async function cancelOrder(tx: Tx, order: typeof orders.$inferSelect, memberId: string) {
  const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, order.id));
  for (const it of items) {
    if (!it.productId) continue;
    const [p] = await tx.select().from(products).where(eq(products.id, it.productId)).for("update");
    if (!p) continue;
    const after = p.stock + it.quantity;
    await tx.update(products).set({ stock: after }).where(eq(products.id, p.id));
    await tx.insert(stockMovements).values({
      shopId: order.shopId,
      productId: p.id,
      change: it.quantity,
      stockAfter: after,
      reason: "returned",
      note: `Order #${order.number} cancelled`,
      orderId: order.id,
      memberId,
    });
  }
  if (order.paidAt) {
    await tx.insert(ledger).values({
      shopId: order.shopId,
      kind: "out",
      category: "Refunds",
      amountKobo: order.totalKobo,
      note: `Order #${order.number} cancelled`,
      orderId: order.id,
      memberId,
    });
  }
  await tx.update(orders).set({ status: "cancelled" }).where(eq(orders.id, order.id));
  await tx.update(deliveries).set({ status: "failed" }).where(eq(deliveries.orderId, order.id));
}
