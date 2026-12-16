import { imageUrl } from "@/lib/urls";

export function Thumb({ path, size = 40, alt = "" }: { path: string | null; size?: number; alt?: string }) {
  const src = imageUrl(path);
  const style = { width: size, height: size, borderRadius: "var(--r-1)", background: "var(--glass)", flex: "none" as const, objectFit: "cover" as const };
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img src={src} alt={alt} width={size} height={size} style={style} loading="lazy" /> : <span style={{ ...style, display: "block" }} aria-hidden="true" />;
}
