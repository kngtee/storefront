"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import styles from "./auth.module.css";

/** Only follow `next` when it is a path on this site. */
function safeNext(next: string | undefined, fallback: string) {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : fallback;
}

export function AuthForm({ mode, next }: { mode: "sign-in" | "sign-up"; next?: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const signUp = mode === "sign-up";

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setError(null);
    setBusy(true);
    const fd = new FormData(e.currentTarget);
    const email = String(fd.get("email") ?? "").trim();
    const password = String(fd.get("password") ?? "");
    const name = String(fd.get("name") ?? "").trim();
    const result = signUp
      ? await authClient.signUp.email({ email, password, name })
      : await authClient.signIn.email({ email, password });
    if (result.error) {
      setBusy(false);
      setError(
        result.error.status === 401
          ? "That email and password don’t match. Check both and try again."
          : (result.error.message ?? "We couldn’t do that. Try again in a moment."),
      );
      return;
    }
    router.push(safeNext(next, signUp ? "/new-shop" : "/manage"));
    router.refresh();
  }

  return (
    <main className={styles.wrap}>
      <Link href="/" className={styles.brand}>
        Storefront
      </Link>
      <h1 className={styles.title}>{signUp ? "Open a shop" : "Sign in to your shop"}</h1>
      <form className="form" onSubmit={onSubmit}>
        {error ? (
          <p role="alert" className="notice notice-error">
            {error}
          </p>
        ) : null}
        {signUp ? (
          <div className="field">
            <label htmlFor="name">Your name</label>
            <input id="name" name="name" autoComplete="name" required />
          </div>
        ) : null}
        <div className="field">
          <label htmlFor="email">Email</label>
          <input id="email" name="email" type="email" inputMode="email" autoComplete="email" required />
        </div>
        <div className="field">
          <label htmlFor="password">Password</label>
          {signUp ? (
            <p className="hint" id="pw-hint">
              At least 8 characters.
            </p>
          ) : null}
          <input
            id="password"
            name="password"
            type="password"
            minLength={8}
            autoComplete={signUp ? "new-password" : "current-password"}
            aria-describedby={signUp ? "pw-hint" : undefined}
            required
          />
        </div>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          <span className="btn-stack">
            <span aria-hidden={busy}>{signUp ? "Create my account" : "Sign in"}</span>
            <span aria-hidden={!busy}>{signUp ? "Creating…" : "Signing in…"}</span>
          </span>
        </button>
        <p className="muted">
          {signUp ? "Already have a shop? " : "New to Storefront? "}
          <Link href={`${signUp ? "/sign-in" : "/sign-up"}${next ? `?next=${encodeURIComponent(next)}` : ""}`}>
            {signUp ? "Sign in" : "Open a shop"}
          </Link>
        </p>
      </form>
    </main>
  );
}
