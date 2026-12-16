"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export function SignOutButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function onClick() {
    if (busy) return;
    setBusy(true);
    await authClient.signOut();
    router.push("/sign-in");
    router.refresh();
  }

  return (
    <button
      type="button"
      title="Sign out"
      aria-label={busy ? "Signing out…" : "Sign out"}
      className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-2 border border-line bg-transparent text-text hover:bg-bg disabled:cursor-default disabled:opacity-60"
      onClick={onClick}
      disabled={busy}
    >
      {busy ? (
        <span aria-hidden="true" className="text-step--1">
          …
        </span>
      ) : (
        <svg
          aria-hidden="true"
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          <path d="M16 17l5-5-5-5" />
          <path d="M21 12H9" />
        </svg>
      )}
    </button>
  );
}
