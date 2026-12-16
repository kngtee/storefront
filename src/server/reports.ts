import "server-only";
import { and, eq, gte, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { ledger } from "@/db/schema";

/** Lagos is UTC+1 all year, so month and day edges are fixed offsets. */
const OFFSET_MS = 60 * 60 * 1000;

export function monthRange(year: number, month0: number) {
  const start = new Date(Date.UTC(year, month0, 1) - OFFSET_MS);
  const end = new Date(Date.UTC(year, month0 + 1, 1) - OFFSET_MS);
  return { start, end };
}

export function todayRange(now = new Date()) {
  const local = new Date(now.getTime() + OFFSET_MS);
  const start = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) - OFFSET_MS);
  return { start, end: new Date(start.getTime() + 864e5) };
}

export function lagosNow(now = new Date()) {
  const local = new Date(now.getTime() + OFFSET_MS);
  return { year: local.getUTCFullYear(), month0: local.getUTCMonth(), weekday: local.getUTCDay() };
}

/** Paid money in and out between two moments. Money owed but not yet paid is left out. */
export async function moneyTotals(shopId: string, start: Date, end: Date) {
  const rows = await db
    .select({
      kind: ledger.kind,
      category: ledger.category,
      total: sql<number>`coalesce(sum(${ledger.amountKobo}), 0)::int`,
    })
    .from(ledger)
    .where(and(eq(ledger.shopId, shopId), eq(ledger.paid, true), gte(ledger.occurredAt, start), lt(ledger.occurredAt, end)))
    .groupBy(ledger.kind, ledger.category);
  const moneyIn = rows.filter((r) => r.kind === "in").reduce((a, r) => a + Number(r.total), 0);
  const moneyOut = rows.filter((r) => r.kind === "out").reduce((a, r) => a + Number(r.total), 0);
  return { moneyIn, moneyOut, profit: moneyIn - moneyOut, byCategory: rows.map((r) => ({ ...r, total: Number(r.total) })) };
}
