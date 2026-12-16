import Link from "next/link";
import { and, asc, desc, eq, gte, lt } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { ledger, suppliers } from "@/db/schema";
import { ActionForm, Field, SubmitButton } from "@/components/ActionForm";
import { PageHead } from "@/components/PageHead";
import { PendingButton } from "@/components/PendingButton";
import { formatNaira } from "@/lib/money";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, day } from "@/lib/words";
import { addEntry, markPaid } from "@/server/actions/money";
import { getMembership } from "@/server/membership";
import { lagosNow, monthRange, moneyTotals } from "@/server/reports";

export const metadata = { title: "Money in and out" };

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export default async function MoneyPage({
  params,
  searchParams,
}: {
  params: Promise<{ shop: string }>;
  searchParams: Promise<{ month?: string }>;
}) {
  const { shop: slug } = await params;
  const { month } = await searchParams;
  const m = await getMembership(slug);
  if (!m.can("money.view")) notFound();

  const now = lagosNow();
  const [y, mo] = /^\d{4}-\d{2}$/.test(month ?? "") ? month!.split("-").map(Number) : [now.year, now.month0 + 1];
  const { start, end } = monthRange(y, mo - 1);
  const totals = await moneyTotals(m.shop.id, start, end);
  const prev = new Date(Date.UTC(y, mo - 2, 1));
  const next = new Date(Date.UTC(y, mo, 1));
  const key = (d: Date) => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  const isCurrent = y === now.year && mo === now.month0 + 1;

  const entries = await db
    .select({ e: ledger, supplier: suppliers.name })
    .from(ledger)
    .leftJoin(suppliers, eq(suppliers.id, ledger.supplierId))
    .where(and(eq(ledger.shopId, m.shop.id), eq(ledger.paid, true), gte(ledger.occurredAt, start), lt(ledger.occurredAt, end)))
    .orderBy(desc(ledger.occurredAt))
    .limit(300);
  const owed = await db
    .select({ e: ledger, supplier: suppliers.name })
    .from(ledger)
    .leftJoin(suppliers, eq(suppliers.id, ledger.supplierId))
    .where(and(eq(ledger.shopId, m.shop.id), eq(ledger.paid, false)))
    .orderBy(asc(ledger.dueOn));
  const supplierList = await db.select({ id: suppliers.id, name: suppliers.name }).from(suppliers).where(eq(suppliers.shopId, m.shop.id)).orderBy(asc(suppliers.name));
  const outCats = totals.byCategory.filter((c) => c.kind === "out").sort((a, b) => b.total - a.total);

  return (
    <>
      <PageHead title="Money in and out" kicker={`${MONTHS[mo - 1]} ${y}`}>
        <Link className="btn btn-quiet" href={`?month=${key(prev)}`}>Previous month</Link>
        {!isCurrent ? <Link className="btn btn-quiet" href={`?month=${key(next)}`}>Next month</Link> : null}
      </PageHead>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 48, alignItems: "flex-start" }}>
        <div style={{ flex: "999 1 520px", minWidth: 0, display: "grid", gap: 40 }}>
          <section aria-label="Totals" style={{ background: "var(--surface)", borderRadius: 12, padding: 28, display: "grid", gap: 16 }}>
            <div>
              <p className="muted">Profit</p>
              <p className="num" style={{ fontSize: "var(--step-4)", fontWeight: 600, lineHeight: 1, letterSpacing: "-0.02em", color: totals.profit < 0 ? "var(--danger)" : undefined }}>
                {formatNaira(totals.profit)}
              </p>
            </div>
            <table className="num" style={{ borderCollapse: "separate", borderSpacing: 0, width: "100%", maxWidth: 420 }}>
              <tbody>
                <tr><th scope="row" style={{ textAlign: "left", fontWeight: 400, padding: "4px 0", width: "55%" }}>Money in</th><td style={{ textAlign: "right" }}>{formatNaira(totals.moneyIn)}</td></tr>
                <tr><th scope="row" style={{ textAlign: "left", fontWeight: 400, padding: "4px 0" }}>Money out</th><td style={{ textAlign: "right" }}>{formatNaira(totals.moneyOut)}</td></tr>
                {outCats.map((c) => (
                  <tr key={c.category}>
                    <th scope="row" style={{ textAlign: "left", fontWeight: 400, padding: "2px 0 2px 16px", color: "var(--text-muted)", fontSize: 15 }}>{c.category}</th>
                    <td style={{ textAlign: "right", color: "var(--text-muted)", fontSize: 15 }}>{formatNaira(c.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          {owed.length ? (
            <section aria-labelledby="owed-h" style={{ display: "grid", gap: 12 }}>
              <h2 id="owed-h" style={{ fontSize: "var(--step-2)" }}>Still to pay</h2>
              <div className="table-wrap">
                <table className="table" style={{ minWidth: 520 }}>
                  <thead><tr><th scope="col" style={{ width: "34%" }}>To</th><th scope="col" style={{ width: "22%" }}>Due</th><th scope="col" className="right" style={{ width: "22%" }}>Amount</th><th scope="col" style={{ width: "22%" }}><span className="visually-hidden">Action</span></th></tr></thead>
                  <tbody>
                    {owed.map(({ e, supplier }) => {
                      const late = e.dueOn && e.dueOn.getTime() < Date.now();
                      return (
                        <tr key={e.id}>
                          <th scope="row">{supplier ?? e.category}{e.note ? <p className="muted" style={{ fontSize: 13 }}>{e.note}</p> : null}</th>
                          <td style={late ? { color: "var(--danger)", fontWeight: 600 } : undefined}>{late ? `Late, was due ${day(e.dueOn)}` : day(e.dueOn)}</td>
                          <td className="right num">{formatNaira(e.amountKobo)}</td>
                          <td className="right">
                            {m.can("money.record") ? (
                              <form action={markPaid}><input type="hidden" name="$shop" value={slug} /><input type="hidden" name="$id" value={e.id} /><PendingButton pending="Saving…" variant="quiet" small>Mark paid</PendingButton></form>
                            ) : null}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          ) : null}

          <section aria-labelledby="book-h" style={{ display: "grid", gap: 12 }}>
            <h2 id="book-h" style={{ fontSize: "var(--step-2)" }}>The book for {MONTHS[mo - 1]}</h2>
            {entries.length === 0 ? (
              <div className="empty"><p>Nothing recorded this month.</p></div>
            ) : (
              <div className="table-wrap">
                <table className="table" style={{ minWidth: 560 }}>
                  <thead><tr><th scope="col" style={{ width: "18%" }}>Date</th><th scope="col" style={{ width: "46%" }}>What for</th><th scope="col" className="right" style={{ width: "18%" }}>In</th><th scope="col" className="right" style={{ width: "18%" }}>Out</th></tr></thead>
                  <tbody>
                    {entries.map(({ e, supplier }) => (
                      <tr key={e.id}>
                        <td>{day(e.occurredAt)}</td>
                        <th scope="row">{e.category}{e.note || supplier ? <span className="muted">, {[supplier, e.note].filter(Boolean).join(", ")}</span> : null}</th>
                        <td className="right num">{e.kind === "in" ? formatNaira(e.amountKobo) : ""}</td>
                        <td className="right num">{e.kind === "out" ? formatNaira(e.amountKobo) : ""}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        {m.can("money.record") ? (
          <section aria-labelledby="add-h" style={{ flex: "1 1 320px", display: "grid", gap: 16 }}>
            <h2 id="add-h" style={{ fontSize: "var(--step-2)" }}>Record money</h2>
            <p className="muted" style={{ fontSize: 15 }}>Sales are added for you when they’re paid. Use this for everything else.</p>
            <ActionForm action={addEntry}>
              <input type="hidden" name="$shop" value={slug} />
              <Field name="kind" label="Money" as="select" options={[{ value: "out", label: "Going out" }, { value: "in", label: "Coming in" }]} />
              <Field
                name="category"
                label="What for"
                as="select"
                required
                options={[
                  ...EXPENSE_CATEGORIES.map((c) => ({ value: c, label: `${c} (out)` })),
                  ...INCOME_CATEGORIES.map((c) => ({ value: c, label: `${c} (in)` })),
                ]}
              />
              <Field name="amount" label="Amount" prefix="₦" inputMode="decimal" required />
              <Field name="date" label="Date" type="date" hint="Leave empty for today." />
              {supplierList.length ? (
                <Field name="supplierId" label="Supplier" as="select" options={[{ value: "", label: "Not a supplier" }, ...supplierList.map((s) => ({ value: s.id, label: s.name }))]} />
              ) : null}
              <Field name="dueOn" label="Not paid yet? Pay by" type="date" />
              <Field name="note" label="Note" />
              <SubmitButton pending="Saving…">Save</SubmitButton>
            </ActionForm>
          </section>
        ) : null}
      </div>
    </>
  );
}
