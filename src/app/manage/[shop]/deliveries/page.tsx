import Link from "next/link";
import { and, desc, eq, inArray } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { customers, deliveries, members, orders, roles } from "@/db/schema";
import { DeliveryStatus } from "@/components/OrderStatus";
import { PageHead } from "@/components/PageHead";
import { PendingButton } from "@/components/PendingButton";
import { formatNaira } from "@/lib/money";
import { updateDelivery } from "@/server/actions/deliveries";
import { getMembership } from "@/server/membership";

export const metadata = { title: "Deliveries" };

export default async function DeliveriesPage({
  params,
  searchParams,
}: {
  params: Promise<{ shop: string }>;
  searchParams: Promise<{ show?: string }>;
}) {
  const { shop: slug } = await params;
  const { show } = await searchParams;
  const m = await getMembership(slug);
  const done = show === "done";
  const rider = alias(members, "rider");
  const rows = await db
    .select({ d: deliveries, o: orders, customer: customers.name, phone: customers.phone, rider: rider.displayName })
    .from(deliveries)
    .innerJoin(orders, eq(orders.id, deliveries.orderId))
    .leftJoin(customers, eq(customers.id, orders.customerId))
    .leftJoin(rider, eq(rider.id, deliveries.riderId))
    .where(
      and(
        eq(deliveries.shopId, m.shop.id),
        inArray(deliveries.status, done ? ["delivered"] : ["waiting", "assigned", "on_the_way", "failed"]),
      ),
    )
    .orderBy(desc(deliveries.createdAt))
    .limit(100);

  const crew = await db
    .select({ id: members.id, name: members.displayName, perms: roles.permissions, owner: roles.isOwner })
    .from(members)
    .innerJoin(roles, eq(roles.id, members.roleId))
    .where(and(eq(members.shopId, m.shop.id), eq(members.status, "active")));
  const riders = crew.filter((c) => c.owner || c.perms.includes("deliveries.update"));

  return (
    <>
      <PageHead title="Deliveries" />
      <nav aria-label="Filter deliveries" style={{ display: "flex", gap: 24, marginBottom: 12 }}>
        <Link className="link-btn" href="?" aria-current={!done ? "page" : undefined} style={!done ? undefined : { fontWeight: 400, textDecoration: "none", color: "var(--text-muted)" }}>
          To deliver
        </Link>
        <Link className="link-btn" href="?show=done" aria-current={done ? "page" : undefined} style={done ? undefined : { fontWeight: 400, textDecoration: "none", color: "var(--text-muted)" }}>
          Delivered
        </Link>
      </nav>
      {rows.length === 0 ? (
        <div className="empty"><p>{done ? "Nothing delivered yet." : "Nothing to deliver right now."}</p></div>
      ) : (
        <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 12, maxWidth: "56rem" }}>
          {rows.map(({ d, o, customer, phone, rider: riderName }) => {
            const hidden = (
              <>
                <input type="hidden" name="$shop" value={slug} />
                <input type="hidden" name="$id" value={d.id} />
              </>
            );
            return (
              <li key={d.id} style={{ background: "var(--surface)", borderRadius: 12, padding: 20, display: "grid", gap: 12 }}>
                <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 8 }}>
                  <p>
                    <Link href={`/manage/${slug}/sales/${o.id}`} className="num" style={{ fontWeight: 600 }}>#{o.number}</Link> for {customer ?? "a customer"}
                    {phone ? <>, <a href={`tel:${phone}`}>{phone}</a></> : null}
                  </p>
                  <DeliveryStatus status={d.status} />
                </div>
                <p>{[d.address, d.area].filter(Boolean).join(", ")}</p>
                <p className="muted" style={{ fontSize: 14 }}>
                  {o.paidAt ? `Paid, ${formatNaira(o.totalKobo)}` : `Collect ${formatNaira(o.totalKobo)} on delivery`}
                  {riderName ? `. Rider: ${riderName}` : ""}
                </p>
                {!done ? (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "end" }}>
                    {d.status === "waiting" || d.status === "assigned" ? (
                      <form action={updateDelivery} style={{ display: "flex", gap: 8, alignItems: "end", flexWrap: "wrap" }}>
                        {hidden}
                        <input type="hidden" name="step" value="assign" />
                        <div className="field">
                          <label htmlFor={`r-${d.id}`}>Rider</label>
                          <select id={`r-${d.id}`} name="riderId" defaultValue={d.riderId ?? ""} required>
                            <option value="" disabled>Pick a rider</option>
                            {riders.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                          </select>
                        </div>
                        <PendingButton pending="Assigning…" variant="quiet" small name="step" value="assign">
              Assign
            </PendingButton>
                      </form>
                    ) : null}
                    {d.status === "assigned" || d.status === "waiting" ? (
                      <form action={updateDelivery}>{hidden}<input type="hidden" name="step" value="left" /><PendingButton pending="Saving…" variant="secondary" small name="step" value="left">Left the shop</PendingButton></form>
                    ) : null}
                    {d.status === "on_the_way" ? (
                      <>
                        <form action={updateDelivery}>{hidden}<input type="hidden" name="step" value="delivered" /><PendingButton pending="Saving…" name="step" value="delivered">{o.paidAt ? "Delivered" : "Delivered and paid"}</PendingButton></form>
                        <form action={updateDelivery}>{hidden}<input type="hidden" name="step" value="failed" /><PendingButton pending="Saving…" variant="quiet" small name="step" value="failed">Couldn’t deliver</PendingButton></form>
                      </>
                    ) : null}
                    {d.status === "failed" ? (
                      <form action={updateDelivery}>{hidden}<input type="hidden" name="step" value="retry" /><PendingButton pending="Saving…" variant="secondary" small name="step" value="retry">Try again</PendingButton></form>
                    ) : null}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
