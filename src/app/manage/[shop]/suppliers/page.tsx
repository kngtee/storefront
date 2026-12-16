import { asc, eq, sql } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { ledger, suppliers } from "@/db/schema";
import { ActionForm, Field, SubmitButton } from "@/components/ActionForm";
import { PageHead } from "@/components/PageHead";
import { formatNaira } from "@/lib/money";
import { saveSupplier } from "@/server/actions/people";
import { getMembership } from "@/server/membership";

export const metadata = { title: "Suppliers" };

export default async function SuppliersPage({ params }: { params: Promise<{ shop: string }> }) {
  const { shop: slug } = await params;
  const m = await getMembership(slug);
  if (!m.can("suppliers.manage")) notFound();
  const rows = await db
    .select({
      s: suppliers,
      owed: sql<number>`coalesce(sum(${ledger.amountKobo}) filter (where ${ledger.paid} = false), 0)::int`,
      bought: sql<number>`coalesce(sum(${ledger.amountKobo}) filter (where ${ledger.paid} = true and ${ledger.kind} = 'out'), 0)::int`,
    })
    .from(suppliers)
    .leftJoin(ledger, eq(ledger.supplierId, suppliers.id))
    .where(eq(suppliers.shopId, m.shop.id))
    .groupBy(suppliers.id)
    .orderBy(asc(suppliers.name));
  const showMoney = m.can("money.view");

  return (
    <>
      <PageHead title="Suppliers" />
      <div style={{ display: "flex", flexWrap: "wrap", gap: 48, alignItems: "flex-start" }}>
        <section style={{ flex: "999 1 520px", minWidth: 0 }} aria-label="Supplier list">
          {rows.length === 0 ? (
            <div className="empty"><p>Add the people you buy stock from. Then you can record deliveries from them and what you owe.</p></div>
          ) : (
            <div className="table-wrap">
              <table className="table" style={{ minWidth: 520 }}>
                <thead>
                  <tr>
                    <th scope="col" style={{ width: showMoney ? "34%" : "50%" }}>Supplier</th>
                    <th scope="col" style={{ width: showMoney ? "26%" : "50%" }}>Contact</th>
                    {showMoney ? <th scope="col" className="right" style={{ width: "20%" }}>You owe</th> : null}
                    {showMoney ? <th scope="col" className="right" style={{ width: "20%" }}>Paid so far</th> : null}
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ s, owed, bought }) => (
                    <tr key={s.id}>
                      <th scope="row">{s.name}{s.address ? <p className="muted" style={{ fontSize: 13 }}>{s.address}</p> : null}</th>
                      <td>{[s.contactName, s.phone].filter(Boolean).join(", ")}</td>
                      {showMoney ? <td className="right num" style={owed > 0 ? { fontWeight: 600 } : undefined}>{formatNaira(owed)}</td> : null}
                      {showMoney ? <td className="right num">{formatNaira(bought)}</td> : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
        <section aria-labelledby="add-s" style={{ flex: "1 1 300px", display: "grid", gap: 16 }}>
          <h2 id="add-s" style={{ fontSize: "var(--step-2)" }}>Add a supplier</h2>
          <ActionForm action={saveSupplier}>
            <input type="hidden" name="$shop" value={slug} />
            <Field name="name" label="Business name" required autoComplete="off" />
            <Field name="contactName" label="Who you talk to" autoComplete="off" />
            <Field name="phone" label="Phone" type="tel" inputMode="tel" autoComplete="off" />
            <Field name="address" label="Where they are" autoComplete="off" placeholder="Mile 12 market" />
            <Field name="note" label="Note" as="textarea" hint="What they sell, when they deliver, how they like to be paid." />
            <SubmitButton pending="Adding…">Add supplier</SubmitButton>
          </ActionForm>
        </section>
      </div>
    </>
  );
}
