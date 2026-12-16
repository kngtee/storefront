import Link from "next/link";
import { and, count, eq } from "drizzle-orm";
import { db } from "@/db";
import { members, products } from "@/db/schema";
import { getMembership } from "@/server/membership";
import { SideNav } from "./side-nav";
import { SignOutButton } from "./sign-out-button";

export default async function ManageLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ shop: string }>;
}) {
  const { shop: slug } = await params;
  const m = await getMembership(slug);
  if (!m.member.lastSeenAt || Date.now() - m.member.lastSeenAt.getTime() > 5 * 60_000) {
    await db.update(members).set({ lastSeenAt: new Date() }).where(eq(members.id, m.member.id));
  }
  const [{ waiting }] = await db
    .select({ waiting: count() })
    .from(products)
    .where(and(eq(products.shopId, m.shop.id), eq(products.status, "pending")));

  const base = `/manage/${slug}`;
  const items = [
    { href: base, label: "Today", show: true },
    { href: `${base}/sales`, label: "Sales", show: m.can("sales.record") || m.can("money.view") },
    {
      href: `${base}/products`,
      label: "Products",
      show: true,
      extra: waiting > 0 && m.can("products.approve") ? `${waiting} to review` : undefined,
    },
    { href: `${base}/stock`, label: "Stock", show: true },
    { href: `${base}/money`, label: "Money in and out", show: m.can("money.view") },
    { href: `${base}/customers`, label: "Customers", show: m.can("customers.manage") || m.can("sales.record") },
    { href: `${base}/discounts`, label: "Discounts", show: m.can("discounts.manage") },
    { href: `${base}/suppliers`, label: "Suppliers", show: m.can("suppliers.manage") },
    { href: `${base}/deliveries`, label: "Deliveries", show: m.can("deliveries.update") },
    { href: `${base}/workers`, label: "Workers", show: m.can("workers.manage") },
    { href: `${base}/settings`, label: "Shop settings", show: m.can("shop.settings") },
  ].filter((i) => i.show);

  return (
    <div className="flex min-h-dvh flex-wrap items-start">
      <aside className="sticky top-0 h-dvh flex-[0_0_240px] overflow-y-auto bg-surface px-4 py-5 shadow-[1px_0_0_var(--line)] max-[900px]:static max-[900px]:h-auto max-[900px]:w-full max-[900px]:flex-none max-[900px]:overflow-visible">
        <div className="flex items-center justify-between gap-3 max-[900px]:px-1">
          <p className="font-sign text-[1.625rem] leading-none">{m.shop.name}</p>
          <div className="flex items-center gap-2 max-[900px]:shrink-0">
            <Link
              className="inline-flex min-h-11 items-center text-step--1"
              href={`/${slug}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              View my shop
            </Link>
            <SignOutButton />
          </div>
        </div>
        <div className="mt-4 max-[900px]:mt-3">
          <SideNav items={items.map(({ href, label, extra }) => ({ href, label, extra }))} />
        </div>
        <p className="mt-6 text-step--1 text-muted max-[900px]:hidden">
          Signed in as <b className="font-semibold text-text">{m.member.displayName}</b>,{" "}
          {m.role.name.toLowerCase()}
        </p>
      </aside>
      <main className="min-w-0 flex-1 px-[clamp(var(--s-4),4vw,var(--s-7))] pt-6 pb-7 max-[900px]:w-full max-[900px]:flex-none">
        {children}
      </main>
    </div>
  );
}
