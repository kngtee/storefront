import { Spinner } from "@/components/Spinner";

/** Shown while the shop picker is loading. */
export default function ManageLoading() {
  return (
    <div aria-busy="true" className="flex items-center gap-3 p-6">
      <Spinner size={20} />
      <span className="text-step--1 text-muted">Loading…</span>
    </div>
  );
}
