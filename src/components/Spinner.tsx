/** A small inline spinner, for rows and buttons that are waiting on the server. */
export function Spinner({ size = 16 }: { size?: number }) {
  return (
    <span
      role="status"
      aria-label="Loading"
      className="inline-block shrink-0 animate-spin rounded-full border-2 border-line border-t-accent align-[-2px]"
      style={{ width: size, height: size }}
    />
  );
}
