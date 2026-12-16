"use client";

import { createContext, useActionState, useContext, useId, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { idle, type FormState } from "@/lib/form";

const FormContext = createContext<FormState>(idle);

export function ActionForm({
  action,
  children,
  className,
  id,
}: {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  children: ReactNode;
  className?: string;
  id?: string;
}) {
  const [state, formAction] = useActionState(action, idle);
  return (
    <FormContext value={state}>
      <form action={formAction} className={className ?? "form"} id={id}>
        {state.status === "error" && state.message ? (
          <p role="alert" className="notice notice-error">
            {state.message}
          </p>
        ) : null}
        {state.status === "success" && state.message ? (
          <p role="status" className="notice notice-success">
            {state.message}
          </p>
        ) : null}
        {children}
      </form>
    </FormContext>
  );
}

export function useFormState() {
  return useContext(FormContext);
}

type FieldProps = {
  name: string;
  label: string;
  hint?: string;
  defaultValue?: string | number | null;
  required?: boolean;
  type?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
  autoComplete?: string;
  placeholder?: string;
  as?: "input" | "textarea" | "select";
  options?: { value: string; label: string }[];
  prefix?: string;
  min?: number;
  max?: number;
  step?: string;
  pattern?: string;
};

export function Field(props: FieldProps) {
  const state = useFormState();
  const uid = useId();
  const id = `${uid}-${props.name}`;
  const error = state.errors?.[props.name];
  const restored = state.status === "error" ? state.values?.[props.name] : undefined;
  const value = restored ?? (props.defaultValue == null ? "" : String(props.defaultValue));
  const describedBy = [props.hint ? `${id}-hint` : null, error ? `${id}-err` : null].filter(Boolean).join(" ") || undefined;
  const common = {
    id,
    name: props.name,
    required: props.required,
    defaultValue: value,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": describedBy,
  };
  const resetKey = `${props.name}-${state.at ?? 0}`;

  return (
    <div className="field">
      <label htmlFor={id}>
        {props.label}
        {props.required ? null : <span className="optional"> (optional)</span>}
      </label>
      {props.hint ? (
        <p id={`${id}-hint`} className="hint">
          {props.hint}
        </p>
      ) : null}
      {props.as === "textarea" ? (
        <textarea key={resetKey} {...common} rows={4} placeholder={props.placeholder} />
      ) : props.as === "select" ? (
        <select key={resetKey} {...common}>
          {props.options?.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      ) : (
        <div className={props.prefix ? "input-prefix" : undefined}>
          {props.prefix ? <span aria-hidden="true">{props.prefix}</span> : null}
          <input
            key={resetKey}
            {...common}
            type={props.type ?? "text"}
            inputMode={props.inputMode}
            autoComplete={props.autoComplete}
            placeholder={props.placeholder}
            min={props.min}
            max={props.max}
            step={props.step}
            pattern={props.pattern}
          />
        </div>
      )}
      {error ? (
        <p id={`${id}-err`} className="field-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function SubmitButton({
  children,
  pending,
  variant = "primary",
  name,
  value,
}: {
  children: ReactNode;
  pending: string;
  variant?: "primary" | "secondary" | "danger";
  name?: string;
  value?: string;
}) {
  const status = useFormStatus();
  const busy = status.pending && (name ? status.data?.get(name) === value : true);
  return (
    <button
      type="submit"
      className={`btn btn-${variant}`}
      disabled={status.pending}
      aria-disabled={status.pending}
      name={name}
      value={value}
    >
      {/* Both labels share one grid cell so the button never changes width. */}
      <span className="btn-stack">
        <span aria-hidden={busy}>{children}</span>
        <span aria-hidden={!busy}>{pending}</span>
      </span>
    </button>
  );
}
