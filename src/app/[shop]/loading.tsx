import { Spinner } from "@/components/Spinner";

/** Shown while a shopfront page is loading its shelves. */
export default function ShopLoading() {
  return (
    <div aria-busy="true" className="grid gap-4">
      <div className="flex items-center gap-3">
        <Spinner size={20} />
        <span className="text-step--1 text-muted">Loading the shop…</span>
      </div>
      <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(160px,1fr))]" aria-hidden="true">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="grid gap-2">
            <div className="aspect-square animate-pulse rounded-1 bg-surface" />
            <div className="h-4 w-3/4 animate-pulse rounded-1 bg-surface" />
          </div>
        ))}
      </div>
    </div>
  );
}
