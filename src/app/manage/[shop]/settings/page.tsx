import { notFound } from "next/navigation";
import { ActionForm, Field, SubmitButton } from "@/components/ActionForm";
import { PageHead } from "@/components/PageHead";
import { AWNINGS } from "@/lib/awnings";
import { koboToInput } from "@/lib/money";
import { updateShop } from "@/server/actions/shop";
import { getMembership } from "@/server/membership";

export const metadata = { title: "Shop settings" };
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export default async function SettingsPage({ params }: { params: Promise<{ shop: string }> }) {
  const { shop: slug } = await params;
  const m = await getMembership(slug);
  if (!m.can("shop.settings")) notFound();
  const s = m.shop;
  return (
    <>
      <PageHead title="Shop settings" />
      <ActionForm action={updateShop}>
        <input type="hidden" name="$shop" value={slug} />
        <Field name="name" label="Shop name" required defaultValue={s.name} hint="Painted on your sign." />
        <Field name="tagline" label="What you sell, in one line" defaultValue={s.tagline} />
        <fieldset style={{ border: 0, padding: 0, margin: 0, display: "grid", gap: 8 }}>
          <legend className="label" style={{ marginBottom: 8 }}>Awning colour</legend>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
            {Object.entries(AWNINGS).map(([key, a]) => (
              <label key={key} className="check" style={{ paddingRight: 8 }}>
                <input type="radio" name="awning" value={key} defaultChecked={s.awning === key} />
                <span aria-hidden="true" style={{ width: 28, height: 28, borderRadius: 4, background: a.color, display: "inline-block" }} />
                {a.label}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="form-row">
          <Field name="address" label="Address" defaultValue={s.address} autoComplete="street-address" />
          <Field name="landmark" label="Landmark" defaultValue={s.landmark} placeholder="Opposite the filling station" />
        </div>
        <div className="form-row">
          <Field name="phone" label="Shop phone" type="tel" inputMode="tel" defaultValue={s.phone} />
          <Field name="whatsapp" label="WhatsApp number" type="tel" inputMode="tel" defaultValue={s.whatsapp} hint="With country code, like 2348031234567." />
        </div>
        <div className="form-row">
          <Field name="opensAt" label="Opens at" type="time" required defaultValue={s.opensAt} />
          <Field name="closesAt" label="Closes at" type="time" required defaultValue={s.closesAt} />
        </div>
        <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
          <legend className="label" style={{ marginBottom: 8 }}>Closed on</legend>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0 20px" }}>
            {DAYS.map((d, i) => (
              <label key={d} className="check">
                <input type="checkbox" name="closedDays" value={i} defaultChecked={s.closedDays.includes(i)} /> {d}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="form-row">
          <Field name="deliveryAreas" label="Where you deliver" defaultValue={s.deliveryAreas} placeholder="Yaba and Surulere" hint="Leave empty if you don’t deliver." />
          <Field name="deliveryFee" label="Delivery fee" prefix="₦" inputMode="decimal" defaultValue={koboToInput(s.deliveryFeeKobo)} />
        </div>
        <Field name="pickupNote" label="About pickup" defaultValue={s.pickupNote} placeholder="Free, any time we’re open." />
        <Field name="paymentNote" label="How customers pay" defaultValue={s.paymentNote} placeholder="Bank transfer or cash on delivery." />
        <SubmitButton pending="Saving…">Save settings</SubmitButton>
      </ActionForm>
    </>
  );
}
