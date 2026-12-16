const TONES = ["bg-primary/16 text-primary", "bg-success/16 text-success-ink", "bg-warning/16 text-warning-ink", "bg-danger/16 text-danger-ink", "bg-info/16 text-info-ink"];

const initials = (name: string) => name.split(/[\s@._-]+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";
const toneOf = (name: string) => TONES[[...name].reduce((n, c) => n + c.charCodeAt(0), 0) % TONES.length]!;

/** A round tag with the first letters of a name. The colour follows the name, so one person keeps one colour. */
export function Avatar({ name, size = "md" }: { name: string; size?: "sm" | "md" | "lg" }) {
  const box = size === "sm" ? "h-8 w-8 text-xs" : size === "lg" ? "h-16 w-16 text-xl" : "h-9.5 w-9.5 text-sm";
  return <span aria-hidden="true" className={`inline-flex shrink-0 items-center justify-center rounded-full font-medium ${box} ${toneOf(name)}`}>{initials(name)}</span>;
}

/** The avatar cell used in people lists: avatar, name above, a muted second line below. */
export function PersonCell({ name, line }: { name: string; line?: string }) {
  return (
    <span className="flex items-center gap-3">
      <Avatar name={name} />
      <span className="min-w-0">
        <span className="block truncate font-medium text-ink">{name}</span>
        {line ? <span className="block truncate text-[0.8125rem] text-muted">{line}</span> : null}
      </span>
    </span>
  );
}
