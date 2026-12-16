"use client";

import Link from "next/link";
import { useState } from "react";
import { formatNaira } from "@/lib/money";
import { useBasket } from "../../basket";
import styles from "./product.module.css";

export function Buy({
  shop,
  item,
  whatsappHref,
}: {
  shop: string;
  item: { id: string; name: string; nowKobo: number; max: number };
  whatsappHref: string | null;
}) {
  const { add, lines } = useBasket();
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const inBasket = lines.find((l) => l.id === item.id)?.qty ?? 0;
  const room = Math.max(0, item.max - inBasket);

  if (item.max <= 0) {
    return (
      <div className={styles.buy}>
        <p className="status status-bad">Sold out for now</p>
        {whatsappHref ? <a className="btn btn-secondary" href={whatsappHref}>Ask when it’s back</a> : null}
      </div>
    );
  }

  return (
    <div className={styles.buy}>
      <div className={styles.buyRow}>
        <div>
          <p id="qty-label" className="label" style={{ marginBottom: 6 }}>How many</p>
          <div role="group" aria-labelledby="qty-label" className={styles.stepper}>
            <button type="button" aria-label="One fewer" onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={qty <= 1}>−</button>
            <output aria-live="polite" className="num">{qty}</output>
            <button type="button" aria-label="One more" onClick={() => setQty((q) => Math.min(Math.max(1, room), q + 1))} disabled={qty >= room}>+</button>
          </div>
        </div>
        <button
          type="button"
          className={styles.addBig}
          disabled={room === 0}
          onClick={() => {
            add(item, qty);
            setAdded(true);
          }}
        >
          {room === 0 ? "All in your basket" : `Add to basket, ${formatNaira(item.nowKobo * qty)}`}
        </button>
      </div>
      {added ? (
        <p role="status" className="notice notice-success">
          Added. <Link href={`/${shop}/checkout`}>Check out</Link> or keep shopping.
        </p>
      ) : null}
      {whatsappHref ? (
        <a className={`btn btn-secondary ${styles.wa}`} href={whatsappHref}>
          Order on WhatsApp instead
        </a>
      ) : null}
    </div>
  );
}

export function ShareRow({ url, text }: { url: string; text: string }) {
  const [copied, setCopied] = useState(false);
  const enc = encodeURIComponent;
  return (
    <div className={styles.share}>
      <a className="btn btn-quiet" href={`https://wa.me/?text=${enc(`${text} ${url}`)}`} target="_blank" rel="noopener">WhatsApp</a>
      <a className="btn btn-quiet" href={`https://x.com/intent/post?text=${enc(text)}&url=${enc(url)}`} target="_blank" rel="noopener">X</a>
      <a className="btn btn-quiet" href={`https://www.facebook.com/sharer/sharer.php?u=${enc(url)}`} target="_blank" rel="noopener">Facebook</a>
      <button
        type="button"
        className="btn btn-quiet"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            setCopied(true);
            setTimeout(() => setCopied(false), 2500);
          } catch {
            /* clipboard blocked */
          }
        }}
      >
        <span className="btn-stack">
          <span aria-hidden={copied}>Copy link</span>
          <span aria-hidden={!copied}>Link copied</span>
        </span>
      </button>
    </div>
  );
}
