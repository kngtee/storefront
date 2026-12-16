const PRODUCT: Record<string, { word: string; tone: string }> = {
  approved: { word: "On the shelves", tone: "status-good" },
  pending: { word: "Waiting for approval", tone: "status-wait" },
  rejected: { word: "Sent back", tone: "status-bad" },
  draft: { word: "Draft, not shown", tone: "status-off" },
};

export function ProductStatus({ status }: { status: string }) {
  const s = PRODUCT[status] ?? PRODUCT.draft;
  return <span className={`status ${s.tone}`}>{s.word}</span>;
}
