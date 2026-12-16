"use client";

import { useEffect, useState } from "react";
import { prettyUrl } from "@/lib/urls";
import styles from "./share.module.css";

type Props = {
  links: Record<string, string>;
  plainUrl: string;
  message: string;
  shopName: string;
  productName: string;
  price: string;
  oldPrice?: string;
  photo: string | null;
  qrDataUrl: string;
};

export function SharePanel(p: Props) {
  const [copied, setCopied] = useState(false);
  const [canNativeShare, setCanNativeShare] = useState(false);
  useEffect(() => setCanNativeShare(typeof navigator !== "undefined" && "share" in navigator), []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(p.links.copy);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      (document.getElementById("share-link") as HTMLInputElement | null)?.select();
    }
  }

  async function nativeShare() {
    try {
      await navigator.share({ title: p.productName, text: p.message, url: p.links.native });
    } catch {
      /* the person closed the share sheet */
    }
  }

  const wa = `https://wa.me/?text=${encodeURIComponent(`${p.message} ${p.links.whatsapp}`)}`;
  const fb = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(p.links.facebook)}`;
  const x = `https://x.com/intent/post?text=${encodeURIComponent(p.message)}&url=${encodeURIComponent(p.links.x)}`;
  const tg = `https://t.me/share/url?url=${encodeURIComponent(p.links.telegram)}&text=${encodeURIComponent(p.message)}`;

  return (
    <section id="share" aria-labelledby="share-h" className={styles.panel}>
      <h2 id="share-h" className={styles.title}>
        Share it
      </h2>
      <div className={styles.preview}>
        {p.photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={p.photo} alt="" width={72} height={72} className={styles.thumb} />
        ) : (
          <span className={styles.thumb} aria-hidden="true" />
        )}
        <div>
          <p className={styles.shop}>{p.shopName}</p>
          <p className={styles.name}>{p.productName}</p>
          <p>
            {p.oldPrice ? <s className={styles.old}>{p.oldPrice}</s> : null} {p.price}
          </p>
        </div>
      </div>
      <p className="hint">This is roughly how the link looks when you post it.</p>

      <div className="field">
        <label htmlFor="share-link">Link</label>
        <div className={styles.copyRow}>
          <input id="share-link" readOnly value={prettyUrl(p.plainUrl)} onFocus={(e) => e.currentTarget.select()} />
          <button type="button" className="btn btn-secondary" onClick={copy} aria-live="polite">
            <span className="btn-stack">
              <span aria-hidden={copied}>Copy</span>
              <span aria-hidden={!copied}>Copied</span>
            </span>
          </button>
        </div>
      </div>

      <h3 className={styles.sub}>Post it on</h3>
      <div className={styles.grid}>
        {canNativeShare ? (
          <button type="button" className="btn btn-quiet" onClick={nativeShare}>
            Share from my phone
          </button>
        ) : null}
        <a className="btn btn-quiet" href={wa} target="_blank" rel="noopener">WhatsApp</a>
        <a className="btn btn-quiet" href={fb} target="_blank" rel="noopener">Facebook</a>
        <a className="btn btn-quiet" href={x} target="_blank" rel="noopener">X</a>
        <a className="btn btn-quiet" href={tg} target="_blank" rel="noopener">Telegram</a>
        <a className="btn btn-quiet" href={p.qrDataUrl} download={`${p.productName}.svg`}>Download QR code</a>
      </div>
      <p className="hint">
        For Instagram and TikTok, copy the link and add it to a story link sticker or your bio. “Share from my phone” opens
        your phone’s own share menu, which includes them.
      </p>
    </section>
  );
}
