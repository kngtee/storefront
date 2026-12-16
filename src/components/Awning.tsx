/** Striped, scalloped awning drawn with flat SVG shapes (no gradients). */
export function Awning({ color, height = 72, id = "awning" }: { color: string; height?: number; id?: string }) {
  const stripe = Math.round(height * 0.75);
  const valance = Math.round(height * 0.14);
  const r = stripe * 0.4;
  const body = height - valance - r;
  return (
    <svg width="100%" height={height} aria-hidden="true" focusable="false" style={{ display: "block" }}>
      <defs>
        <pattern id={id} width={stripe * 2} height={height} patternUnits="userSpaceOnUse">
          <rect x="0" y={valance} width={stripe} height={body} fill={color} />
          <rect x={stripe} y={valance} width={stripe} height={body} fill="#F3F5F8" />
          <circle cx={stripe / 2} cy={valance + body} r={r} fill={color} />
          <circle cx={stripe * 1.5} cy={valance + body} r={r} fill="#F3F5F8" />
        </pattern>
      </defs>
      <rect x="0" y="0" width="100%" height={valance} fill="#0D161E" />
      <rect x="0" y="0" width="100%" height={height} fill={`url(#${id})`} />
    </svg>
  );
}
