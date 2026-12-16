import Link from "next/link";
import { eq, and } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { members, shops } from "@/db/schema";
import { requireUser } from "@/server/session";
import styles from "../auth.module.css";

export default async function MyShops() {
  const user = await requireUser("/manage");
  const mine = await db
    .select({ slug: shops.slug, name: shops.name })
    .from(members)
    .innerJoin(shops, eq(shops.id, members.shopId))
    .where(and(eq(members.userId, user.id), eq(members.status, "active")));
  if (mine.length === 0) redirect("/new-shop");
  if (mine.length === 1) redirect(`/manage/${mine[0].slug}`);
  return (
    <main className={styles.wrap}>
      <h1 className={styles.title}>Your shops</h1>
      <ul>
        {mine.map((s) => (
          <li key={s.slug}>
            <Link className="link-btn" href={`/manage/${s.slug}`}>
              {s.name}
            </Link>
          </li>
        ))}
      </ul>
      <Link href="/new-shop">Open another shop</Link>
    </main>
  );
}
