import "server-only";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { aisles } from "@/db/schema";

export function shopAisles(shopId: string) {
  return db.select({ id: aisles.id, name: aisles.name }).from(aisles).where(eq(aisles.shopId, shopId)).orderBy(asc(aisles.position), asc(aisles.name));
}
