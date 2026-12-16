"use client";

import { useId, useState } from "react";
import { formatNaira } from "@/lib/money";
import { useFormState } from "@/components/ActionForm";

type P = { id: string; name: string; priceKobo: number; stock: number };

/** The basket for a counter sale. Totals here are a guide; the server applies discounts and has the final word. */
export function SaleLines({ products }: { products: P[] }) {
  const state = useFormState();
  const uid = useId();
  const [lines, setLines] = useState<{ key: number; id: string; qty: number }[]>([{ key: 0, id: "", qty: 1 }]);
  const error = state.errors?.items;
  const total = lines.reduce((a, l) => a + (products.find((p) => p.id === l.id)?.priceKobo ?? 0) * l.qty, 0);

  function update(key: number, patch: Partial<{ id: string; qty: number }>) {
    setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  }

  return (
    <fieldset style={{ border: 0, padding: 0, margin: 0, display: "grid", gap: 12 }} aria-describedby={error ? `${uid}-err` : undefined}>
      <legend className="label" style={{ marginBottom: 8 }}>What they’re buying</legend>
      {lines.map((l, i) => {
        const p = products.find((x) => x.id === l.id);
        return (
          <div key={l.key} style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 6rem auto", gap: 8, alignItems: "end" }}>
            <div className="field">
              <label htmlFor={`${uid}-p${l.key}`} className={i === 0 ? undefined : "visually-hidden"}>Product</label>
              <select id={`${uid}-p${l.key}`} name="itemId" value={l.id} onChange={(e) => update(l.key, { id: e.target.value })} required={i === 0}>
                <option value="">Pick a product</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id} disabled={p.stock === 0}>
                    {p.name}, {formatNaira(p.priceKobo)}{p.stock === 0 ? " (sold out)" : ""}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor={`${uid}-q${l.key}`} className={i === 0 ? undefined : "visually-hidden"}>How many</label>
              <input id={`${uid}-q${l.key}`} name="itemQty" type="number" inputMode="numeric" min={1} max={p?.stock ?? undefined} value={l.qty} onChange={(e) => update(l.key, { qty: Math.max(1, Number(e.target.value) || 1) })} />
            </div>
            <button type="button" className="btn btn-quiet" onClick={() => setLines((ls) => (ls.length > 1 ? ls.filter((x) => x.key !== l.key) : ls))} aria-label={`Remove line ${i + 1}`} disabled={lines.length === 1}>
              Remove
            </button>
          </div>
        );
      })}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
        <button type="button" className="btn btn-quiet" onClick={() => setLines((ls) => [...ls, { key: Date.now(), id: "", qty: 1 }])}>
          Add another product
        </button>
        <p>
          Before discounts: <b className="num">{formatNaira(total)}</b>
        </p>
      </div>
      {error ? <p id={`${uid}-err`} className="field-error">{error}</p> : null}
    </fieldset>
  );
}
