import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";

export const getSession = cache(async () => {
  return auth.api.getSession({ headers: await headers() });
});

export async function requireUser(next?: string) {
  const s = await getSession();
  if (!s) redirect(`/sign-in${next ? `?next=${encodeURIComponent(next)}` : ""}`);
  return s.user;
}
