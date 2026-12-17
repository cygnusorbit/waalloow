import { inputClass } from "@/components/auth-form-styles";

/** A price field with the currency symbol inside it. The padding is inline so it beats the shared field padding. */
export function MoneyInput({ id, name, defaultValue, symbol }: { id: string; name: string; defaultValue: string; symbol: string }) {
  const pad = `${(0.875 + symbol.length * 0.65 + 0.5).toFixed(2)}rem`;
  return (
    <div className="relative">
      <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 start-3.5 flex items-center text-[0.9375rem] text-muted">{symbol}</span>
      <input id={id} name={name} defaultValue={defaultValue} inputMode="decimal" className={inputClass} style={{ paddingInlineStart: pad }} />
    </div>
  );
}
