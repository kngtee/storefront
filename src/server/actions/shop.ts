"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { members, roles, shops } from "@/db/schema";
import { AWNINGS } from "@/lib/awnings";
import { fail, guarded, optionalText, text, type FormState } from "@/lib/form";
import { parseNaira } from "@/lib/money";
import { PERMISSION_KEYS, STARTER_ROLES } from "@/lib/permissions";
import { isValidShopSlug, slugify } from "@/lib/slug";
import { requirePermission } from "../membership";
import { requireUser } from "../session";

export const createShop = guarded(async (_prev: FormState, fd: FormData) => {
  const user = await requireUser("/new-shop");
  const name = text(fd, "name");
  const slug = slugify(text(fd, "slug") || name);
  const errors: Record<string, string> = {};
  if (name.length < 2) errors.name = "Write your shop’s name as it appears on your sign.";
  if (!isValidShopSlug(slug))
    errors.slug = "Use 3 to 40 letters, numbers or dashes. Some words like “manage” are taken by Storefront.";
  if (Object.keys(errors).length) return fail(fd, errors);

  const [taken] = await db.select({ id: shops.id }).from(shops).where(eq(shops.slug, slug)).limit(1);
  if (taken) return fail(fd, { slug: `storefront.ng/${slug} is taken. Try adding your area, like ${slug}-yaba.` });

  await db.transaction(async (tx) => {
    const [shop] = await tx
      .insert(shops)
      .values({ name, slug, tagline: optionalText(fd, "tagline"), address: optionalText(fd, "address") })
      .returning();
    const [owner] = await tx
      .insert(roles)
      .values({ shopId: shop.id, name: "Owner", isOwner: true, permissions: PERMISSION_KEYS })
      .returning();
    await tx.insert(roles).values(STARTER_ROLES.map((r) => ({ shopId: shop.id, name: r.name, permissions: r.permissions })));
    await tx.insert(members).values({
      shopId: shop.id,
      userId: user.id,
      roleId: owner.id,
      displayName: user.name,
      status: "active",
    });
  });
  redirect(`/manage/${slug}`);
});

export const updateShop = guarded(async (_prev: FormState, fd: FormData) => {
  const shopSlug = text(fd, "$shop");
  const { shop } = await requirePermission(shopSlug, "shop.settings");
  const name = text(fd, "name");
  const awning = text(fd, "awning");
  const opensAt = text(fd, "opensAt");
  const closesAt = text(fd, "closesAt");
  const fee = parseNaira(fd.get("deliveryFee") || "0");
  const errors: Record<string, string> = {};
  if (name.length < 2) errors.name = "Write your shop’s name.";
  if (!(awning in AWNINGS)) errors.awning = "Pick one of the awning colours.";
  if (!/^\d{2}:\d{2}$/.test(opensAt)) errors.opensAt = "Use a time like 08:00.";
  if (!/^\d{2}:\d{2}$/.test(closesAt)) errors.closesAt = "Use a time like 20:00.";
  if (fee == null) errors.deliveryFee = "Write the delivery fee as a number, like 1500.";
  if (Object.keys(errors).length) return fail(fd, errors);

  await db
    .update(shops)
    .set({
      name,
      awning,
      opensAt,
      closesAt,
      tagline: optionalText(fd, "tagline"),
      address: optionalText(fd, "address"),
      landmark: optionalText(fd, "landmark"),
      phone: optionalText(fd, "phone"),
      whatsapp: optionalText(fd, "whatsapp")?.replace(/[^\d]/g, "") ?? null,
      deliveryAreas: optionalText(fd, "deliveryAreas"),
      deliveryFeeKobo: fee ?? 0,
      pickupNote: optionalText(fd, "pickupNote"),
      paymentNote: optionalText(fd, "paymentNote"),
      closedDays: fd.getAll("closedDays").map(Number).filter((d) => d >= 0 && d <= 6),
    })
    .where(eq(shops.id, shop.id));
  revalidatePath(`/${shop.slug}`, "layout");
  revalidatePath(`/manage/${shop.slug}`, "layout");
  return { status: "success", message: "Saved. Your shopfront shows the changes now.", at: Date.now() };
});
