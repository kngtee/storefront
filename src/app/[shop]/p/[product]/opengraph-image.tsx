import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { awningColor } from "@/lib/awnings";
import { formatNaira } from "@/lib/money";
import { readImage } from "@/server/storage";
import { productBySlug, shopBySlug } from "@/server/storefront";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Product from a Storefront shop";

const fontDir = path.join(process.cwd(), "src/assets/og-fonts");
const font = (f: string) => readFile(path.join(fontDir, f));

/** The picture WhatsApp, X and Facebook show when the link is posted. Matches the design’s “link preview” board. */
export default async function Image({ params }: { params: Promise<{ shop: string; product: string }> }) {
  const { shop: s, product: pSlug } = await params;
  const shop = await shopBySlug(s);
  const p = shop ? await productBySlug(shop.id, pSlug) : null;
  const [danfo, danfoExt, plex, plexBold] = await Promise.all([
    font("danfo-latin-400-normal.woff"),
    font("danfo-latin-ext-400-normal.woff"),
    // The complete Plex files: the web subsets split ₦ off into latin-ext.
    font("IBMPlexSans-Regular.woff"),
    font("IBMPlexSans-SemiBold.woff"),
  ]);

  let photo: string | null = null;
  if (p?.imagePath) {
    const file = await readImage(p.imagePath);
    // The image renderer reads JPEG and PNG; other formats fall back to the plain window.
    if (file && (file.type === "image/jpeg" || file.type === "image/png")) photo = `data:${file.type};base64,${file.body.toString("base64")}`;
  }
  const awning = awningColor(shop?.awning);
  const stripes = Array.from({ length: 16 }, (_, i) => i);

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#1a2530", color: "#fff", fontFamily: "Plex", position: "relative" }}>
        <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 36, display: "flex" }}>
          {stripes.map((i) => (
            <div key={i} style={{ width: 75, height: 36, background: i % 2 === 0 ? awning : "#f3f5f8" }} />
          ))}
        </div>
        <div style={{ marginTop: 76, marginLeft: 56, width: 514, height: 514, background: "#0d161e", padding: 10, display: "flex", borderRadius: 6 }}>
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo} width={494} height={494} style={{ objectFit: "cover", borderRadius: 2 }} alt="" />
          ) : (
            <div style={{ flex: 1, background: "#e6eef3", borderRadius: 2 }} />
          )}
        </div>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", padding: "92px 56px 48px" }}>
          <div style={{ fontFamily: "Danfo", fontSize: 40, lineHeight: 1 }}>{shop?.name ?? "Storefront"}</div>
          <div style={{ marginTop: 36, fontSize: 58, lineHeight: 1.05, fontWeight: 600 }}>{p?.name ?? ""}</div>
          {p ? (
            <div style={{ display: "flex", alignItems: "baseline", marginTop: 28 }}>
              {p.nowKobo < p.priceKobo ? (
                <div style={{ fontSize: 34, color: "#ff9b94", textDecoration: "line-through", marginRight: 18 }}>{formatNaira(p.priceKobo)}</div>
              ) : null}
              <div style={{ fontSize: 64, fontWeight: 600 }}>{formatNaira(p.nowKobo)}</div>
            </div>
          ) : null}
          <div style={{ marginTop: "auto", fontSize: 24, color: "#b9c4cf" }}>
            {`${(process.env.NEXT_PUBLIC_APP_URL ?? "storefront.ng").replace(/^https?:\/\//, "")}/${shop?.slug ?? ""}`}
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Danfo", data: danfo, weight: 400 },
        { name: "Danfo", data: danfoExt, weight: 400 },
        { name: "Plex", data: plex, weight: 400 },
        { name: "Plex", data: plexBold, weight: 600 },
      ],
    },
  );
}
