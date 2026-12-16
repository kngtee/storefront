import Link from "next/link";
import { and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { orderItems, orders } from "@/db/schema";
import { formatNaira } from "@/lib/money";
import { shopBySlug } from "@/server/storefront";
import { ClearBasket } from "./clear-basket";
import styles from "../../checkout/checkout.module.css";

export const metadata = { title: "Order placed", robots: { index: false } };

export default async function OrderPlaced({ params }: { params: Promise<{ shop: string; id: string }> }) {
  const { shop: slug, id } = await params;
  const shop = await shopBySlug(slug);
  if (!shop || !/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [o] = await db.select().from(orders).where(and(eq(orders.id, id), eq(orders.shopId, shop.id))).limit(1);
  if (!o) notFound();
  const items = await db.select().from(orderItems).where(eq(orderItems.orderId, o.id));
  const wa = shop.whatsapp
    ? `https://wa.me/${shop.whatsapp}?text=${encodeURIComponent(`Hello ${shop.name}, I just placed order #${o.number} (${formatNaira(o.totalKobo)}).`)}`
    : null;

  return (
    <main className={styles.wrap} style={{ maxWidth: "40rem" }}>
      <ClearBasket />
      <h1 style={{ fontSize: "var(--step-3)" }}>Order #{o.number} is in</h1>
      <p>
        {shop.name} has your order and will contact you about payment and {o.fulfilment === "delivery" ? "delivery" : "pickup"}.
        {shop.paymentNote ? ` ${shop.paymentNote}` : ""}
      </p>
      <div className="table-wrap">
        <table className="table">
          <tbody>
            {items.map((it) => (
              <tr key={it.id}>
                <th scope="row">{it.quantity} × {it.name}</th>
                <td className="right num">{formatNaira(it.lineTotalKobo)}</td>
              </tr>
            ))}
            {o.discountKobo > 0 ? <tr><th scope="row">Discount</th><td className="right num">−{formatNaira(o.discountKobo)}</td></tr> : null}
            {o.deliveryFeeKobo > 0 ? <tr><th scope="row">Delivery</th><td className="right num">{formatNaira(o.deliveryFeeKobo)}</td></tr> : null}
            <tr><th scope="row" style={{ fontWeight: 600 }}>Total</th><td className="right num" style={{ fontWeight: 600 }}>{formatNaira(o.totalKobo)}</td></tr>
          </tbody>
        </table>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
        {wa ? <a className="btn btn-primary" href={wa}>Tell the shop on WhatsApp</a> : null}
        <Link className="btn btn-secondary" href={`/${shop.slug}`}>Back to the shop</Link>
      </div>
    </main>
  );
}
