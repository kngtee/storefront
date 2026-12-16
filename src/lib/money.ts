/** All money is stored as whole kobo (₦1 = 100 kobo) so sums never drift. */

const naira = new Intl.NumberFormat("en-NG", { maximumFractionDigits: 0 });
const nairaWithKobo = new Intl.NumberFormat("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function formatNaira(kobo: number): string {
  const sign = kobo < 0 ? "−" : "";
  const abs = Math.abs(kobo);
  const body = abs % 100 === 0 ? naira.format(abs / 100) : nairaWithKobo.format(abs / 100);
  return `${sign}₦${body}`;
}

/** Turns what a person typed ("2,950", "₦2950.50", "2950") into kobo. Returns null when it is not a number. */
export function parseNaira(input: FormDataEntryValue | null | undefined): number | null {
  if (typeof input !== "string") return null;
  const cleaned = input.replace(/[₦,\s]/g, "");
  if (cleaned === "" || !/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  return Math.round(Number(cleaned) * 100);
}

export function koboToInput(kobo: number | null | undefined): string {
  if (kobo == null) return "";
  return kobo % 100 === 0 ? String(kobo / 100) : (kobo / 100).toFixed(2);
}
