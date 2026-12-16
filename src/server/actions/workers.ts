"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { randomBytes } from "node:crypto";
import { db } from "@/db";
import { members, roles } from "@/db/schema";
import { fail, guarded, optionalText, text, type FormState } from "@/lib/form";
import { isPermission } from "@/lib/permissions";
import { APP_URL } from "@/lib/urls";
import { requirePermission } from "../membership";

async function shopRole(shopId: string, roleId: string) {
  const [r] = await db.select().from(roles).where(and(eq(roles.id, roleId), eq(roles.shopId, shopId))).limit(1);
  return r;
}

export const inviteWorker = guarded(async (_prev: FormState, fd: FormData) => {
  const m = await requirePermission(text(fd, "$shop"), "workers.manage");
  const name = text(fd, "name");
  const role = await shopRole(m.shop.id, text(fd, "roleId"));
  const errors: Record<string, string> = {};
  if (name.length < 2) errors.name = "Write their name.";
  if (!role) errors.roleId = "Pick a role.";
  if (role?.isOwner && !m.role.isOwner) errors.roleId = "Only the owner can add another owner.";
  if (Object.keys(errors).length) return fail(fd, errors);
  const token = randomBytes(18).toString("base64url");
  await db.insert(members).values({
    shopId: m.shop.id,
    roleId: role!.id,
    displayName: name,
    phone: optionalText(fd, "phone"),
    invitedEmail: optionalText(fd, "email"),
    inviteToken: token,
    status: "invited",
  });
  revalidatePath(`/manage/${m.shop.slug}/workers`);
  return {
    status: "success",
    message: `Invite ready. Send ${name} this link: ${APP_URL}/invite/${token}`,
    at: Date.now(),
  };
});

export async function changeWorkerRole(fd: FormData) {
  const m = await requirePermission(text(fd, "$shop"), "workers.manage");
  const role = await shopRole(m.shop.id, text(fd, "roleId"));
  const memberId = text(fd, "$id");
  if (!role || memberId === m.member.id) return;
  if (role.isOwner && !m.role.isOwner) return;
  const [target] = await db.select({ roleId: members.roleId }).from(members).where(and(eq(members.id, memberId), eq(members.shopId, m.shop.id))).limit(1);
  if (!target) return;
  const current = await shopRole(m.shop.id, target.roleId);
  if (current?.isOwner && !m.role.isOwner) return;
  await db.update(members).set({ roleId: role.id }).where(eq(members.id, memberId));
  revalidatePath(`/manage/${m.shop.slug}/workers`);
}

export async function removeWorker(fd: FormData) {
  const m = await requirePermission(text(fd, "$shop"), "workers.manage");
  const memberId = text(fd, "$id");
  if (memberId === m.member.id) return;
  const [target] = await db
    .select({ isOwner: roles.isOwner })
    .from(members)
    .innerJoin(roles, eq(roles.id, members.roleId))
    .where(and(eq(members.id, memberId), eq(members.shopId, m.shop.id)))
    .limit(1);
  if (!target || target.isOwner) return;
  await db.update(members).set({ status: "removed", inviteToken: null }).where(eq(members.id, memberId));
  revalidatePath(`/manage/${m.shop.slug}/workers`);
}

export const saveRolePermissions = guarded(async (_prev: FormState, fd: FormData) => {
  const m = await requirePermission(text(fd, "$shop"), "workers.manage");
  const all = await db.select().from(roles).where(eq(roles.shopId, m.shop.id));
  await db.transaction(async (tx) => {
    for (const r of all) {
      if (r.isOwner) continue;
      const perms = fd.getAll(`perm:${r.id}`).map(String).filter(isPermission);
      await tx.update(roles).set({ permissions: perms }).where(eq(roles.id, r.id));
    }
  });
  revalidatePath(`/manage/${m.shop.slug}`, "layout");
  return { status: "success", message: "Saved. Workers see the change the next time they open a page.", at: Date.now() };
});

export const addRole = guarded(async (_prev: FormState, fd: FormData) => {
  const m = await requirePermission(text(fd, "$shop"), "workers.manage");
  const name = text(fd, "name");
  if (name.length < 2) return fail(fd, { name: "Name the role, like “Weekend cashier”." });
  const [clash] = await db.select({ id: roles.id }).from(roles).where(and(eq(roles.shopId, m.shop.id), eq(roles.name, name))).limit(1);
  if (clash) return fail(fd, { name: "You already have a role with that name." });
  await db.insert(roles).values({ shopId: m.shop.id, name, permissions: [] });
  revalidatePath(`/manage/${m.shop.slug}/workers`);
  return { status: "success", message: `${name} added. Tick what it can do in the table.`, at: Date.now() };
});
