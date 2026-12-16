import { and, asc, desc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { customers, products } from "@/db/schema";
import { ActionForm, Field, SubmitButton } from "@/components/ActionForm";
import { PageHead } from "@/components/PageHead";
import { formatNaira } from "@/lib/money";
import { recordSale } from "@/server/actions/sales";
import { getMembership } from "@/server/membership";
import { SaleLines } from "./sale-lines";

export const metadata = { title: "Record a sale" };

export default async function NewSale({ params }: { params: Promise<{ shop: string }> }) {
  const { shop: slug } = await params;
  const m = await getMembership(slug);
  if (!m.can("sales.record")) notFound();
  const stocked = await db
    .select({ id: products.id, name: products.name, priceKobo: products.priceKobo, stock: products.stock })
    .from(products)
    .where(and(eq(products.shopId, m.shop.id), eq(products.status, "approved")))
    .orderBy(asc(products.name));
  const people = await db
    .select({ id: customers.id, name: customers.name, phone: customers.phone })
    .from(customers)
    .where(eq(customers.shopId, m.shop.id))
    .orderBy(desc(customers.createdAt))
    .limit(300);

  return (
    <>
      <PageHead title="Record a sale" />
      <ActionForm action={recordSale}>
        <input type="hidden" name="$shop" value={slug} />
        <SaleLines products={stocked} />
        <div className="form-row">
          <Field
            name="customerId"
            label="Customer"
            as="select"
            options={[{ value: "", label: "Walk-in customer, or a new one" }, ...people.map((c) => ({ value: c.id, label: c.phone ? `${c.name}, ${c.phone}` : c.name }))]}
          />
          <Field name="code" label="Discount code" autoComplete="off" />
        </div>
        <div className="form-row">
          <Field name="customerName" label="New customer’s name" autoComplete="off" />
          <Field name="customerPhone" label="Their phone" type="tel" inputMode="tel" autoComplete="off" />
        </div>
        <Field
          name="fulfilment"
          label="How they get it"
          as="select"
          options={[
            { value: "in_shop", label: "They take it now" },
            { value: "delivery", label: `We deliver it (${formatNaira(m.shop.deliveryFeeKobo)})` },
          ]}
        />
        <div className="form-row">
          <Field name="address" label="Delivery address" autoComplete="off" hint="Only for deliveries." />
          <Field name="area" label="Area" autoComplete="off" placeholder="Surulere" />
        </div>
        <Field name="note" label="Note" />
        <label className="check">
          <input type="checkbox" name="paid" defaultChecked /> They have paid
        </label>
        <SubmitButton pending="Recording…">Record sale</SubmitButton>
      </ActionForm>
    </>
  );
}
