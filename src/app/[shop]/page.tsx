import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Awning } from "@/components/Awning";
import { awningColor } from "@/lib/awnings";
import { formatNaira } from "@/lib/money";
import { clock, openNow, shelves, shopBySlug } from "@/server/storefront";
import { BasketBar } from "./basket";
import { Photo, Price, ShelfCard } from "./shop-parts";
import styles from "./shop.module.css";

export async function generateMetadata({ params }: { params: Promise<{ shop: string }> }): Promise<Metadata> {
  const { shop: slug } = await params;
  const shop = await shopBySlug(slug);
  if (!shop) return {};
  return {
    title: { absolute: shop.name },
    description: shop.tagline ?? `Shop online at ${shop.name}.`,
    openGraph: { title: shop.name, description: shop.tagline ?? undefined, type: "website" },
  };
}

export default async function Storefront({
  params,
  searchParams,
}: {
  params: Promise<{ shop: string }>;
  searchParams: Promise<{ q?: string }>;
}) {
  const { shop: slug } = await params;
  const { q } = await searchParams;
  const shop = await shopBySlug(slug);
  if (!shop) notFound();
  const term = q?.trim() || undefined;
  const { items, aisles, window } = await shelves(shop.id, term);
  const { open, closedToday } = openNow(shop);
  const wa = shop.whatsapp ? `https://wa.me/${shop.whatsapp}` : null;

  return (
    <div className={styles.page}>
      <header className={styles.facade}>
        <Awning color={awningColor(shop.awning)} />
        <div className={styles.facadeInner}>
          <div className={styles.sign}>
            <span className={styles.screw} aria-hidden="true" />
            <span className={styles.screw} aria-hidden="true" />
            <span className={styles.screw} aria-hidden="true" />
            <span className={styles.screw} aria-hidden="true" />
            <h1 className={styles.shopName}>{shop.name}</h1>
            {shop.tagline ? <p className={styles.tagline}>{shop.tagline}</p> : null}
          </div>

          <div className={styles.underSign}>
            {shop.address ? (
              <p className={styles.plaque}>
                {shop.address}
                {shop.landmark ? (
                  <>
                    <br />
                    {shop.landmark}
                  </>
                ) : null}
              </p>
            ) : (
              <span />
            )}
            <div className={styles.hanging}>
              <span className={styles.strings} aria-hidden="true">
                <span />
                <span />
              </span>
              <div className={styles.openSign}>
                <p className={open ? styles.open : styles.closed}>{open ? "Open" : "Closed"}</p>
                <p className={styles.openTime}>
                  {open ? `till ${clock(shop.closesAt)}` : closedToday ? "today" : `opens ${clock(shop.opensAt)}`}
                </p>
              </div>
            </div>
          </div>

          <div className={styles.frontage}>
            {window.length ? (
              <section aria-labelledby="window-h" className={styles.window}>
                <div className={styles.glass}>
                  <h2 id="window-h" className={styles.windowTitle}>
                    In the window
                  </h2>
                  <div className={styles.windowGrid}>
                    {window.map((item) => (
                      <Link key={item.id} href={`/${shop.slug}/p/${item.slug}`} className={styles.windowItem}>
                        <Photo path={item.imagePath} alt={item.name} />
                        <span className={styles.windowName} title={item.name}>
                          {item.name}
                        </span>
                        <Price item={item} size="lg" />
                      </Link>
                    ))}
                  </div>
                </div>
              </section>
            ) : null}
            <div className={styles.doorway}>
              <div className={styles.door} aria-hidden="true">
                <span className={styles.handle} />
              </div>
              <div className={styles.doorText}>
                <p>
                  {items.length} {items.length === 1 ? "item" : "items"} on the shelves inside.
                </p>
                <a className={styles.walkIn} href="#shelves">
                  Walk in
                </a>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main id="shelves" className={styles.inside}>
        <div className={styles.insideGrid}>
          <aside className={styles.side}>
            <form role="search" className={styles.search}>
              <label htmlFor="find" className="label">
                Find something
              </label>
              <div style={{ display: "flex", gap: 8 }}>
                <input id="find" name="q" type="search" defaultValue={term} placeholder="rice, soap, charger" enterKeyHint="search" />
                <button className="btn btn-quiet" type="submit">
                  Find
                </button>
              </div>
            </form>
            {aisles.length > 1 ? (
              <nav aria-label="Aisles" className={styles.aisles}>
                {aisles.map((a) => (
                  <a key={a.id} href={`#aisle-${a.id}`}>
                    {a.name} <span className="num">{a.items.length}</span>
                  </a>
                ))}
              </nav>
            ) : null}
            <section className={styles.counter} aria-labelledby="counter-h">
              <h2 id="counter-h">At the counter</h2>
              {shop.deliveryAreas ? (
                <p>
                  Delivery to {shop.deliveryAreas} costs {formatNaira(shop.deliveryFeeKobo)}.
                </p>
              ) : null}
              <p>{shop.pickupNote ?? "You can pick up from the shop while it’s open."}</p>
              {shop.paymentNote ? <p>{shop.paymentNote}</p> : null}
              {wa ? (
                <a className="link-btn" href={wa}>
                  Message the shop on WhatsApp
                </a>
              ) : shop.phone ? (
                <a className="link-btn" href={`tel:${shop.phone}`}>
                  Call the shop
                </a>
              ) : null}
            </section>
          </aside>

          <div className={styles.shelves}>
            {term ? (
              <p className={styles.searchNote}>
                {items.length ? `${items.length} found for “${term}”.` : `Nothing called “${term}” on the shelves.`}{" "}
                <Link href={`/${shop.slug}#shelves`}>See everything</Link>
              </p>
            ) : null}
            {aisles.length === 0 && !term ? (
              <p className={styles.searchNote}>The shelves are being stocked. Check back soon.</p>
            ) : null}
            {aisles.map((a) => (
              <section key={a.id} id={`aisle-${a.id}`} aria-labelledby={`h-${a.id}`} className={styles.shelf}>
                <h2 id={`h-${a.id}`} className={styles.shelfTitle}>
                  {a.name}
                </h2>
                <div className={styles.shelfRow}>
                  {a.items.map((item) => (
                    <ShelfCard key={item.id} shop={shop.slug} item={item} />
                  ))}
                </div>
                <div className={styles.plank} aria-hidden="true" />
              </section>
            ))}
            <footer className={styles.footer}>
              <p>
                {shop.name} runs on Storefront. <Link href="/sign-up">Open a shop of your own</Link>
              </p>
            </footer>
          </div>
        </div>
      </main>
      <BasketBar shop={shop.slug} />
    </div>
  );
}
