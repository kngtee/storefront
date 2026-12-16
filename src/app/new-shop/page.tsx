import type { Metadata } from "next";
import { ActionForm, Field, SubmitButton } from "@/components/ActionForm";
import { createShop } from "@/server/actions/shop";
import { requireUser } from "@/server/session";
import styles from "../auth.module.css";

export const metadata: Metadata = { title: "Name your shop" };

export default async function NewShop() {
  await requireUser("/new-shop");
  return (
    <main className={styles.wrap}>
      <h1 className={styles.title}>Put up your sign</h1>
      <p className="muted">You can change all of this later in Shop settings.</p>
      <ActionForm action={createShop}>
        <Field name="name" label="Shop name" required autoComplete="organization" placeholder="Kemi’s Corner" />
        <Field
          name="slug"
          label="Web address"
          prefix="storefront.ng/"
          hint="Leave it empty and we’ll make one from your shop name."
          placeholder="kemis-corner"
          autoComplete="off"
        />
        <Field name="tagline" label="What you sell, in one line" placeholder="Provisions, toiletries and phone accessories" />
        <Field name="address" label="Where the shop is" autoComplete="street-address" />
        <SubmitButton pending="Opening your shop…">Open my shop</SubmitButton>
      </ActionForm>
    </main>
  );
}
