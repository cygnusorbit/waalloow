import type { InputHTMLAttributes } from "react";

type ToggleSwitchProps = { label: string } & Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "role">;

/** Slide switch. A native checkbox underneath, so it works in a plain form (FormData sends "on" when it is on). */
export function ToggleSwitch({ label, className = "", ...input }: ToggleSwitchProps) {
  return (
    <label className={`flex cursor-pointer items-center justify-between gap-3 text-sm font-medium text-neutral-800 ${className}`}>
      {label}
      <span className="relative inline-flex h-6 w-11 shrink-0">
        <input type="checkbox" role="switch" className="peer sr-only" {...input} />
        <span
          aria-hidden="true"
          className="absolute inset-0 rounded-full bg-neutral-300 transition-colors motion-reduce:transition-none peer-checked:bg-(--accent) peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-(--accent) peer-disabled:opacity-50"
        />
        <span
          aria-hidden="true"
          className="absolute start-0.5 top-0.5 h-5 w-5 rounded-full bg-(--on-solid) shadow transition-transform motion-reduce:transition-none peer-checked:translate-x-5 rtl:peer-checked:-translate-x-5"
        />
      </span>
    </label>
  );
}
