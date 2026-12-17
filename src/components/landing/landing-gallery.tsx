"use client";
import { type MouseEvent, useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { safeHref } from "@/core/pages/safe";
import { sourceSans } from "./fonts";
import { ASSETS, at, LandingStage } from "./layer";
import { Lines } from "./lines";

export type LandingGalleryProps = {
  headTop: string;
  headBottom: string;
  subtitle: string;
  moreLabel: string;
  moreHref: string;
  items: { image: string; alt: string }[];
};

const CELLS = [
  { x: 116, y: 368, w: 365, h: 274 }, { x: 460, y: 367, w: 365, h: 274 }, { x: 806, y: 368, w: 365, h: 274 },
  { x: 115, y: 619, w: 365, h: 274 }, { x: 461, y: 619, w: 365, h: 274 }, { x: 806, y: 619, w: 365, h: 274 },
  { x: 115, y: 871, w: 365, h: 274 }, { x: 461, y: 871, w: 365, h: 274 },
];
const MORE = { x: 806, y: 871, w: 365, h: 273 };

type Item = LandingGalleryProps["items"][number];

/** The photo viewer: Escape closes, arrow keys step through, a click outside the photo closes. Rendered into <body>. */
function Viewer({ items, index, step, onClose }: { items: Item[]; index: number; step: (d: number) => void; onClose: () => void }) {
  const closeButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeButton.current?.focus();
    const root = document.documentElement;
    const before = root.style.overflow;
    root.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowLeft") step(-1);
      else if (e.key === "ArrowRight") step(1);
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      root.style.overflow = before;
    };
  }, [step, onClose]);
  const item = items[index];
  return createPortal(
    <div className={`wl-lb ${sourceSans.variable}`} role="dialog" aria-modal="true" aria-label="Photo viewer" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <button ref={closeButton} type="button" className="wl-lb-x" aria-label="Close" onClick={onClose}>&times;</button>
      <button type="button" className="wl-lb-p" aria-label="Previous" onClick={() => step(-1)}>&#8249;</button>
      <button type="button" className="wl-lb-n" aria-label="Next" onClick={() => step(1)}>&#8250;</button>
      <figure>
        {/* eslint-disable-next-line @next/next/no-img-element -- the photo at its own size */}
        <img src={safeHref(item.image)} alt={item.alt} />
        <figcaption>{item.alt}</figcaption>
      </figure>
    </div>,
    document.body,
  );
}

/** Landing gallery: a grid of example backdrops that open larger in a viewer. */
export function LandingGallery(p: LandingGalleryProps) {
  const items = p.items.slice(0, CELLS.length);
  const [open, setOpen] = useState<number | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const count = items.length;
  const step = useCallback((d: number) => setOpen((i) => (i === null || count === 0 ? i : (i + d + count) % count)), [count]);
  const close = useCallback(() => { setOpen(null); opener.current?.focus(); }, []);
  const openAt = (i: number) => (e: MouseEvent<HTMLAnchorElement>) => { e.preventDefault(); opener.current = e.currentTarget; setOpen(i); };

  /* eslint-disable @next/next/no-img-element -- absolutely placed design layers at exact sizes */
  return (
    <LandingStage height={1188} background="var(--landing-white)" className="wl-looks">
      <div className="wl-a wl-t wl-anton wl-navy-ink" style={at({ y: 29.93, fs: 100.62, lh: 100.62, x: 123 })}>{p.headTop}</div>
      <div className="wl-a wl-t wl-anton wl-navy-ink" style={at({ y: 123.93, fs: 100.62, lh: 100.62, x: 123 })}>{p.headBottom}</div>
      <p className="wl-a wl-t wl-ssp wl-navy-ink" style={at({ y: 237.85, fs: 34.77, lh: 41, x: 123 })}><Lines text={p.subtitle} /></p>
      <img className="wl-a" src={`${ASSETS}diagram-perspective.webp`} alt="" style={at({ x: 922, y: 125, w: 251 })} loading="lazy" decoding="async" />
      {items.map((it, i) => (
        <a key={i} className="wl-a wl-gcell" href={safeHref(it.image)} style={at(CELLS[i])} onClick={openAt(i)}>
          <img src={safeHref(it.image)} alt={it.alt} loading="lazy" decoding="async" />
        </a>
      ))}
      <a className="wl-a wl-gcell wl-gmore" href={safeHref(p.moreHref)} style={at(MORE)}><span style={at({ fs: 22.6 })}>{p.moreLabel}</span></a>
      <img className="wl-a" src={`${ASSETS}crystal.webp`} alt="" style={at({ x: 1068, y: 976, w: 140 })} loading="lazy" decoding="async" />
      <img className="wl-a" src={`${ASSETS}creature-edge.webp`} alt="" style={at({ x: 1172, y: 21, w: 615 })} loading="lazy" decoding="async" />
      {open !== null && items[open] ? <Viewer items={items} index={open} step={step} onClose={close} /> : null}
    </LandingStage>
  );
}
