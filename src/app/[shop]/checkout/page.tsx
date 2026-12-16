import Link from "next/link";
import { notFound } from "next/navigation";
import { shopBySlug } from "@/server/storefront";
import { CheckoutForm } from "./checkout-form";
import styles from "./checkout.module.css";

export const metadata = { title: "Check out", robots: { index: false } };

export default async function Checkout({ params }: { params: Promise<{ shop: string }> }) {
  const { shop: slug } = await params;
  const shop = await shopBySlug(slug);
  if (!shop) notFound();
  return (
    <main className={styles.wrap}>
      <Link className={`link-btn ${styles.back}`} href={`/${shop.slug}#shelves`}>Back to {shop.name}</Link>
      <h1 style={{ fontSize: "var(--step-3)" }}>Check out</h1>
      <CheckoutForm shop={shop.slug} deliveryAreas={shop.deliveryAreas} deliveryFee={shop.deliveryFeeKobo} pickupNote={shop.pickupNote} />
    </main>
  );
}
