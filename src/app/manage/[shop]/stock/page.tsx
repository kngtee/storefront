import Link from "next/link";
import { asc, eq, ne, and, sql } from "drizzle-orm";
import { db } from "@/db";
import { products, suppliers } from "@/db/schema";
import { ActionForm, Field, SubmitButton } from "@/components/ActionForm";
import { PageHead } from "@/components/PageHead";
import { recordStock } from "@/server/actions/stock";
import { getMembership } from "@/server/membership";

export const metadata = { title: "Stock" };

export default async function StockPage({
  params,
  searchParams,
}: {
  params: Promise<{ shop: string }>;
  searchParams: Promise<{ product?: string }>;
}) {
  const { shop: slug } = await params;
  const { product } = await searchParams;
  const m = await getMembership(slug);
  const list = await db
    .select({ id: products.id, name: products.name, stock: products.stock, reorderAt: products.reorderAt, status: products.status })
    .from(products)
    .where(and(eq(products.shopId, m.shop.id), ne(products.status, "rejected")))
    .orderBy(sql`(${products.stock} <= ${products.reorderAt}) desc`, asc(products.name));
  const supplierList = m.can("suppliers.manage") || m.can("stock.adjust")
    ? await db.select({ id: suppliers.id, name: suppliers.name }).from(suppliers).where(eq(suppliers.shopId, m.shop.id)).orderBy(asc(suppliers.name))
    : [];
  const low = list.filter((p) => p.stock <= p.reorderAt);

  return (
    <>
      <PageHead title="Stock" />
      <div style={{ display: "flex", flexWrap: "wrap", gap: 48, alignItems: "flex-start" }}>
        {m.can("stock.adjust") && list.length > 0 ? (
          <section aria-labelledby="rec-h" style={{ flex: "1 1 320px", display: "grid", gap: 16 }}>
            <h2 id="rec-h" style={{ fontSize: "var(--step-2)" }}>Record a stock change</h2>
            <ActionForm action={recordStock}>
              <input type="hidden" name="$shop" value={slug} />
              <Field name="productId" label="Product" as="select" required defaultValue={product ?? ""} options={[{ value: "", label: "Pick a product" }, ...list.map((p) => ({ value: p.id, label: `${p.name} (${p.stock} now)` }))]} />
              <Field
                name="kind"
                label="What happened"
                as="select"
                required
                options={[
                  { value: "received", label: "New stock arrived" },
                  { value: "damaged", label: "Damaged, expired or missing" },
                  { value: "returned", label: "A customer returned it" },
                  { value: "counted", label: "I counted the shelf" },
                ]}
              />
              <Field name="quantity" label="How many" inputMode="numeric" required hint="For “I counted”, write the total you counted." />
              {supplierList.length ? (
                <Field name="supplierId" label="From which supplier" as="select" options={[{ value: "", label: "Not from a supplier" }, ...supplierList.map((s) => ({ value: s.id, label: s.name }))]} />
              ) : null}
              {m.can("money.record") ? (
                <div className="form-row">
                  <Field name="cost" label="What it cost in total" prefix="₦" inputMode="decimal" hint="Added to money out." />
                  <Field name="dueOn" label="Pay by" type="date" hint="Leave empty if already paid." />
                </div>
              ) : null}
              <Field name="note" label="Note" />
              <SubmitButton pending="Saving…">Save stock change</SubmitButton>
            </ActionForm>
          </section>
        ) : null}

        <section aria-labelledby="levels-h" style={{ flex: "999 1 480px", minWidth: 0, display: "grid", gap: 12 }}>
          <h2 id="levels-h" style={{ fontSize: "var(--step-2)" }}>
            {low.length ? `${low.length} running low` : "Stock levels"}
          </h2>
          {list.length === 0 ? (
            <div className="empty">
              <p>Add products first, then track their stock here.</p>
              <Link className="btn btn-secondary" href={`/manage/${slug}/products/new`}>Add a product</Link>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="table" style={{ minWidth: 480 }}>
                <thead>
                  <tr>
                    <th scope="col" style={{ width: "52%" }}>Product</th>
                    <th scope="col" className="right" style={{ width: "16%" }}>In stock</th>
                    <th scope="col" className="right" style={{ width: "16%" }}>Warn at</th>
                    <th scope="col" style={{ width: "16%" }}><span className="visually-hidden">State</span></th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((p) => {
                    const isLow = p.stock <= p.reorderAt;
                    return (
                      <tr key={p.id}>
                        <th scope="row"><Link href={`/manage/${slug}/products/${p.id}`}>{p.name}</Link></th>
                        <td className="right num" style={isLow ? { color: "var(--danger)", fontWeight: 600 } : undefined}>{p.stock}</td>
                        <td className="right num">{p.reorderAt}</td>
                        <td>{p.stock === 0 ? <span className="status status-bad">Sold out</span> : isLow ? <span className="status status-bad">Low</span> : null}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
