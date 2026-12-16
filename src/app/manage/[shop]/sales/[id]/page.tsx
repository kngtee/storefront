import Link from "next/link";
import { and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { customers, deliveries, orderItems, orders } from "@/db/schema";
import { DeliveryStatus, OrderStatus } from "@/components/OrderStatus";
import { PageHead } from "@/components/PageHead";
import { PendingButton } from "@/components/PendingButton";
import { formatNaira } from "@/lib/money";
import { when } from "@/lib/words";
import { moveOrder } from "@/server/actions/sales";
import { getMembership } from "@/server/membership";

export const metadata = { title: "Order" };

const STEPS: Record<
  string,
  { to: string; label: string; perm: "sales.record" | "deliveries.update"; style?: "primary" | "secondary" }[]
> = {
  placed: [{ to: "paid", label: "Mark as paid", perm: "sales.record" }],
  paid: [
    { to: "packed", label: "Mark as packed", perm: "deliveries.update" },
    { to: "completed", label: "Handed over", perm: "deliveries.update", style: "secondary" },
  ],
  packed: [{ to: "completed", label: "Handed over", perm: "deliveries.update" }],
  out_for_delivery: [],
};

export default async function OrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ shop: string; id: string }>;
  searchParams: Promise<{ saved?: string }>;
}) {
  const { shop: slug, id } = await params;
  const { saved } = await searchParams;
  const m = await getMembership(slug);
  const [row] = await db
    .select({ o: orders, c: customers, d: deliveries })
    .from(orders)
    .leftJoin(customers, eq(customers.id, orders.customerId))
    .leftJoin(deliveries, eq(deliveries.orderId, orders.id))
    .where(and(eq(orders.id, id), eq(orders.shopId, m.shop.id)))
    .limit(1);
  if (!row) notFound();
  const { o, c, d } = row;
  const items = await db.select().from(orderItems).where(eq(orderItems.orderId, o.id));
  const hidden = (
    <>
      <input type="hidden" name="$shop" value={slug} />
      <input type="hidden" name="$id" value={o.id} />
    </>
  );
  const steps = (STEPS[o.status] ?? []).filter((s) => m.can(s.perm) && !(s.to === "completed" && o.fulfilment === "delivery" && !d?.deliveredAt));

  return (
    <>
      <PageHead title={`Order #${o.number}`} kicker={when(o.createdAt)}>
        <OrderStatus status={o.status} />
      </PageHead>
      {saved ? <p role="status" className="notice notice-success" style={{ marginBottom: 24, maxWidth: "40rem" }}>Sale recorded. Stock and money are updated.</p> : null}

      <div style={{ display: "flex", flexWrap: "wrap", gap: 40, alignItems: "flex-start" }}>
        <div style={{ flex: "999 1 480px", minWidth: 0 }}>
          <div className="table-wrap">
            <table className="table" style={{ minWidth: 440 }}>
              <thead>
                <tr>
                  <th scope="col" style={{ width: "52%" }}>Item</th>
                  <th scope="col" className="right" style={{ width: "12%" }}>Qty</th>
                  <th scope="col" className="right" style={{ width: "18%" }}>Price</th>
                  <th scope="col" className="right" style={{ width: "18%" }}>Total</th>
                </tr>
              </thead>
              <tbody>
                {items.map((it) => (
                  <tr key={it.id}>
                    <th scope="row">{it.name}</th>
                    <td className="right num">{it.quantity}</td>
                    <td className="right num">{formatNaira(it.unitPriceKobo)}</td>
                    <td className="right num">{formatNaira(it.lineTotalKobo)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                {o.discountKobo > 0 ? (
                  <tr><th scope="row" style={{ fontWeight: 400 }}>Discount</th><td /><td /><td className="right num">−{formatNaira(o.discountKobo)}</td></tr>
                ) : null}
                {o.deliveryFeeKobo > 0 ? (
                  <tr><th scope="row" style={{ fontWeight: 400 }}>Delivery</th><td /><td /><td className="right num">{formatNaira(o.deliveryFeeKobo)}</td></tr>
                ) : null}
                <tr><th scope="row">Total</th><td /><td /><td className="right num" style={{ fontWeight: 600 }}>{formatNaira(o.totalKobo)}</td></tr>
              </tfoot>
            </table>
          </div>
          {o.note ? <p style={{ marginTop: 16 }}>Note: {o.note}</p> : null}
        </div>

        <aside style={{ flex: "1 1 280px", display: "grid", gap: 24 }}>
          <section style={{ display: "grid", gap: 4 }}>
            <h2 style={{ fontSize: "var(--step-1)" }}>Customer</h2>
            {c ? (
              <>
                <p>{c.name}</p>
                {c.phone ? <a className="link-btn" href={`tel:${c.phone}`}>{c.phone}</a> : null}
              </>
            ) : (
              <p className="muted">Walk-in customer</p>
            )}
          </section>
          {d ? (
            <section style={{ display: "grid", gap: 4 }}>
              <h2 style={{ fontSize: "var(--step-1)" }}>Delivery</h2>
              <p>{[d.address, d.area].filter(Boolean).join(", ")}</p>
              <DeliveryStatus status={d.status} />
              <Link className="link-btn" href={`/manage/${slug}/deliveries`}>Open deliveries</Link>
            </section>
          ) : null}
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
            {steps.map((s) => (
              <form key={s.to} action={moveOrder}>
                {hidden}
                <input type="hidden" name="to" value={s.to} />
                <PendingButton pending="Saving…" name="to" value={s.to} variant={s.style ?? "primary"}>
        {s.label}
      </PendingButton>
              </form>
            ))}
            {["placed", "paid", "packed"].includes(o.status) && m.can("sales.record") ? (
              <form action={moveOrder}>
                {hidden}
                <input type="hidden" name="to" value="cancelled" />
                <PendingButton pending="Cancelling…" variant="danger" name="to" value="cancelled">Cancel order</PendingButton>
              </form>
            ) : null}
          </div>
          {["placed", "paid", "packed"].includes(o.status) ? (
            <p className="hint">Cancelling puts the items back in stock{o.paidAt ? " and books the refund in money out" : ""}.</p>
          ) : null}
        </aside>
      </div>
    </>
  );
}
