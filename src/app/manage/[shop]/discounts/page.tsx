import { and, asc, desc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { discounts, products } from "@/db/schema";
import { ActionForm, Field, SubmitButton } from "@/components/ActionForm";
import { PageHead } from "@/components/PageHead";
import { PendingButton } from "@/components/PendingButton";
import { formatNaira } from "@/lib/money";
import { day } from "@/lib/words";
import { createDiscount, endDiscount } from "@/server/actions/discounts";
import { getMembership } from "@/server/membership";

export const metadata = { title: "Discounts" };

export default async function DiscountsPage({ params }: { params: Promise<{ shop: string }> }) {
  const { shop: slug } = await params;
  const m = await getMembership(slug);
  if (!m.can("discounts.manage")) notFound();
  const rows = await db
    .select({ d: discounts, product: products.name })
    .from(discounts)
    .leftJoin(products, eq(products.id, discounts.productId))
    .where(eq(discounts.shopId, m.shop.id))
    .orderBy(desc(discounts.active), desc(discounts.createdAt));
  const productList = await db.select({ id: products.id, name: products.name }).from(products).where(and(eq(products.shopId, m.shop.id), eq(products.status, "approved"))).orderBy(asc(products.name));
  const now = Date.now();

  return (
    <>
      <PageHead title="Discounts" />
      <div style={{ display: "flex", flexWrap: "wrap", gap: 48, alignItems: "flex-start" }}>
        <section style={{ flex: "999 1 520px", minWidth: 0 }} aria-label="Discount list">
          {rows.length === 0 ? (
            <div className="empty"><p>No discounts yet. A discount on one product shows its old price crossed out on your shelves.</p></div>
          ) : (
            <div className="table-wrap">
              <table className="table" style={{ minWidth: 600 }}>
                <thead><tr><th scope="col" style={{ width: "30%" }}>Discount</th><th scope="col" style={{ width: "24%" }}>On</th><th scope="col" style={{ width: "26%" }}>Running</th><th scope="col" style={{ width: "20%" }}><span className="visually-hidden">Action</span></th></tr></thead>
                <tbody>
                  {rows.map(({ d, product }) => {
                    const ended = !d.active || (d.endsAt && d.endsAt.getTime() < now);
                    const upcoming = d.startsAt.getTime() > now;
                    return (
                      <tr key={d.id}>
                        <th scope="row">
                          {d.name}
                          <p className="muted" style={{ fontSize: 13 }}>
                            {d.kind === "percent" ? `${d.value}% off` : `${formatNaira(d.value)} off`}
                            {d.code ? `, code ${d.code}` : ""}
                            {d.minSpendKobo ? `, baskets over ${formatNaira(d.minSpendKobo)}` : ""}
                          </p>
                        </th>
                        <td>{product ?? "The whole basket"}</td>
                        <td>
                          {ended ? <span className="status status-off">Ended</span> : upcoming ? <span className="status status-wait">Starts {day(d.startsAt)}</span> : <span className="status status-good">{d.endsAt ? `Until ${day(d.endsAt)}` : "Running, no end date"}</span>}
                        </td>
                        <td className="right">
                          {!ended ? (
                            <form action={endDiscount}><input type="hidden" name="$shop" value={slug} /><input type="hidden" name="$id" value={d.id} /><PendingButton pending="Ending…" variant="quiet" small>End it now</PendingButton></form>
                          ) : null}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
        <section aria-labelledby="add-d" style={{ flex: "1 1 320px", display: "grid", gap: 16 }}>
          <h2 id="add-d" style={{ fontSize: "var(--step-2)" }}>New discount</h2>
          <ActionForm action={createDiscount}>
            <input type="hidden" name="$shop" value={slug} />
            <Field name="name" label="Name" required placeholder="Christmas week" />
            <Field name="productId" label="On" as="select" options={[{ value: "", label: "The whole basket" }, ...productList.map((p) => ({ value: p.id, label: p.name }))]} />
            <Field name="kind" label="Type" as="select" options={[{ value: "percent", label: "Percent off" }, { value: "amount", label: "Naira off" }]} />
            <div className="form-row">
              <Field name="percent" label="Percent off" inputMode="numeric" hint="For percent discounts." />
              <Field name="amount" label="Naira off" prefix="₦" inputMode="decimal" hint="For naira discounts." />
            </div>
            <Field name="code" label="Code customers type" hint="Leave empty to apply it on its own." autoComplete="off" />
            <Field name="minSpend" label="Only for baskets over" prefix="₦" inputMode="decimal" />
            <div className="form-row">
              <Field name="startsAt" label="Starts" type="date" hint="Empty means today." />
              <Field name="endsAt" label="Ends after" type="date" />
            </div>
            <SubmitButton pending="Saving…">Start discount</SubmitButton>
          </ActionForm>
        </section>
      </div>
    </>
  );
}
