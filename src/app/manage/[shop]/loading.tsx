import { Spinner } from "@/components/Spinner";

/** Shown while any back-office page is loading its data. */
export default function ManageLoading() {
  return (
    <div aria-busy="true" className="grid gap-5">
      <div className="flex items-center gap-3">
        <Spinner size={20} />
        <span className="text-step--1 text-muted">Loading…</span>
      </div>
      <div className="grid gap-3" aria-hidden="true">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-14 animate-pulse rounded-3 bg-surface" />
        ))}
      </div>
    </div>
  );
}
