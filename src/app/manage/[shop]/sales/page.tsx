import Link from "next/link";
import { and, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { customers, orders } from "@/db/schema";
import { OrderStatus } from "@/components/OrderStatus";
import { PageHead } from "@/components/PageHead";
import { formatNaira } from "@/lib/money";
import { when } from "@/lib/words";
import { getMembership } from "@/server/membership";

export const metadata = { title: "Sales" };

export default async function SalesPage({
  params,
  searchParams,
}: {
  params: Promise<{ shop: string }>;
  searchParams: Promise<{ show?: string }>;
}) {
  const { shop: slug } = await params;
  const { show } = await searchParams;
  const m = await getMembership(slug);
  const open = show !== "all";
  const rows = await db
    .select({ o: orders, customer: customers.name })
    .from(orders)
    .leftJoin(customers, eq(customers.id, orders.customerId))
    .where(and(eq(orders.shopId, m.shop.id), open ? inArray(orders.status, ["placed", "paid", "packed", "out_for_delivery"]) : undefined))
    .orderBy(desc(orders.createdAt))
    .limit(200);

  return (
    <>
      <PageHead title="Sales">
        {m.can("sales.record") ? (
          <Link className="btn btn-primary" href={`/manage/${slug}/sales/new`}>Record a sale</Link>
        ) : null}
      </PageHead>
      <nav aria-label="Filter sales" style={{ display: "flex", gap: 24, marginBottom: 12 }}>
        <Link className="link-btn" href="?show=open" aria-current={open ? "page" : undefined} style={open ? undefined : { fontWeight: 400, textDecoration: "none", color: "var(--text-muted)" }}>
          Still open
        </Link>
        <Link className="link-btn" href="?show=all" aria-current={!open ? "page" : undefined} style={!open ? undefined : { fontWeight: 400, textDecoration: "none", color: "var(--text-muted)" }}>
          All sales
        </Link>
      </nav>
      {rows.length === 0 ? (
        <div className="empty">
          <p>{open ? "No open orders. Everything has been handed over." : "No sales yet."}</p>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="table" style={{ minWidth: 640 }}>
            <thead>
              <tr>
                <th scope="col" style={{ width: "12%" }}>Order</th>
                <th scope="col" style={{ width: "24%" }}>When</th>
                <th scope="col" style={{ width: "24%" }}>Customer</th>
                <th scope="col" style={{ width: "16%" }}>Where from</th>
                <th scope="col" className="right" style={{ width: "12%" }}>Total</th>
                <th scope="col" style={{ width: "12%" }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ o, customer }) => (
                <tr key={o.id}>
                  <th scope="row" className="num"><Link href={`/manage/${slug}/sales/${o.id}`}>#{o.number}</Link></th>
                  <td>{when(o.createdAt)}</td>
                  <td>{customer ?? <span className="muted">Walk-in</span>}</td>
                  <td>{o.channel === "online" ? "Online shop" : "At the counter"}</td>
                  <td className="right num">{formatNaira(o.totalKobo)}</td>
                  <td><OrderStatus status={o.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
