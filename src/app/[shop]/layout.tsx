import { notFound } from "next/navigation";
import { awningColor } from "@/lib/awnings";
import { shopBySlug } from "@/server/storefront";
import { BasketProvider } from "./basket";

export default async function ShopLayout({ children, params }: { children: React.ReactNode; params: Promise<{ shop: string }> }) {
  const { shop: slug } = await params;
  const shop = await shopBySlug(slug);
  if (!shop) notFound();
  return (
    <div style={{ ["--awning" as string]: awningColor(shop.awning), ["--accent" as string]: awningColor(shop.awning) }}>
      <BasketProvider shop={shop.slug}>{children}</BasketProvider>
    </div>
  );
}
