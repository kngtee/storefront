import { notFound } from "next/navigation";
import { PageHead } from "@/components/PageHead";
import { createProduct } from "@/server/actions/products";
import { getMembership } from "@/server/membership";
import { shopAisles } from "@/server/queries";
import { ProductForm } from "../product-form";

export const metadata = { title: "Add a product" };

export default async function NewProduct({ params }: { params: Promise<{ shop: string }> }) {
  const { shop: slug } = await params;
  const m = await getMembership(slug);
  if (!m.can("products.edit")) notFound();
  return (
    <>
      <PageHead title="Add a product" />
      <ProductForm
        shopSlug={slug}
        action={createProduct}
        aisles={await shopAisles(m.shop.id)}
        canApprove={m.can("products.approve")}
        canChangePrice
      />
    </>
  );
}
