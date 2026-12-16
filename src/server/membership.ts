import "server-only";
import { cache } from "react";
import { and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { members, roles, shops } from "@/db/schema";
import type { Permission } from "@/lib/permissions";
import { requireUser } from "./session";

export class ForbiddenError extends Error {
  constructor(public permission: Permission) {
    super(`You need the “${permission}” permission for this.`);
  }
}

/**
 * The signed-in person's place in a shop. Every dashboard page and every
 * server action goes through this, so one shop can never read another's data.
 */
export const getMembership = cache(async (shopSlug: string) => {
  const user = await requireUser(`/manage/${shopSlug}`);
  const [row] = await db
    .select({ shop: shops, member: members, role: roles })
    .from(members)
    .innerJoin(shops, eq(shops.id, members.shopId))
    .innerJoin(roles, eq(roles.id, members.roleId))
    .where(and(eq(shops.slug, shopSlug), eq(members.userId, user.id), eq(members.status, "active")))
    .limit(1);
  if (!row) notFound();

  const can = (p: Permission) => row.role.isOwner || row.role.permissions.includes(p);
  return { user, shop: row.shop, member: row.member, role: row.role, can };
});

export type Membership = Awaited<ReturnType<typeof getMembership>>;

/** Use at the top of a server action. Throws if the person may not do this. */
export async function requirePermission(shopSlug: string, permission: Permission) {
  const m = await getMembership(shopSlug);
  if (!m.can(permission)) throw new ForbiddenError(permission);
  return m;
}
