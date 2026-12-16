import Link from "next/link";
import { and, asc, count, desc, eq, gte, inArray, lt, lte, sql } from "drizzle-orm";
import { db } from "@/db";
import { customers, deliveries, ledger, members, orders, products, suppliers } from "@/db/schema";
import { DeliveryStatus } from "@/components/OrderStatus";
import { PageHead } from "@/components/PageHead";
import { formatNaira } from "@/lib/money";
import { getMembership } from "@/server/membership";
import { lagosNow, monthRange, moneyTotals, todayRange } from "@/server/reports";
import styles from "./today.module.css";

export const metadata = { title: "Today" };

export default async function Today({ params }: { params: Promise<{ shop: string }> }) {
  const { shop: slug } = await params;
  const m = await getMembership(slug);
  const shopId = m.shop.id;
  const { start, end } = todayRange();
  const lastWeek = { start: new Date(start.getTime() - 7 * 864e5), end: new Date(end.getTime() - 7 * 864e5) };
  const now = lagosNow();
  const month = monthRange(now.year, now.month0);

  const salesToday = async (s: Date, e: Date) => {
    const [r] = await db
      .select({ n: count(), total: sql<number>`coalesce(sum(${orders.totalKobo}), 0)::int`, online: sql<number>`count(*) filter (where ${orders.channel} = 'online')::int` })
      .from(orders)
      .where(and(eq(orders.shopId, shopId), gte(orders.paidAt, s), lt(orders.paidAt, e), sql`${orders.status} <> 'cancelled'`));
    return { n: Number(r.n), total: Number(r.total), online: Number(r.online) };
  };
  const [today, sameDayLastWeek, monthTotals] = await Promise.all([
    salesToday(start, end),
    salesToday(lastWeek.start, lastWeek.end),
    m.can("money.view") ? moneyTotals(shopId, month.start, month.end) : null,
  ]);

  const [[{ waiting }], low, openDeliveries, dueSoon, [{ unpaidOnline }]] = await Promise.all([
    db.select({ waiting: count() }).from(products).where(and(eq(products.shopId, shopId), eq(products.status, "pending"))),
    db
      .select({ id: products.id, name: products.name, stock: products.stock, reorderAt: products.reorderAt, supplier: suppliers.name })
      .from(products)
      .leftJoin(suppliers, eq(suppliers.id, products.supplierId))
      .where(and(eq(products.shopId, shopId), lte(products.stock, products.reorderAt), inArray(products.status, ["approved", "pending"])))
      .orderBy(asc(products.stock))
      .limit(6),
    db
      .select({ d: deliveries, number: orders.number, customer: customers.name, rider: members.displayName })
      .from(deliveries)
      .innerJoin(orders, eq(orders.id, deliveries.orderId))
      .leftJoin(customers, eq(customers.id, orders.customerId))
      .leftJoin(members, eq(members.id, deliveries.riderId))
      .where(and(eq(deliveries.shopId, shopId), inArray(deliveries.status, ["waiting", "assigned", "on_the_way"])))
      .orderBy(desc(deliveries.createdAt))
      .limit(6),
    m.can("money.view")
      ? db
          .select({ amount: ledger.amountKobo, dueOn: ledger.dueOn, supplier: suppliers.name })
          .from(ledger)
          .leftJoin(suppliers, eq(suppliers.id, ledger.supplierId))
          .where(and(eq(ledger.shopId, shopId), eq(ledger.paid, false), lt(ledger.dueOn, new Date(Date.now() + 7 * 864e5))))
          .orderBy(asc(ledger.dueOn))
          .limit(3)
      : Promise.resolve([]),
    db.select({ unpaidOnline: count() }).from(orders).where(and(eq(orders.shopId, shopId), eq(orders.status, "placed"))),
  ]);

  const diff = today.total - sameDayLastWeek.total;
  const unassigned = openDeliveries.filter((d) => d.d.status === "waiting").length;
  const todo = [
    waiting > 0 && m.can("products.approve") ? { text: <><b>{waiting} new {waiting === 1 ? "product needs" : "products need"}</b> approval before {waiting === 1 ? "it goes" : "they go"} on the shelves.</>, href: `/manage/${slug}/products?show=pending`, cta: "Review them" } : null,
    Number(unpaidOnline) > 0 && m.can("sales.record") ? { text: <><b>{unpaidOnline} online {Number(unpaidOnline) === 1 ? "order is" : "orders are"}</b> waiting for payment.</>, href: `/manage/${slug}/sales`, cta: "Open orders" } : null,
    unassigned > 0 && m.can("deliveries.update") ? { text: <><b>{unassigned} {unassigned === 1 ? "delivery is" : "deliveries are"}</b> packed with no rider yet.</>, href: `/manage/${slug}/deliveries`, cta: "Assign riders" } : null,
    ...dueSoon.map((b) => ({ text: <><b>{formatNaira(b.amount)}</b> is due to {b.supplier ?? "a supplier"} {b.dueOn && b.dueOn.getTime() < Date.now() ? "and is late" : `on ${b.dueOn?.toLocaleDateString("en-NG", { weekday: "long", timeZone: "Africa/Lagos" })}`}.</>, href: `/manage/${slug}/money`, cta: "Open money" })),
  ].filter(Boolean) as { text: React.ReactNode; href: string; cta: string }[];

  return (
    <>
      <PageHead title="Today at the shop" kicker={new Date().toLocaleDateString("en-NG", { weekday: "long", day: "numeric", month: "long", timeZone: "Africa/Lagos" })}>
        {m.can("products.edit") ? <Link className="btn btn-secondary" href={`/manage/${slug}/products/new`}>Add a product</Link> : null}
        {m.can("sales.record") ? <Link className="btn btn-primary" href={`/manage/${slug}/sales/new`}>Record a sale</Link> : null}
      </PageHead>

      <div className={styles.figures}>
        <section className={styles.anchor}>
          <h2 className={styles.label}>Money in today</h2>
          <p className={`${styles.big} num`}>{formatNaira(today.total)}</p>
          <p>
            {today.n === 0
              ? "No sales yet today."
              : `From ${today.n} ${today.n === 1 ? "sale" : "sales"}${today.online ? `, ${today.online} online` : ""}.`}{" "}
            {sameDayLastWeek.total > 0 || today.total > 0
              ? diff === 0
                ? "The same as last week."
                : `That is ${formatNaira(Math.abs(diff))} ${diff > 0 ? "more" : "less"} than this day last week.`
              : null}
          </p>
        </section>
        {monthTotals ? (
          <section className={styles.month}>
            <h2 className={styles.label}>{new Date().toLocaleDateString("en-NG", { month: "long", timeZone: "Africa/Lagos" })} so far</h2>
            <table className="num">
              <tbody>
                <tr><th scope="row">Money in</th><td>{formatNaira(monthTotals.moneyIn)}</td></tr>
                <tr><th scope="row">Money out</th><td>{formatNaira(monthTotals.moneyOut)}</td></tr>
              </tbody>
              <tfoot>
                <tr><th scope="row">Profit</th><td>{formatNaira(monthTotals.profit)}</td></tr>
              </tfoot>
            </table>
            <Link className="link-btn" href={`/manage/${slug}/money`}>See money in and out</Link>
          </section>
        ) : null}
      </div>

      <section className={styles.block} aria-labelledby="todo-h">
        <h2 id="todo-h" className={styles.h2}>Waiting on you</h2>
        {todo.length === 0 ? (
          <p className="muted">Nothing is waiting. Good time to add products or share one.</p>
        ) : (
          <ul className={styles.todo}>
            {todo.map((t, i) => (
              <li key={i}>
                <span>{t.text}</span>
                <Link className="link-btn" href={t.href}>{t.cta}</Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {low.length ? (
        <section className={styles.block} aria-labelledby="low-h">
          <h2 id="low-h" className={styles.h2}>Running low</h2>
          <div className="table-wrap">
            <table className="table" style={{ minWidth: 520 }}>
              <thead><tr><th scope="col" style={{ width: "44%" }}>Product</th><th scope="col" className="right" style={{ width: "14%" }}>In stock</th><th scope="col" className="right" style={{ width: "14%" }}>Warn at</th><th scope="col" style={{ width: "28%" }}>Supplier</th></tr></thead>
              <tbody>
                {low.map((p) => (
                  <tr key={p.id}>
                    <th scope="row"><Link href={`/manage/${slug}/products/${p.id}`}>{p.name}</Link></th>
                    <td className="right num" style={{ color: "var(--danger)", fontWeight: 600 }}>{p.stock}</td>
                    <td className="right num">{p.reorderAt}</td>
                    <td>{p.supplier ?? <span className="muted">Not set</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {openDeliveries.length ? (
        <section className={styles.block} aria-labelledby="del-h">
          <h2 id="del-h" className={styles.h2}>Deliveries</h2>
          <div className="table-wrap">
            <table className="table" style={{ minWidth: 560 }}>
              <thead><tr><th scope="col" style={{ width: "14%" }}>Order</th><th scope="col" style={{ width: "26%" }}>Customer</th><th scope="col" style={{ width: "20%" }}>Area</th><th scope="col" style={{ width: "16%" }}>Rider</th><th scope="col" style={{ width: "24%" }}>Status</th></tr></thead>
              <tbody>
                {openDeliveries.map(({ d, number, customer, rider }) => (
                  <tr key={d.id}>
                    <th scope="row" className="num"><Link href={`/manage/${slug}/sales/${d.orderId}`}>#{number}</Link></th>
                    <td>{customer ?? "Customer"}</td>
                    <td>{d.area ?? ""}</td>
                    <td>{rider ?? <span className="muted">None yet</span>}</td>
                    <td><DeliveryStatus status={d.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </>
  );
}
