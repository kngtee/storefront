import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { customers, orders } from "@/db/schema";
import { ActionForm, Field, SubmitButton } from "@/components/ActionForm";
import { PageHead } from "@/components/PageHead";
import { formatNaira } from "@/lib/money";
import { day } from "@/lib/words";
import { saveCustomer } from "@/server/actions/people";
import { getMembership } from "@/server/membership";

export const metadata = { title: "Customers" };

export default async function CustomersPage({
  params,
  searchParams,
}: {
  params: Promise<{ shop: string }>;
  searchParams: Promise<{ q?: string }>;
}) {
  const { shop: slug } = await params;
  const { q } = await searchParams;
  const m = await getMembership(slug);
  if (!m.can("customers.manage") && !m.can("sales.record")) notFound();
  const term = q?.trim();
  const rows = await db
    .select({
      c: customers,
      orders: sql<number>`count(${orders.id}) filter (where ${orders.status} <> 'cancelled')::int`,
      spent: sql<number>`coalesce(sum(${orders.totalKobo}) filter (where ${orders.paidAt} is not null and ${orders.status} <> 'cancelled'), 0)::int`,
      last: sql<Date | null>`max(${orders.createdAt})`,
    })
    .from(customers)
    .leftJoin(orders, eq(orders.customerId, customers.id))
    .where(and(eq(customers.shopId, m.shop.id), term ? or(ilike(customers.name, `%${term}%`), ilike(customers.phone, `%${term}%`)) : undefined))
    .groupBy(customers.id)
    .orderBy(desc(sql`max(${orders.createdAt})`), desc(customers.createdAt))
    .limit(200);

  return (
    <>
      <PageHead title="Customers" />
      <div style={{ display: "flex", flexWrap: "wrap", gap: 48, alignItems: "flex-start" }}>
        <section style={{ flex: "999 1 520px", minWidth: 0, display: "grid", gap: 12 }} aria-label="Customer list">
          <form role="search" style={{ display: "flex", gap: 8, maxWidth: 480 }}>
            <label htmlFor="q" className="visually-hidden">Find a customer</label>
            <input id="q" name="q" type="search" defaultValue={term} placeholder="Name or phone" />
            <button className="btn btn-quiet" type="submit">Find</button>
          </form>
          {rows.length === 0 ? (
            <div className="empty"><p>{term ? `Nobody matches “${term}”.` : "Customers appear here after their first order, or add one yourself."}</p></div>
          ) : (
            <div className="table-wrap">
              <table className="table" style={{ minWidth: 560 }}>
                <thead><tr><th scope="col" style={{ width: "34%" }}>Name</th><th scope="col" style={{ width: "22%" }}>Phone</th><th scope="col" className="right" style={{ width: "12%" }}>Orders</th><th scope="col" className="right" style={{ width: "16%" }}>Spent</th><th scope="col" style={{ width: "16%" }}>Last order</th></tr></thead>
                <tbody>
                  {rows.map(({ c, orders: n, spent, last }) => (
                    <tr key={c.id}>
                      <th scope="row">{c.name}{c.area ? <span className="muted">, {c.area}</span> : null}</th>
                      <td className="num">{c.phone ? <a href={`https://wa.me/${c.phone.replace(/^0/, "234").replace(/\D/g, "")}`}>{c.phone}</a> : ""}</td>
                      <td className="right num">{n}</td>
                      <td className="right num">{formatNaira(spent)}</td>
                      <td>{last ? day(new Date(last)) : <span className="muted">None yet</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
        {m.can("customers.manage") ? (
          <section aria-labelledby="add-c" style={{ flex: "1 1 300px", display: "grid", gap: 16 }}>
            <h2 id="add-c" style={{ fontSize: "var(--step-2)" }}>Add a customer</h2>
            <ActionForm action={saveCustomer}>
              <input type="hidden" name="$shop" value={slug} />
              <Field name="name" label="Name" required autoComplete="off" />
              <Field name="phone" label="Phone" type="tel" inputMode="tel" autoComplete="off" hint="Used to find them again and to message them on WhatsApp." />
              <Field name="address" label="Address" autoComplete="off" />
              <Field name="area" label="Area" autoComplete="off" />
              <Field name="note" label="Note" as="textarea" />
              <SubmitButton pending="Adding…">Add customer</SubmitButton>
            </ActionForm>
          </section>
        ) : null}
      </div>
    </>
  );
}
