import { useId } from "react";
import type { Field } from "@puckeditor/core";
import { safeHref } from "@/core/pages/safe";
import { ASSETS, at } from "./layer";
import { LandingSiteField } from "./landing-site-field";
import { StartLauncher } from "./start-modal";

/** sitePlaceholder is the text the box types out; siteHint is what the box shows while the visitor is in it. */
export type LandingCtaProps = { siteLabel: string; sitePlaceholder: string; siteHint?: string; buttonLabel: string; uploadLabel: string; uploadHref: string; mailingListId?: string };

export const ctaFields = {
  siteLabel: { type: "text" },
  sitePlaceholder: { type: "text" },
  siteHint: { type: "text" },
  buttonLabel: { type: "text" },
  uploadLabel: { type: "text" },
  uploadHref: { type: "text" },
  mailingListId: { type: "text" },
} satisfies Record<keyof LandingCtaProps, Field>;


type Place = { x: number; y: number; waX: number; arrowX: number; onDark?: boolean };

/** The email box with its button and the upload link. Both open the start popup; without JavaScript the box goes to /start?email=. */
export function LandingCta(p: LandingCtaProps & Place) {
  const id = useId();
  /* eslint-disable @next/next/no-img-element -- absolutely placed design layers at exact sizes */
  return (
    <StartLauncher className={`wl-a wl-cta${p.onDark ? " wl-on-dark" : ""}`} style={at({ x: p.x, y: p.y, w: 495, h: 83 })} mailingListId={p.mailingListId} noteClassName="wl-a wl-note" noteStyle={at({ x: 0, y: 126, w: 495, fs: 15 })}>
      <img className="wl-a" src={`${ASSETS}input-bar.webp`} alt="" style={at({ x: 0, y: 0, w: 495 })} loading="lazy" decoding="async" />
      <img className="wl-a" src={`${ASSETS}mark-wa.webp`} alt="" style={at({ x: p.waX, y: 13, w: 72 })} loading="lazy" decoding="async" />
      <img className="wl-a wl-cta-arrow" src={`${ASSETS}arrow-splash.webp`} alt="" style={at({ x: p.arrowX, y: 16, w: 75 })} loading="lazy" decoding="async" />
      <label className="wl-sr" htmlFor={`${id}site`}>{p.siteLabel}</label>
      <LandingSiteField id={`${id}site`} style={at({ x: 14, y: 15, w: 304, h: 54 })} typed={p.sitePlaceholder} hint={p.siteHint ?? ""} />
      <button className="wl-a wl-go" style={at({ x: 329, y: 12, w: 157, h: 58 })} type="submit">{p.buttonLabel}</button>
      <a className="wl-a wl-upl" href={safeHref(p.uploadHref)} style={at({ x: 252, y: 95.5, fs: 20.93 })}>
        <span>or</span>{" "}
        <svg className="wl-cloud" viewBox="0 0 24 18" aria-hidden="true">
          <path d="M6.5 17A5.5 5.5 0 0 1 5.6 6.1 7 7 0 0 1 19 7.6 4.8 4.8 0 0 1 18 17z" fill="currentColor" />
          <path d="M12 14V8.2M9.2 10.6 12 7.8l2.8 2.8" stroke="var(--cloud-in, var(--landing-white))" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </svg>{" "}
        <u>{p.uploadLabel}</u>
      </a>
    </StartLauncher>
  );
}
