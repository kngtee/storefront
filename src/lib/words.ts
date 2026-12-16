export const STOCK_REASON: Record<string, string> = {
  received: "Received",
  sold: "Sold",
  returned: "Returned by customer",
  damaged: "Damaged or expired",
  counted: "Counted",
};

export const ORDER_STATUS: Record<string, { word: string; tone: string }> = {
  placed: { word: "Waiting for payment", tone: "status-wait" },
  paid: { word: "Paid", tone: "status-good" },
  packed: { word: "Packed", tone: "status-wait" },
  out_for_delivery: { word: "Out for delivery", tone: "status-wait" },
  completed: { word: "Completed", tone: "status-good" },
  cancelled: { word: "Cancelled", tone: "status-off" },
};

export const DELIVERY_STATUS: Record<string, { word: string; tone: string }> = {
  waiting: { word: "Packed, no rider yet", tone: "status-bad" },
  assigned: { word: "Rider assigned", tone: "status-wait" },
  on_the_way: { word: "On the way", tone: "status-wait" },
  delivered: { word: "Delivered", tone: "status-good" },
  failed: { word: "Couldn’t deliver", tone: "status-bad" },
};

export const EXPENSE_CATEGORIES = [
  "Stock bought",
  "Rent",
  "Salaries",
  "Transport and fuel",
  "Electricity and generator",
  "Data and phone",
  "Repairs",
  "Other",
];

export const INCOME_CATEGORIES = ["Sales", "Other income"];

export function when(d: Date | null | undefined) {
  return d ? d.toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Lagos" }) : "";
}

export function day(d: Date | null | undefined) {
  return d ? d.toLocaleDateString("en-NG", { weekday: "short", day: "numeric", month: "short", timeZone: "Africa/Lagos" }) : "";
}

export const SOURCE_NAME: Record<string, string> = {
  whatsapp: "WhatsApp",
  facebook: "Facebook",
  x: "X",
  telegram: "Telegram",
  instagram: "Instagram",
  tiktok: "TikTok",
  qr: "the QR code",
  link: "the copied link",
  phone: "phone sharing",
  direct: "direct visits",
};
