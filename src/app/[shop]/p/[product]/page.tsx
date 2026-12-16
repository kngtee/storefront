import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { after } from "next/server";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { aisles, linkVisits } from "@/db/schema";
import { formatNaira } from "@/lib/money";
import { imageUrl, productUrl } from "@/lib/urls";
import { productBySlug, shelves, shopBySlug } from "@/server/storefront";
import { BasketBar } from "../../basket";
import { Price, ShelfCard } from "../../shop-parts";
import { Buy, ShareRow } from "./buy";
import styles from "./product.module.css";

type Params = Promise<{ shop: string; product: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { shop: s, product: pSlug } = await params;
  const shop = await shopBySlug(s);
  const p = shop ? await productBySlug(shop.id, pSlug) : null;
  if (!shop || !p) return {};
  const price = formatNaira(p.nowKobo);
  const description = `${price} at ${shop.name}.${p.description ? ` ${p.description.slice(0, 140)}` : ""}`;
  return {
    title: { absolute: `${p.name}, ${price} | ${shop.name}` },
    description,
    alternates: { canonical: productUrl(shop.slug, p.slug) },
    openGraph: { title: `${p.name}, ${price}`, description, siteName: shop.name, type: "website", url: productUrl(shop.slug, p.slug) },
    twitter: { card: "summary_large_image", title: `${p.name}, ${price}`, description },
  };
}

const BOT = /bot|crawl|spider|preview|facebookexternalhit|whatsapp|telegram|slack|discord|embedly/i;
const SOURCES = new Set(["whatsapp", "facebook", "x", "telegram", "instagram", "tiktok", "qr", "link", "phone"]);

export default async function ProductPage({ params, searchParams }: { params: Params; searchParams: Promise<{ s?: string }> }) {
  const { shop: s, product: pSlug } = await params;
  const { s: source } = await searchParams;
  const shop = await shopBySlug(s);
  if (!shop) notFound();
  const p = await productBySlug(shop.id, pSlug);
  if (!p) notFound();

  const ua = (await headers()).get("user-agent") ?? "";
  if (!BOT.test(ua)) {
    after(() =>
      db.insert(linkVisits).values({ shopId: shop.id, productId: p.id, source: source && SOURCES.has(source) ? source : "direct" }).then(() => undefined),
    );
  }

  const [aisle] = p.aisleId ? await db.select({ name: aisles.name }).from(aisles).where(eq(aisles.id, p.aisleId)).limit(1) : [];
  const { items } = await shelves(shop.id);
  const sameShelf = items.filter((i) => i.id !== p.id && i.aisleId === p.aisleId).slice(0, 4);
  const src = imageUrl(p.imagePath);
  const url = productUrl(shop.slug, p.slug);
  const wa = shop.whatsapp
    ? `https://wa.me/${shop.whatsapp}?text=${encodeURIComponent(`Hello ${shop.name}, I’d like to order ${p.name} (${formatNaira(p.nowKobo)}). ${url}`)}`
    : null;
  const ends = p.discountEnds?.toLocaleDateString("en-NG", { weekday: "long", day: "numeric", month: "long", timeZone: "Africa/Lagos" });

  return (
    <>
      <header className={styles.top}>
        <div className={styles.topBar}>
          <Link href={`/${shop.slug}`} className={styles.shopLink}>{shop.name}</Link>
          <Link href={`/${shop.slug}#shelves`} className={styles.allLink}>See the whole shop</Link>
        </div>
      </header>
      <main className={styles.main}>
        <div className={styles.photoCol}>
          {src ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={src} alt={p.name} width={560} height={560} />
          ) : (
            <span role="img" aria-label={`${p.name}, no photo yet`} />
          )}
        </div>
        <div className={styles.info}>
          {aisle ? <p className={styles.aisle}>{aisle.name}</p> : null}
          <h1 className={styles.name}>{p.name}</h1>
          <Price item={p} size="lg" />
          {p.nowKobo < p.priceKobo ? (
            <p className={styles.save}>
              You save {formatNaira(p.priceKobo - p.nowKobo)}{ends ? ` until ${ends}` : ""}.
            </p>
          ) : null}
          {p.stock > 0 ? (
            <p className="status status-good">{p.stock <= 20 ? `In stock, ${p.stock} left` : "In stock"}</p>
          ) : null}
          <Buy shop={shop.slug} item={{ id: p.id, name: p.name, nowKobo: p.nowKobo, max: p.stock }} whatsappHref={wa} />

          <section className={styles.details} aria-labelledby="about-h">
            <h2 id="about-h">About this</h2>
            {p.description ? <p className="measure" style={{ whiteSpace: "pre-line" }}>{p.description}</p> : null}
            <table className={styles.facts}>
              <tbody>
                {shop.deliveryAreas ? (
                  <tr><th scope="row">Delivery</th><td>{formatNaira(shop.deliveryFeeKobo)} to {shop.deliveryAreas}</td></tr>
                ) : null}
                <tr><th scope="row">Pickup</th><td>{shop.pickupNote ?? "From the shop while it’s open"}</td></tr>
                {shop.paymentNote ? <tr><th scope="row">Payment</th><td>{shop.paymentNote}</td></tr> : null}
              </tbody>
            </table>
          </section>

          <section className={styles.details} aria-labelledby="share-h">
            <h2 id="share-h">Send this to someone</h2>
            <ShareRow url={url} text={`${p.name}, ${formatNaira(p.nowKobo)} at ${shop.name}.`} />
          </section>
        </div>

        {sameShelf.length ? (
          <section className={styles.more} aria-labelledby="more-h">
            <h2 id="more-h">On the same shelf</h2>
            <div className={styles.moreRow}>
              {sameShelf.map((i) => <ShelfCard key={i.id} shop={shop.slug} item={i} />)}
            </div>
          </section>
        ) : null}
      </main>
      <BasketBar shop={shop.slug} />
    </>
  );
}
