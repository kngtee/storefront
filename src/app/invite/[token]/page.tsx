import type { Metadata } from "next";
import { and, eq } from "drizzle-orm";
import { notFound, redirect } from "next/navigation";
import { db } from "@/db";
import { members, roles, shops } from "@/db/schema";
import { PendingButton } from "@/components/PendingButton";
import { requireUser } from "@/server/session";
import styles from "../../auth.module.css";

export const metadata: Metadata = { title: "Join a shop" };

export default async function AcceptInvite({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const user = await requireUser(`/invite/${token}`);
  const [row] = await db
    .select({ member: members, shop: shops, role: roles })
    .from(members)
    .innerJoin(shops, eq(shops.id, members.shopId))
    .innerJoin(roles, eq(roles.id, members.roleId))
    .where(and(eq(members.inviteToken, token), eq(members.status, "invited")))
    .limit(1);
  if (!row) notFound();

  async function accept() {
    "use server";
    const [already] = await db
      .select({ id: members.id })
      .from(members)
      .where(and(eq(members.shopId, row.shop.id), eq(members.userId, user.id)))
      .limit(1);
    if (!already) {
      await db
        .update(members)
        .set({ userId: user.id, status: "active", inviteToken: null, displayName: row.member.displayName || user.name })
        .where(eq(members.id, row.member.id));
    }
    redirect(`/manage/${row.shop.slug}`);
  }

  return (
    <main className={styles.wrap}>
      <h1 className={styles.title}>Join {row.shop.name}</h1>
      <p>
        You’ve been added as <b>{row.role.name}</b>. You’ll be signed in as {user.email}.
      </p>
      <form action={accept}>
        <PendingButton pending="Joining…">Join the shop</PendingButton>
      </form>
    </main>
  );
}
