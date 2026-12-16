import type { ReactNode } from "react";

/*
 * Charts drawn as SVG, no chart package. They take their colours from the shell tokens through currentColor
 * and CSS variables, so light, dark and the chosen accent apply by themselves. Every chart has a text
 * alternative (title) and the numbers also sit in the page text next to it.
 */

type Tone = "primary" | "success" | "warning" | "danger" | "info";
const TONE_CLASS: Record<Tone, string> = { primary: "text-primary", success: "text-success", warning: "text-warning", danger: "text-danger", info: "text-info" };
const TONE_VAR: Record<Tone, string> = { primary: "var(--accent)", success: "var(--success)", warning: "var(--warning)", danger: "var(--danger)", info: "var(--info)" };

/** A smooth area line for a short run of numbers (for example sales per day). */
export function AreaSparkline({ data, title, tone = "primary", height = 90 }: { data: number[]; title: string; tone?: Tone; height?: number }) {
  const w = 240;
  const max = Math.max(...data, 1);
  const step = data.length > 1 ? w / (data.length - 1) : w;
  const pts = data.map((v, i) => [i * step, height - 6 - (v / max) * (height - 16)] as const);
  const line = pts.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const area = `${line} L${w} ${height} L0 ${height} Z`;
  return (
    <svg role="img" aria-label={title} viewBox={`0 0 ${w} ${height}`} preserveAspectRatio="none" className={`block w-full ${TONE_CLASS[tone]}`} style={{ height }}>
      <title>{title}</title>
      <path d={area} fill="currentColor" opacity="0.16" />
      <path d={line} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** Vertical bars with a label under each; the tallest one is solid, the others are tinted (like the reference's earning report). */
export function BarChart({ data, title, tone = "primary", height = 160 }: { data: { label: string; value: number }[]; title: string; tone?: Tone; height?: number }) {
  const max = Math.max(...data.map((d) => d.value), 1);
  const top = data.reduce((best, d, i) => (d.value > (data[best]?.value ?? -1) ? i : best), 0);
  const gap = 14;
  const bar = 26;
  const w = data.length * (bar + gap) - gap;
  const plot = height - 24;
  return (
    <svg role="img" aria-label={title} viewBox={`0 0 ${w} ${height}`} className={`block w-full ${TONE_CLASS[tone]}`} style={{ height }}>
      <title>{title}</title>
      {data.map((d, i) => {
        const h = Math.max((d.value / max) * (plot - 6), 4);
        const x = i * (bar + gap);
        return (
          <g key={d.label}>
            <rect x={x} y={plot - h} width={bar} height={h} rx="4" fill="currentColor" opacity={i === top ? 1 : 0.28} />
            <text x={x + bar / 2} y={height - 6} textAnchor="middle" fontSize="11" fill="var(--ink-faint)">{d.label}</text>
          </g>
        );
      })}
    </svg>
  );
}

/** A round gauge for one percentage, with the number in the middle. */
export function RadialGauge({ value, label, title, tone = "primary", size = 180 }: { value: number; label?: string; title: string; tone?: Tone; size?: number }) {
  const v = Math.min(Math.max(value, 0), 100);
  const r = 70;
  const c = 2 * Math.PI * r;
  const arc = c * 0.75;
  return (
    <svg role="img" aria-label={`${title}: ${v}%`} viewBox="0 0 180 160" className="mx-auto block" style={{ width: size, height: (size * 160) / 180 }}>
      <title>{`${title}: ${v}%`}</title>
      <g transform="rotate(135 90 90)" fill="none" strokeLinecap="round" strokeWidth="14">
        <circle cx="90" cy="90" r={r} stroke="var(--line)" strokeDasharray={`${arc} ${c}`} />
        <circle cx="90" cy="90" r={r} stroke={TONE_VAR[tone]} strokeDasharray={`${(arc * v) / 100} ${c}`} />
      </g>
      <text x="90" y="92" textAnchor="middle" fontSize="30" fontWeight="500" fill="var(--ink)">{v}%</text>
      {label ? <text x="90" y="114" textAnchor="middle" fontSize="12" fill="var(--ink-faint)">{label}</text> : null}
    </svg>
  );
}

/** A ring split into parts, with a legend list under it. */
export function Donut({ slices, title, centre }: { slices: { label: string; value: number; tone: Tone }[]; title: string; centre?: ReactNode }) {
  const total = slices.reduce((n, s) => n + s.value, 0) || 1;
  const r = 52;
  const c = 2 * Math.PI * r;
  const starts = slices.map((_, i) => slices.slice(0, i).reduce((n, s) => n + (s.value / total) * c, 0));
  return (
    <figure className="flex flex-col items-center gap-4">
      <div className="relative">
        <svg role="img" aria-label={title} viewBox="0 0 140 140" className="block h-36 w-36 -rotate-90">
          <title>{title}</title>
          <circle cx="70" cy="70" r={r} fill="none" stroke="var(--line)" strokeWidth="16" />
          {slices.map((s, i) => (
            <circle key={s.label} cx="70" cy="70" r={r} fill="none" stroke={TONE_VAR[s.tone]} strokeWidth="16" strokeDasharray={`${Math.max((s.value / total) * c - 2, 0)} ${c}`} strokeDashoffset={-starts[i]!} />
          ))}
        </svg>
        {centre ? <div className="absolute inset-0 flex items-center justify-center text-center">{centre}</div> : null}
      </div>
      <ul className="w-full space-y-2 text-[0.9375rem]">
        {slices.map((s) => (
          <li key={s.label} className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2 text-ink"><span aria-hidden="true" className="h-2.5 w-2.5 rounded-full" style={{ background: TONE_VAR[s.tone] }} />{s.label}</span>
            <span className="text-muted">{s.value}</span>
          </li>
        ))}
      </ul>
    </figure>
  );
}

/** A thin progress bar with a label row above it. */
export function ProgressBar({ label, value, note, tone = "primary" }: { label: string; value: number; note?: string; tone?: Tone }) {
  const v = Math.min(Math.max(value, 0), 100);
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-3 text-[0.9375rem]">
        <span className="text-ink">{label}</span>
        <span className="text-muted">{note ?? `${v}%`}</span>
      </div>
      <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={v} className="h-1.5 overflow-hidden rounded-full bg-line">
        <div className={`h-full rounded-full bg-current ${TONE_CLASS[tone]}`} style={{ width: `${v}%` }} />
      </div>
    </div>
  );
}

/** One row of a list card: a tinted icon-free dot, a title with a line under it, and a figure on the far side. */
export function ListRow({ title, line, figure, tone = "primary" }: { title: string; line?: string; figure: ReactNode; tone?: Tone }) {
  return (
    <li className="flex items-center justify-between gap-3 py-2.5">
      <span className="flex min-w-0 items-center gap-3">
        <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full bg-current ${TONE_CLASS[tone]}`} />
        <span className="min-w-0">
          <span className="block truncate text-[0.9375rem] font-medium text-ink">{title}</span>
          {line ? <span className="block truncate text-[0.8125rem] text-muted">{line}</span> : null}
        </span>
      </span>
      <span className="shrink-0 text-[0.9375rem] font-medium text-ink">{figure}</span>
    </li>
  );
}
