import { ActionForm, Field, SubmitButton } from "@/components/ActionForm";
import type { FormState } from "@/lib/form";
import { koboToInput } from "@/lib/money";
import { imageUrl } from "@/lib/urls";

type Product = {
  id: string;
  name: string;
  description: string | null;
  priceKobo: number;
  costKobo: number | null;
  stock: number;
  reorderAt: number;
  aisleId: string | null;
  imagePath: string | null;
  inWindow: boolean;
  status: string;
};

export function ProductForm({
  shopSlug,
  action,
  aisles,
  product,
  canApprove,
  canChangePrice,
}: {
  shopSlug: string;
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  aisles: { id: string; name: string }[];
  product?: Product;
  canApprove: boolean;
  canChangePrice: boolean;
}) {
  const editing = Boolean(product);
  const photo = imageUrl(product?.imagePath);
  return (
    <ActionForm action={action}>
      <input type="hidden" name="$shop" value={shopSlug} />
      {product ? <input type="hidden" name="$id" value={product.id} /> : null}

      <Field name="name" label="Name" required defaultValue={product?.name} hint="Include the size, like “Groundnut oil, 1 litre”." />

      <div className="field">
        <label htmlFor="photo">Photo{photo ? null : <span className="optional"> (optional, but it sells)</span>}</label>
        <p className="hint" id="photo-hint">
          A square photo on a plain background works best. JPG, PNG or WebP, up to 5 MB.
        </p>
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo} alt="Current photo" width={120} height={120} style={{ borderRadius: 4, objectFit: "cover", aspectRatio: "1/1" }} />
        ) : null}
        <input id="photo" name="photo" type="file" accept="image/jpeg,image/png,image/webp,image/avif" aria-describedby="photo-hint" />
      </div>

      <div className="form-row">
        <Field
          name="price"
          label="Price"
          prefix="₦"
          inputMode="decimal"
          required
          defaultValue={koboToInput(product?.priceKobo)}
          hint={editing && !canChangePrice ? "Only the owner or a manager can change this." : undefined}
        />
        <Field name="cost" label="What you paid for it" prefix="₦" inputMode="decimal" defaultValue={koboToInput(product?.costKobo)} hint="Used to work out profit. Customers never see it." />
      </div>

      <div className="form-row">
        {editing ? null : <Field name="stock" label="How many you have now" inputMode="numeric" defaultValue={0} />}
        <Field name="reorderAt" label="Warn me when stock falls to" inputMode="numeric" defaultValue={product?.reorderAt ?? 5} />
      </div>

      <div className="form-row">
        <Field
          name="aisleId"
          label="Aisle"
          as="select"
          defaultValue={product?.aisleId ?? ""}
          options={[{ value: "", label: "No aisle" }, ...aisles.map((a) => ({ value: a.id, label: a.name }))]}
        />
        <Field name="newAisle" label="Or start a new aisle" placeholder="Toiletries" />
      </div>

      <Field name="description" label="About this product" as="textarea" defaultValue={product?.description} />

      {canApprove ? (
        <label className="check">
          <input type="checkbox" name="inWindow" defaultChecked={product?.inWindow} />
          Put it in the shop window (shown first on your storefront)
        </label>
      ) : null}

      <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
        {editing ? (
          <SubmitButton pending="Saving…">Save changes</SubmitButton>
        ) : canApprove ? (
          <>
            <SubmitButton name="intent" value="publish" pending="Putting it out…">Put it on the shelves</SubmitButton>
            <SubmitButton name="intent" value="draft" pending="Saving…" variant="secondary">Save as draft</SubmitButton>
          </>
        ) : (
          <>
            <SubmitButton name="intent" value="review" pending="Sending…">Send for approval</SubmitButton>
            <SubmitButton name="intent" value="draft" pending="Saving…" variant="secondary">Save as draft</SubmitButton>
          </>
        )}
      </div>
    </ActionForm>
  );
}
