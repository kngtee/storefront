import Link from "next/link";
import { and, asc, count, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { aisles, members, products } from "@/db/schema";
import { PageHead } from "@/components/PageHead";
import { PendingButton } from "@/components/PendingButton";
import { ProductStatus } from "@/components/StatusWord";
import { Thumb } from "@/components/Thumb";
import { formatNaira } from "@/lib/money";
import { approveProduct } from "@/server/actions/products";
import { getMembership } from "@/server/membership";

export const metadata = { title: "Products" };

const TABS = [
  { key: "all", label: "All" },
  { key: "pending", label: "Waiting for approval" },
  { key: "approved", label: "On the shelves" },
  { key: "draft", label: "Drafts and sent back" },
] as const;

export default async function ProductsPage({
  params,
  searchParams,
}: {
  params: Promise<{ shop: string }>;
  searchParams: Promise<{ show?: string }>;
}) {
  const { shop: slug } = await params;
  const { show } = await searchParams;
  const m = await getMembership(slug);

  const counts = await db
    .select({ status: products.status, n: count() })
    .from(products)
    .where(eq(products.shopId, m.shop.id))
    .groupBy(products.status);
  const n = (s: string) => counts.find((c) => c.status === s)?.n ?? 0;
  const total = counts.reduce((a, c) => a + c.n, 0);
  const tabCount = { all: total, pending: n("pending"), approved: n("approved"), draft: n("draft") + n("rejected") };
  const tab = (TABS.find((t) => t.key === show)?.key ?? (tabCount.pending > 0 && m.can("products.approve") ? "pending" : "all")) as (typeof TABS)[number]["key"];

  const rows = await db
    .select({ p: products, aisle: aisles.name, addedBy: members.displayName })
    .from(products)
    .leftJoin(aisles, eq(aisles.id, products.aisleId))
    .leftJoin(members, eq(members.id, products.createdBy))
    .where(eq(products.shopId, m.shop.id))
    .orderBy(desc(products.updatedAt), asc(products.name));
  const shown = rows.filter(({ p }) =>
    tab === "all" ? true : tab === "draft" ? p.status === "draft" || p.status === "rejected" : p.status === tab,
  );

  return (
    <>
      <PageHead title="Products">
        {m.can("products.edit") ? (
          <Link className="btn btn-primary" href={`/manage/${slug}/products/new`}>
            Add a product
          </Link>
        ) : null}
      </PageHead>

      <nav aria-label="Filter products" style={{ display: "flex", flexWrap: "wrap", gap: "4px 24px", marginBottom: 12 }}>
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={`?show=${t.key}`}
            aria-current={t.key === tab ? "page" : undefined}
            className="link-btn"
            style={
              t.key === tab
                ? { textDecorationThickness: 2, textUnderlineOffset: 6 }
                : { textDecoration: "none", fontWeight: 400, color: "var(--text-muted)" }
            }
          >
            {t.label} <span className="num" style={{ marginLeft: 6 }}>{tabCount[t.key]}</span>
          </Link>
        ))}
      </nav>

      {shown.length === 0 ? (
        <div className="empty">
          <p>{tab === "pending" ? "Nothing is waiting for approval." : "No products here yet."}</p>
          {m.can("products.edit") && tab !== "pending" ? (
            <Link className="btn btn-secondary" href={`/manage/${slug}/products/new`}>
              Add your first product
            </Link>
          ) : null}
        </div>
      ) : (
        <div className="table-wrap">
          <table className="table" style={{ minWidth: 680 }}>
            <thead>
              <tr>
                <th scope="col" style={{ width: "38%" }}>Product</th>
                <th scope="col" className="right" style={{ width: "12%" }}>Price</th>
                <th scope="col" className="right" style={{ width: "10%" }}>Stock</th>
                <th scope="col" style={{ width: "20%" }}>Status</th>
                <th scope="col" className="right" style={{ width: "20%" }}>
                  <span className="visually-hidden">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {shown.map(({ p, aisle, addedBy }) => (
                <tr key={p.id}>
                  <th scope="row">
                    <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                      <Thumb path={p.imagePath} />
                      <div>
                        <Link href={`/manage/${slug}/products/${p.id}`}>{p.name}</Link>
                        <p className="muted" style={{ fontSize: 13 }}>
                          {[aisle, addedBy ? `added by ${addedBy}` : null].filter(Boolean).join(", ")}
                        </p>
                      </div>
                    </div>
                  </th>
                  <td className="right num">{formatNaira(p.priceKobo)}</td>
                  <td className="right num" style={p.stock <= p.reorderAt ? { color: "var(--danger)", fontWeight: 600 } : undefined}>
                    {p.stock}
                  </td>
                  <td>
                    <ProductStatus status={p.status} />
                  </td>
                  <td className="right">
                    {p.status === "pending" && m.can("products.approve") ? (
                      <div style={{ display: "flex", gap: 6, justifyContent: "flex-end", flexWrap: "wrap" }}>
                        <form action={approveProduct}>
                          <input type="hidden" name="$shop" value={slug} />
                          <input type="hidden" name="$id" value={p.id} />
                          <PendingButton pending="Approving…" variant="secondary" small>Approve</PendingButton>
                        </form>
                        <Link className="btn btn-sm btn-quiet" href={`/manage/${slug}/products/${p.id}#review`}>
                          Send back
                        </Link>
                      </div>
                    ) : p.status === "approved" ? (
                      <Link className="link-btn" href={`/manage/${slug}/products/${p.id}#share`}>
                        Share
                      </Link>
                    ) : (
                      <Link className="link-btn" href={`/manage/${slug}/products/${p.id}`}>
                        Open
                      </Link>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {m.can("products.approve") ? (
        <p className="muted measure" style={{ marginTop: 16 }}>
          Approved products go on the shelves straight away and get a link you can share. Sending one back shows your note to
          the person who added it.
        </p>
      ) : (
        <p className="muted measure" style={{ marginTop: 16 }}>
          Products you add wait for the owner or a manager to approve them before customers can see them.
        </p>
      )}
    </>
  );
}
