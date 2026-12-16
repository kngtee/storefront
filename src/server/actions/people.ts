"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { customers, suppliers } from "@/db/schema";
import { fail, guarded, optionalText, text, type FormState } from "@/lib/form";
import { requirePermission } from "../membership";

const phoneOf = (fd: FormData) => optionalText(fd, "phone")?.replace(/[^\d+]/g, "") || null;

export const saveCustomer = guarded(async (_prev: FormState, fd: FormData) => {
  const m = await requirePermission(text(fd, "$shop"), "customers.manage");
  const id = optionalText(fd, "$id");
  const name = text(fd, "name");
  const phone = phoneOf(fd);
  if (name.length < 2) return fail(fd, { name: "Write the customer’s name." });
  if (phone && phone.replace(/\D/g, "").length < 10) return fail(fd, { phone: "That phone number looks too short." });
  if (phone) {
    const [clash] = await db.select({ id: customers.id, name: customers.name }).from(customers).where(and(eq(customers.shopId, m.shop.id), eq(customers.phone, phone))).limit(1);
    if (clash && clash.id !== id) return fail(fd, { phone: `${clash.name} already has this number.` });
  }
  const values = { name, phone, email: optionalText(fd, "email"), address: optionalText(fd, "address"), area: optionalText(fd, "area"), note: optionalText(fd, "note") };
  if (id) await db.update(customers).set(values).where(and(eq(customers.id, id), eq(customers.shopId, m.shop.id)));
  else await db.insert(customers).values({ ...values, shopId: m.shop.id });
  revalidatePath(`/manage/${m.shop.slug}/customers`);
  return { status: "success", message: id ? "Saved." : `${name} added.`, at: Date.now() };
});

export const saveSupplier = guarded(async (_prev: FormState, fd: FormData) => {
  const m = await requirePermission(text(fd, "$shop"), "suppliers.manage");
  const id = optionalText(fd, "$id");
  const name = text(fd, "name");
  if (name.length < 2) return fail(fd, { name: "Write the supplier’s business name." });
  const values = {
    name,
    contactName: optionalText(fd, "contactName"),
    phone: phoneOf(fd),
    email: optionalText(fd, "email"),
    address: optionalText(fd, "address"),
    note: optionalText(fd, "note"),
  };
  if (id) await db.update(suppliers).set(values).where(and(eq(suppliers.id, id), eq(suppliers.shopId, m.shop.id)));
  else await db.insert(suppliers).values({ ...values, shopId: m.shop.id });
  revalidatePath(`/manage/${m.shop.slug}/suppliers`);
  return { status: "success", message: id ? "Saved." : `${name} added.`, at: Date.now() };
});
