import Link from "next/link";
import { formatNaira } from "@/lib/money";
import { imageUrl } from "@/lib/urls";
import type { ShelfItem } from "@/server/storefront";
import { AddButton } from "./basket";
import styles from "./shop.module.css";

export function Price({ item, size = "md" }: { item: Pick<ShelfItem, "priceKobo" | "nowKobo">; size?: "md" | "lg" }) {
  const cut = item.nowKobo < item.priceKobo;
  return (
    <span className={size === "lg" ? styles.priceLg : styles.price}>
      {cut ? (
        <>
          {/* The shopkeeper’s crossed-out price: the one highlight idea on the storefront. */}
          <s className={styles.was}>
            <span className="visually-hidden">Was </span>
            {formatNaira(item.priceKobo)}
          </s>{" "}
          <span className="visually-hidden">now </span>
        </>
      ) : null}
      <span className="num">{formatNaira(item.nowKobo)}</span>
    </span>
  );
}

export function Photo({ path, alt, size }: { path: string | null; alt: string; size?: number }) {
  const src = imageUrl(path);
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img className={styles.photo} src={src} alt={alt} width={size ?? 300} height={size ?? 300} loading="lazy" />
  ) : (
    <span className={`${styles.photo} ${styles.noPhoto}`} role="img" aria-label={`${alt}, no photo yet`} />
  );
}

export function ShelfCard({ shop, item }: { shop: string; item: ShelfItem }) {
  const href = `/${shop}/p/${item.slug}`;
  return (
    <div className={styles.card}>
      <Link href={href} className={styles.cardLink}>
        <span className={styles.photoWrap}>
          <Photo path={item.imagePath} alt={item.name} />
          {item.stock > 0 && item.stock <= 3 ? (
            <span className={styles.lowStock}>Only {item.stock} left</span>
          ) : null}
        </span>
        <span className={styles.cardName} title={item.name}>
          {item.name}
        </span>
      </Link>
      <span className={styles.tag}>
        <Price item={item} />
      </span>
      <AddButton item={{ id: item.id, name: item.name, nowKobo: item.nowKobo, max: item.stock }} />
    </div>
  );
}
