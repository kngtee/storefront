"use client";

import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { formatNaira } from "@/lib/money";
import styles from "./shop.module.css";

export type BasketLine = { id: string; name: string; nowKobo: number; qty: number; max: number };

type Basket = {
  lines: BasketLine[];
  add: (item: Omit<BasketLine, "qty">, qty?: number) => void;
  setQty: (id: string, qty: number) => void;
  clear: () => void;
  count: number;
  total: number;
  ready: boolean;
};

const BasketContext = createContext<Basket | null>(null);

export function BasketProvider({ shop, children }: { shop: string; children: React.ReactNode }) {
  const key = `storefront:basket:${shop}`;
  const [lines, setLines] = useState<BasketLine[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw) setLines(JSON.parse(raw));
    } catch {
      /* storage blocked: the basket lives for this visit only */
    }
    setReady(true);
  }, [key]);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(key, JSON.stringify(lines));
    } catch {
      /* ignore */
    }
  }, [key, lines, ready]);

  const add = useCallback((item: Omit<BasketLine, "qty">, qty = 1) => {
    setLines((ls) => {
      const found = ls.find((l) => l.id === item.id);
      if (found) return ls.map((l) => (l.id === item.id ? { ...l, ...item, qty: Math.min(item.max, l.qty + qty) } : l));
      return [...ls, { ...item, qty: Math.min(item.max, qty) }];
    });
  }, []);
  const setQty = useCallback((id: string, qty: number) => {
    setLines((ls) => (qty <= 0 ? ls.filter((l) => l.id !== id) : ls.map((l) => (l.id === id ? { ...l, qty: Math.min(l.max, qty) } : l))));
  }, []);
  const clear = useCallback(() => setLines([]), []);

  const value = useMemo(
    () => ({
      lines,
      add,
      setQty,
      clear,
      ready,
      count: lines.reduce((a, l) => a + l.qty, 0),
      total: lines.reduce((a, l) => a + l.qty * l.nowKobo, 0),
    }),
    [lines, add, setQty, clear, ready],
  );
  return <BasketContext value={value}>{children}</BasketContext>;
}

export function useBasket() {
  const b = useContext(BasketContext);
  if (!b) throw new Error("useBasket must be used inside BasketProvider");
  return b;
}

export function AddButton({ item, label = "Add" }: { item: Omit<BasketLine, "qty">; label?: string }) {
  const { add, lines } = useBasket();
  const inBasket = lines.find((l) => l.id === item.id)?.qty ?? 0;
  const [justAdded, setJustAdded] = useState(false);
  if (item.max <= 0) return <p className="status status-off">Sold out</p>;
  const full = inBasket >= item.max;
  return (
    <button
      type="button"
      className={styles.add}
      disabled={full}
      onClick={() => {
        add(item);
        setJustAdded(true);
        setTimeout(() => setJustAdded(false), 1600);
      }}
      aria-live="polite"
    >
      <span className="btn-stack">
        <span aria-hidden={justAdded || full}>{label}</span>
        <span aria-hidden={!justAdded || full}>Added</span>
        <span aria-hidden={!full}>All in basket</span>
      </span>
    </button>
  );
}

export function BasketBar({ shop }: { shop: string }) {
  const { count, total, ready } = useBasket();
  if (!ready || count === 0) return null;
  return (
    <div className={styles.basketBar} role="region" aria-label="Basket">
      <div>
        <p className="muted" style={{ fontSize: 14 }}>
          Basket, {count} {count === 1 ? "item" : "items"}
        </p>
        <p className="num" style={{ fontWeight: 600, fontSize: 18 }}>{formatNaira(total)}</p>
      </div>
      <Link className={styles.checkout} href={`/${shop}/checkout`}>
        Check out
      </Link>
    </div>
  );
}
