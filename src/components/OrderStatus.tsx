import { DELIVERY_STATUS, ORDER_STATUS } from "@/lib/words";

export function OrderStatus({ status }: { status: string }) {
  const s = ORDER_STATUS[status] ?? ORDER_STATUS.placed;
  return <span className={`status ${s.tone}`}>{s.word}</span>;
}

export function DeliveryStatus({ status }: { status: string }) {
  const s = DELIVERY_STATUS[status] ?? DELIVERY_STATUS.waiting;
  return <span className={`status ${s.tone}`}>{s.word}</span>;
}
