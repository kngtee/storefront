"use server";

import { and, eq, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { aisles, products, stockMovements } from "@/db/schema";
import { fail, guarded, optionalText, text, wholeNumber, type FormState } from "@/lib/form";
import { parseNaira } from "@/lib/money";
import { slugify } from "@/lib/slug";
import { requirePermission, type Membership } from "../membership";
import { saveImage } from "../storage";

async function uniqueSlug(shopId: string, name: string, exceptId?: string) {
  const base = slugify(name) || "item";
  for (let i = 0; i < 50; i++) {
    const candidate = i === 0 ? base : `${base}-${i + 1}`;
    const clash = await db
      .select({ id: products.id })
      .from(products)
      .where(
        and(
          eq(products.shopId, shopId),
          eq(products.slug, candidate),
          exceptId ? ne(products.id, exceptId) : undefined,
        ),
      )
      .limit(1);
    if (clash.length === 0) return candidate;
  }
  return `${base}-${crypto.randomUUID().slice(0, 6)}`;
}

async function resolveAisle(m: Membership, fd: FormData): Promise<string | null> {
  const newAisle = text(fd, "newAisle");
  if (newAisle) {
    const [existing] = await db
      .select({ id: aisles.id })
      .from(aisles)
      .where(and(eq(aisles.shopId, m.shop.id), eq(aisles.name, newAisle)))
      .limit(1);
    if (existing) return existing.id;
    const [created] = await db.insert(aisles).values({ shopId: m.shop.id, name: newAisle }).returning();
    return created.id;
  }
  const chosen = text(fd, "aisleId");
  if (!chosen) return null;
  const [found] = await db
    .select({ id: aisles.id })
    .from(aisles)
    .where(and(eq(aisles.id, chosen), eq(aisles.shopId, m.shop.id)))
    .limit(1);
  return found?.id ?? null;
}

function readProductFields(fd: FormData) {
  const name = text(fd, "name");
  const price = parseNaira(fd.get("price"));
  const costRaw = text(fd, "cost");
  const cost = costRaw ? parseNaira(costRaw) : null;
  const stock = wholeNumber(fd, "stock") ?? 0;
  const reorderAt = wholeNumber(fd, "reorderAt") ?? 0;
  const errors: Record<string, string> = {};
  if (name.length < 2) errors.name = "Give the product a name customers will recognise, like “Groundnut oil, 1 litre”.";
  if (price == null || price <= 0) errors.price = "Write the price in naira, like 3200.";
  if (costRaw && cost == null) errors.cost = "Write what you paid in naira, like 2600, or leave it empty.";
  if (stock < 0) errors.stock = "Stock can’t be below zero.";
  if (reorderAt < 0) errors.reorderAt = "Use 0 or more.";
  return { name, price: price ?? 0, cost, stock, reorderAt, errors };
}

async function readPhoto(m: Membership, fd: FormData): Promise<string | undefined> {
  const file = fd.get("photo");
  if (file instanceof File && file.size > 0) return saveImage(m.shop.id, file);
  return undefined;
}

export const createProduct = guarded(async (_prev: FormState, fd: FormData) => {
  const m = await requirePermission(text(fd, "$shop"), "products.edit");
  const f = readProductFields(fd);
  if (Object.keys(f.errors).length) return fail(fd, f.errors);

  const intent = text(fd, "intent");
  const canApprove = m.can("products.approve");
  const status = intent === "draft" ? "draft" : intent === "publish" && canApprove ? "approved" : "pending";
  const aisleId = await resolveAisle(m, fd);
  const imagePath = await readPhoto(m, fd);
  const slug = await uniqueSlug(m.shop.id, f.name);

  const product = await db.transaction(async (tx) => {
    const [p] = await tx
      .insert(products)
      .values({
        shopId: m.shop.id,
        aisleId,
        slug,
        name: f.name,
        description: optionalText(fd, "description"),
        priceKobo: f.price,
        costKobo: f.cost,
        stock: f.stock,
        reorderAt: f.reorderAt,
        imagePath: imagePath ?? null,
        inWindow: canApprove && fd.get("inWindow") === "on",
        status,
        createdBy: m.member.id,
        approvedBy: status === "approved" ? m.member.id : null,
        approvedAt: status === "approved" ? new Date() : null,
      })
      .returning();
    if (f.stock > 0) {
      await tx.insert(stockMovements).values({
        shopId: m.shop.id,
        productId: p.id,
        change: f.stock,
        stockAfter: f.stock,
        reason: "counted",
        note: "Opening stock",
        memberId: m.member.id,
      });
    }
    return p;
  });

  revalidatePath(`/manage/${m.shop.slug}`, "layout");
  if (status === "approved") revalidatePath(`/${m.shop.slug}`, "layout");
  redirect(`/manage/${m.shop.slug}/products/${product.id}?saved=${status}`);
});

export const updateProduct = guarded(async (_prev: FormState, fd: FormData) => {
  const m = await requirePermission(text(fd, "$shop"), "products.edit");
  const id = text(fd, "$id");
  const [current] = await db
    .select()
    .from(products)
    .where(and(eq(products.id, id), eq(products.shopId, m.shop.id)))
    .limit(1);
  if (!current) return { status: "error", message: "That product no longer exists.", at: Date.now() };

  const f = readProductFields(fd);
  if (f.price !== current.priceKobo && !m.can("prices.edit"))
    f.errors.price = "Your role can’t change prices. Ask the owner or a manager.";
  if (Object.keys(f.errors).length) return fail(fd, f.errors);

  const canApprove = m.can("products.approve");
  const aisleId = await resolveAisle(m, fd);
  const imagePath = await readPhoto(m, fd);
  const nameChanged = f.name !== current.name;
  // Someone who can't approve changes a product on the shelves: it goes back for review.
  const status = !canApprove && current.status === "approved" ? "pending" : current.status;

  await db.transaction(async (tx) => {
    await tx
      .update(products)
      .set({
        name: f.name,
        slug: nameChanged && current.status !== "approved" ? await uniqueSlug(m.shop.id, f.name, id) : current.slug,
        description: optionalText(fd, "description"),
        priceKobo: f.price,
        costKobo: f.cost,
        reorderAt: f.reorderAt,
        aisleId,
        imagePath: imagePath ?? current.imagePath,
        inWindow: canApprove ? fd.get("inWindow") === "on" : current.inWindow,
        status,
      })
      .where(eq(products.id, id));
  });

  revalidatePath(`/manage/${m.shop.slug}`, "layout");
  revalidatePath(`/${m.shop.slug}`, "layout");
  return {
    status: "success",
    message:
      status === "pending" && current.status === "approved"
        ? "Saved. Because it was on the shelves, it now waits for approval again."
        : "Saved.",
    at: Date.now(),
  };
});

/** Plain form actions for the review buttons in the products table. */
export async function approveProduct(fd: FormData) {
  const m = await requirePermission(text(fd, "$shop"), "products.approve");
  await db
    .update(products)
    .set({ status: "approved", approvedBy: m.member.id, approvedAt: new Date(), reviewNote: null })
    .where(and(eq(products.id, text(fd, "$id")), eq(products.shopId, m.shop.id)));
  revalidatePath(`/manage/${m.shop.slug}`, "layout");
  revalidatePath(`/${m.shop.slug}`, "layout");
}

export const sendBackProduct = guarded(async (_prev: FormState, fd: FormData) => {
  const m = await requirePermission(text(fd, "$shop"), "products.approve");
  const note = text(fd, "note");
  if (note.length < 3) return fail(fd, { note: "Say what needs fixing so they know what to change." });
  await db
    .update(products)
    .set({ status: "rejected", reviewNote: note })
    .where(and(eq(products.id, text(fd, "$id")), eq(products.shopId, m.shop.id)));
  revalidatePath(`/manage/${m.shop.slug}`, "layout");
  revalidatePath(`/${m.shop.slug}`, "layout");
  return { status: "success", message: "Sent back with your note.", at: Date.now() };
});

export async function submitForReview(fd: FormData) {
  const m = await requirePermission(text(fd, "$shop"), "products.edit");
  await db
    .update(products)
    .set({ status: "pending" })
    .where(and(eq(products.id, text(fd, "$id")), eq(products.shopId, m.shop.id)));
  revalidatePath(`/manage/${m.shop.slug}`, "layout");
}

export async function takeOffShelves(fd: FormData) {
  const m = await requirePermission(text(fd, "$shop"), "products.approve");
  await db
    .update(products)
    .set({ status: "draft", inWindow: false })
    .where(and(eq(products.id, text(fd, "$id")), eq(products.shopId, m.shop.id)));
  revalidatePath(`/manage/${m.shop.slug}`, "layout");
  revalidatePath(`/${m.shop.slug}`, "layout");
}
