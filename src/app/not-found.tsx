import Link from "next/link";
import { Awning } from "@/components/Awning";

export default function NotFound() {
  return (
    <div style={{ minHeight: "100dvh", background: "var(--wall)", color: "#fff" }}>
      <Awning color="#33475B" />
      <main style={{ maxWidth: "40rem", margin: "0 auto", padding: "48px 16px", display: "grid", gap: 24 }}>
        <div style={{ background: "var(--sign)", color: "var(--text)", border: "5px solid var(--wall-dark)", borderRadius: 8, padding: 32, display: "grid", gap: 12 }}>
          <h1 style={{ fontFamily: "var(--font-sign)", fontWeight: 400, fontSize: "clamp(2.5rem, 9vw, 4rem)", lineHeight: 1 }}>Nothing here</h1>
          <p className="muted">This shop or product has moved, closed, or the link has a typo in it.</p>
        </div>
        <Link href="/" style={{ color: "#fff", fontWeight: 600, minHeight: 44, display: "inline-flex", alignItems: "center" }}>
          Go to Storefront
        </Link>
      </main>
    </div>
  );
}
