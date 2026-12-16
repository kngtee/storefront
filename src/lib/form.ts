import { unstable_rethrow } from "next/navigation";

export type FormState = {
  status: "idle" | "error" | "success";
  message?: string;
  errors?: Record<string, string>;
  /** What the person typed, so a failed submit never wipes their work. */
  values?: Record<string, string>;
  /** Changes on every submit so fields re-mount with the returned values. */
  at?: number;
};

export const idle: FormState = { status: "idle" };

export function valuesOf(formData: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of formData.entries()) {
    if (typeof v === "string" && !k.startsWith("$")) out[k] = out[k] ? `${out[k]},${v}` : v;
  }
  return out;
}

export function fail(formData: FormData, errors: Record<string, string>, message?: string): FormState {
  return {
    status: "error",
    errors,
    message: message ?? "Some details need fixing. They are marked below.",
    values: valuesOf(formData),
    at: Date.now(),
  };
}

export function ok(message: string): FormState {
  return { status: "success", message, at: Date.now() };
}

/** Wraps a server action so unexpected errors come back as a readable message, not a crash. */
export function guarded<A extends unknown[]>(
  fn: (prev: FormState, formData: FormData, ...rest: A) => Promise<FormState>,
) {
  return async (prev: FormState, formData: FormData, ...rest: A): Promise<FormState> => {
    try {
      return await fn(prev, formData, ...rest);
    } catch (err) {
      unstable_rethrow(err);
      const message =
        err instanceof Error && err.name === "ForbiddenError"
          ? "Your role does not allow this. Ask the shop owner to change your permissions."
          : err instanceof Error
            ? err.message
            : "Something went wrong. Nothing was saved; please try again.";
      console.error(err);
      return { status: "error", message, values: valuesOf(formData), at: Date.now() };
    }
  };
}

export function text(fd: FormData, key: string): string {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim() : "";
}

export function optionalText(fd: FormData, key: string): string | null {
  const v = text(fd, key);
  return v === "" ? null : v;
}

export function wholeNumber(fd: FormData, key: string): number | null {
  const v = text(fd, key).replace(/,/g, "");
  if (!/^-?\d+$/.test(v)) return null;
  return Number(v);
}
