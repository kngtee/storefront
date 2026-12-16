import Link from "next/link";
import QRCode from "qrcode";
import { and, count, desc, eq, gte } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { linkVisits, members, products, stockMovements } from "@/db/schema";
import { ActionForm, Field, SubmitButton } from "@/components/ActionForm";
import { PageHead } from "@/components/PageHead";
import { PendingButton } from "@/components/PendingButton";
import { ProductStatus } from "@/components/StatusWord";
import { formatNaira } from "@/lib/money";
import { SOURCE_NAME, STOCK_REASON, when } from "@/lib/words";
import { imageUrl, productUrl } from "@/lib/urls";
import { approveProduct, sendBackProduct, submitForReview, takeOffShelves, updateProduct } from "@/server/actions/products";
import { getMembership } from "@/server/membership";
import { applyDiscount, productDiscountMap } from "@/server/pricing";
import { shopAisles } from "@/server/queries";
import { ProductForm } from "../product-form";
import { SharePanel } from "./share-panel";

export const metadata = { title: "Product" };

const SAVED: Record<string, string> = {
  approved: "It’s on the shelves. Share the link below.",
  pending: "Sent for approval. You’ll see it on the shelves once the owner or a manager approves it.",
  draft: "Saved as a draft. Customers can’t see it yet.",
};

export default async function ProductPage({
  params,
  searchParams,
}: {
  params: Promise<{ shop: string; id: string }>;
  searchParams: Promise<{ saved?: string }>;
}) {
  const { shop: slug, id } = await params;
  const { saved } = await searchParams;
  const m = await getMembership(slug);
  const [p] = await db
    .select()
    .from(products)
    .where(and(eq(products.id, id), eq(products.shopId, m.shop.id)))
    .limit(1);
  if (!p) notFound();

  const hidden = (
    <>
      <input type="hidden" name="$shop" value={slug} />
      <input type="hidden" name="$id" value={p.id} />
    </>
  );

  let share: React.ReactNode = null;
  if (p.status === "approved") {
    const discount = (await productDiscountMap(m.shop.id)).get(p.id);
    const now = applyDiscount(p.priceKobo, discount);
    const week = new Date(Date.now() - 7 * 864e5);
    const visits = await db
      .select({ source: linkVisits.source, n: count() })
      .from(linkVisits)
      .where(and(eq(linkVisits.productId, p.id), gte(linkVisits.createdAt, week)))
      .groupBy(linkVisits.source);
    const total = visits.reduce((a, v) => a + v.n, 0);
    const top = [...visits].sort((a, b) => b.n - a.n)[0];
    const plain = productUrl(slug, p.slug);
    const qr = await QRCode.toString(productUrl(slug, p.slug, "qr"), { type: "svg", margin: 2, color: { dark: "#14202b", light: "#ffffff" } });

    share = (
      <div style={{ display: "grid", gap: 12 }}>
        <SharePanel
          plainUrl={plain}
          links={{
            copy: productUrl(slug, p.slug, "link"),
            native: productUrl(slug, p.slug, "phone"),
            whatsapp: productUrl(slug, p.slug, "whatsapp"),
            facebook: productUrl(slug, p.slug, "facebook"),
            x: productUrl(slug, p.slug, "x"),
            telegram: productUrl(slug, p.slug, "telegram"),
          }}
          message={`${p.name}, ${formatNaira(now)} at ${m.shop.name}.`}
          shopName={m.shop.name}
          productName={p.name}
          price={formatNaira(now)}
          oldPrice={now < p.priceKobo ? formatNaira(p.priceKobo) : undefined}
          photo={imageUrl(p.imagePath)}
          qrDataUrl={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(qr)}`}
        />
        <p className="muted" style={{ fontSize: 14 }}>
          {total === 0
            ? "Nobody has opened the link this week yet."
            : `Opened ${total} ${total === 1 ? "time" : "times"} this week${top && top.source !== "direct" ? `, most from ${SOURCE_NAME[top.source] ?? top.source}` : ""}.`}
        </p>
      </div>
    );
  }

  const history = await db
    .select({ s: stockMovements, who: members.displayName })
    .from(stockMovements)
    .leftJoin(members, eq(members.id, stockMovements.memberId))
    .where(eq(stockMovements.productId, p.id))
    .orderBy(desc(stockMovements.createdAt))
    .limit(8);

  return (
    <>
      <PageHead title={p.name}>
        <ProductStatus status={p.status} />
      </PageHead>

      {saved && SAVED[saved] ? (
        <p role="status" className="notice notice-success" style={{ marginBottom: 24, maxWidth: "40rem" }}>
          {SAVED[saved]}
        </p>
      ) : null}

      {p.status === "rejected" && p.reviewNote ? (
        <div className="notice notice-error" style={{ marginBottom: 24, maxWidth: "40rem" }}>
          <p>Sent back: {p.reviewNote}</p>
        </div>
      ) : null}

      <div style={{ display: "flex", flexWrap: "wrap", gap: 40, alignItems: "flex-start" }}>
        <div style={{ flex: "999 1 420px", minWidth: 0, display: "grid", gap: 40 }}>
          {p.status === "pending" && m.can("products.approve") ? (
            <section id="review" aria-labelledby="review-h" style={{ background: "var(--surface)", borderRadius: 12, padding: 24, display: "grid", gap: 16, maxWidth: "40rem" }}>
              <h2 id="review-h" style={{ fontSize: "var(--step-2)" }}>Waiting for your approval</h2>
              <form action={approveProduct}>
                {hidden}
                <PendingButton pending="Putting on the shelves…">Approve and put on the shelves</PendingButton>
              </form>
              <ActionForm action={sendBackProduct}>
                {hidden}
                <Field name="note" label="Or send it back with a note" as="textarea" required placeholder="The photo is blurry, please take another." />
                <SubmitButton variant="secondary" pending="Sending back…">Send back</SubmitButton>
              </ActionForm>
            </section>
          ) : null}

          {m.can("products.edit") ? (
            <section aria-labelledby="edit-h" style={{ display: "grid", gap: 16 }}>
              <h2 id="edit-h" style={{ fontSize: "var(--step-2)" }}>Details</h2>
              <ProductForm
                shopSlug={slug}
                action={updateProduct}
                aisles={await shopAisles(m.shop.id)}
                product={p}
                canApprove={m.can("products.approve")}
                canChangePrice={m.can("prices.edit")}
              />
            </section>
          ) : null}

          <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
            {(p.status === "draft" || p.status === "rejected") && m.can("products.edit") ? (
              <form action={submitForReview}>
                {hidden}
                <PendingButton pending="Sending…" variant="secondary">Send for approval</PendingButton>
              </form>
            ) : null}
            {p.status === "approved" && m.can("products.approve") ? (
              <form action={takeOffShelves}>
                {hidden}
                <PendingButton pending="Taking off…" variant="danger">Take it off the shelves</PendingButton>
              </form>
            ) : null}
          </div>

          <section aria-labelledby="stock-h" style={{ display: "grid", gap: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", flexWrap: "wrap", gap: 8 }}>
              <h2 id="stock-h" style={{ fontSize: "var(--step-2)" }}>
                Stock: <span className="num">{p.stock}</span>
              </h2>
              {m.can("stock.adjust") ? (
                <Link className="link-btn" href={`/manage/${slug}/stock?product=${p.id}`}>Receive or adjust stock</Link>
              ) : null}
            </div>
            {history.length ? (
              <div className="table-wrap">
                <table className="table" style={{ minWidth: 480 }}>
                  <thead>
                    <tr>
                      <th scope="col" style={{ width: "30%" }}>When</th>
                      <th scope="col" style={{ width: "40%" }}>What happened</th>
                      <th scope="col" className="right" style={{ width: "15%" }}>Change</th>
                      <th scope="col" className="right" style={{ width: "15%" }}>Left</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.map(({ s, who }) => (
                      <tr key={s.id}>
                        <td>{when(s.createdAt)}</td>
                        <td>
                          {s.note ?? STOCK_REASON[s.reason]}
                          {who ? <span className="muted">, {who}</span> : null}
                        </td>
                        <td className="right num">{s.change > 0 ? `+${s.change}` : s.change}</td>
                        <td className="right num">{s.stockAfter}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="muted">No stock changes yet.</p>
            )}
          </section>
        </div>

        <div style={{ flex: "1 1 340px", position: "sticky", top: 24 }}>{share}</div>
      </div>
    </>
  );
}
