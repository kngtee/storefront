import type { JSX } from "react";

/** One small line icon per dashboard section, keyed by the nav label. */
const paths: Record<string, JSX.Element> = {
  Today: (
    <>
      <rect x="3" y="4" width="18" height="17" rx="2" />
      <path d="M3 9h18M8 2v4M16 2v4" />
    </>
  ),
  Sales: (
    <>
      <path d="M3 3v18h18" />
      <path d="M7 15l4-4 3 3 5-6" />
    </>
  ),
  Products: (
    <>
      <path d="M3 8l9-5 9 5-9 5-9-5z" />
      <path d="M3 8v8l9 5 9-5V8" />
    </>
  ),
  Stock: (
    <>
      <path d="M4 21V8l8-5 8 5v13" />
      <path d="M9 21v-6h6v6" />
    </>
  ),
  "Money in and out": (
    <>
      <rect x="2" y="6" width="20" height="12" rx="2" />
      <circle cx="12" cy="12" r="2.5" />
    </>
  ),
  Customers: (
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20a6.5 6.5 0 0 1 13 0" />
      <path d="M16 5.5a3.5 3.5 0 0 1 0 7M18 20a6.5 6.5 0 0 0-2-4.7" />
    </>
  ),
  Discounts: (
    <>
      <path d="M3 12l9-9h9v9l-9 9-9-9z" />
      <circle cx="16.5" cy="7.5" r="1.4" />
    </>
  ),
  Suppliers: (
    <>
      <path d="M1 6h13v11H1zM14 10h4l3 3v4h-7z" />
      <circle cx="6" cy="19" r="1.8" />
      <circle cx="17" cy="19" r="1.8" />
    </>
  ),
  Deliveries: (
    <>
      <circle cx="6" cy="17" r="2" />
      <circle cx="17" cy="17" r="2" />
      <path d="M8 17h7M12 7h5l3 5v5M2 7h6" />
    </>
  ),
  Workers: (
    <>
      <circle cx="12" cy="7" r="3.5" />
      <path d="M4 20a8 8 0 0 1 16 0" />
    </>
  ),
  "Shop settings": (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2" />
    </>
  ),
};

export function NavIcon({ label }: { label: string }) {
  const path = paths[label];
  if (!path) return null;
  return (
    <svg
      aria-hidden="true"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="shrink-0"
    >
      {path}
    </svg>
  );
}
