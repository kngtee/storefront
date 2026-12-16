"use client";

import Link from "next/link";
import { useState } from "react";
import { ActionForm, Field, SubmitButton, useFormState } from "@/components/ActionForm";
import { formatNaira } from "@/lib/money";
import { placeOnlineOrder } from "@/server/actions/checkout";
import { useBasket } from "../basket";
import styles from "./checkout.module.css";

function Lines() {
  const { lines, setQty, total } = useBasket();
  const state = useFormState();
  return (
    <section aria-labelledby="basket-h" className={styles.basket}>
      <h2 id="basket-h">Your basket</h2>
      <ul className={styles.lines}>
        {lines.map((l) => (
          <li key={l.id}>
            <input type="hidden" name="itemId" value={l.id} />
            <input type="hidden" name="itemQty" value={l.qty} />
            <span className={styles.lineName}>{l.name}</span>
            <span className={styles.stepper} role="group" aria-label={`How many ${l.name}`}>
              <button type="button" aria-label={l.qty === 1 ? `Remove ${l.name}` : "One fewer"} onClick={() => setQty(l.id, l.qty - 1)}>−</button>
              <output className="num">{l.qty}</output>
              <button type="button" aria-label="One more" onClick={() => setQty(l.id, l.qty + 1)} disabled={l.qty >= l.max}>+</button>
            </span>
            <span className="num">{formatNaira(l.nowKobo * l.qty)}</span>
          </li>
        ))}
      </ul>
      <p className={styles.total}>
        <span>Items</span> <span className="num">{formatNaira(total)}</span>
      </p>
      <p className="hint">Delivery and any discount code are added when you place the order.</p>
      {state.errors?.items ? <p className="field-error">{state.errors.items}</p> : null}
    </section>
  );
}

export function CheckoutForm({
  shop,
  deliveryAreas,
  deliveryFee,
  pickupNote,
}: {
  shop: string;
  deliveryAreas: string | null;
  deliveryFee: number;
  pickupNote: string | null;
}) {
  const { lines, ready } = useBasket();
  const [mode, setMode] = useState<"pickup" | "delivery">(deliveryAreas ? "delivery" : "pickup");

  if (!ready) return null;
  if (lines.length === 0) {
    return (
      <div className="empty">
        <p>Your basket is empty.</p>
        <Link className="btn btn-secondary" href={`/${shop}#shelves`}>Back to the shelves</Link>
      </div>
    );
  }

  return (
    <ActionForm action={placeOnlineOrder} className={styles.form}>
      <input type="hidden" name="$shop" value={shop} />
      <Lines />
      <section aria-labelledby="you-h" className={styles.you}>
        <h2 id="you-h">Your details</h2>
        <Field name="name" label="Your name" required autoComplete="name" />
        <Field name="phone" label="Phone number" type="tel" inputMode="tel" autoComplete="tel" required hint="The shop calls or WhatsApps this number about your order." />
        <fieldset className={styles.choice}>
          <legend className="label">How you get it</legend>
          <label className="check">
            <input type="radio" name="fulfilment" value="pickup" checked={mode === "pickup"} onChange={() => setMode("pickup")} />
            I’ll pick it up{pickupNote ? `: ${pickupNote}` : ""}
          </label>
          {deliveryAreas ? (
            <label className="check">
              <input type="radio" name="fulfilment" value="delivery" checked={mode === "delivery"} onChange={() => setMode("delivery")} />
              Deliver it to me ({formatNaira(deliveryFee)}, {deliveryAreas})
            </label>
          ) : null}
        </fieldset>
        {mode === "delivery" ? (
          <>
            <Field name="address" label="Delivery address" required autoComplete="street-address" />
            <Field name="area" label="Area" autoComplete="address-level2" />
          </>
        ) : null}
        <Field name="code" label="Discount code" autoComplete="off" />
        <Field name="note" label="Anything the shop should know" as="textarea" />
        <SubmitButton pending="Placing your order…">Place order</SubmitButton>
      </section>
    </ActionForm>
  );
}
