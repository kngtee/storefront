"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { fail, guarded, optionalText, text, type FormState } from "@/lib/form";
import { OrderError, placeOrder } from "../orders";
import { shopBySlug } from "../storefront";

/** A customer placing an order from the public storefront. No sign-in needed. */
export const placeOnlineOrder = guarded(async (_prev: FormState, fd: FormData) => {
  const shop = await shopBySlug(text(fd, "$shop"));
  if (!shop) return { status: "error", message: "This shop no longer exists.", at: Date.now() };
  const name = text(fd, "name");
  const phone = text(fd, "phone").replace(/[^\d+]/g, "");
  const fulfilment = text(fd, "fulfilment") === "delivery" && shop.deliveryAreas ? "delivery" : "pickup";
  const address = optionalText(fd, "address");
  const errors: Record<string, string> = {};
  if (name.length < 2) errors.name = "Write your name so the shop knows who the order is for.";
  if (phone.replace(/\D/g, "").length < 10) errors.phone = "Write a phone number the shop can call, like 0803 123 4567.";
  if (fulfilment === "delivery" && !address) errors.address = "Write where to bring it.";
  if (Object.keys(errors).length) return fail(fd, errors);

  const ids = fd.getAll("itemId").map(String);
  const qtys = fd.getAll("itemQty").map(Number);
  try {
    const order = await db.transaction(async (tx) => {
      const priced = await placeOrder(tx, {
        shop,
        items: ids.map((productId, i) => ({ productId, quantity: qtys[i] ?? 0 })),
        channel: "online",
        fulfilment,
        customer: { name, phone, email: optionalText(fd, "email"), address, area: optionalText(fd, "area") },
        code: optionalText(fd, "code"),
        note: optionalText(fd, "note"),
        paidNow: false,
      });
      return priced.commit();
    });
    revalidatePath(`/${shop.slug}`, "layout");
    revalidatePath(`/manage/${shop.slug}`, "layout");
    redirect(`/${shop.slug}/order/${order.id}`);
  } catch (err) {
    if (err instanceof OrderError) return fail(fd, err.field ? { [err.field]: err.message } : {}, err.message);
    throw err;
  }
});
