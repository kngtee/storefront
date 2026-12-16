"use client";

import { useFormStatus } from "react-dom";

/**
 * A submit button that shows a pending label while its form is running.
 * Use inside a plain `<form action={serverAction}>`; the label never changes width.
 */
export function PendingButton({
  children,
  pending,
  variant = "primary",
  small,
  name,
  value,
}: {
  children: React.ReactNode;
  pending: string;
  variant?: "primary" | "secondary" | "quiet" | "danger";
  small?: boolean;
  name?: string;
  value?: string;
}) {
  const status = useFormStatus();
  const busy = status.pending && (name ? status.data?.get(name) === value : true);
  return (
    <button
      type="submit"
      className={`btn btn-${variant}${small ? " btn-sm" : ""}`}
      disabled={status.pending}
      aria-disabled={status.pending}
      name={name}
      value={value}
    >
      <span className="btn-stack">
        <span aria-hidden={busy}>{children}</span>
        <span aria-hidden={!busy}>{pending}</span>
      </span>
    </button>
  );
}
