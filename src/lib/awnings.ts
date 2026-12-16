/**
 * Awning colours a shop can pick. Every one keeps white text at 7.8:1 or better
 * (WCAG AA needs 4.5:1), so the shop's buttons stay readable whatever they choose.
 */
export const AWNINGS = {
  teal: { label: "Teal", color: "#0E5A63", contrastOnWhite: 7.89 },
  ink: { label: "Ink blue", color: "#1F3A8A", contrastOnWhite: 10.34 },
  bottle: { label: "Bottle green", color: "#1F5135", contrastOnWhite: 9.18 },
  plum: { label: "Plum", color: "#5B2A6E", contrastOnWhite: 10.49 },
  slate: { label: "Slate", color: "#33475B", contrastOnWhite: 9.58 },
} as const;

export type AwningKey = keyof typeof AWNINGS;

export function awningColor(key: string | null | undefined): string {
  return (AWNINGS as Record<string, { color: string }>)[key ?? ""]?.color ?? AWNINGS.teal.color;
}
