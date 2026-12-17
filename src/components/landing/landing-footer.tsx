import { ASSETS, at, LandingStage } from "./layer";
import { Lines } from "./lines";

export type LandingFooterProps = { perfectForLabel: string; text: string; copyright?: string };

/** Landing footer: the "perfect for" apps row, the closing paragraph and the pointing creature. */
export function LandingFooter(p: LandingFooterProps) {
  /* eslint-disable @next/next/no-img-element -- absolutely placed design layers at exact sizes */
  return (
    <LandingStage height={419} background="var(--landing-white)" className="wl-foot">
      <div className="wl-a wl-t wl-ssp wl-muted" style={at({ y: 73.72, fs: 19.5, lh: 19.5, x: 543 })}>{p.perfectForLabel}</div>
      <img className="wl-a" src={`${ASSETS}apps-logos.webp`} alt="" style={at({ x: 650, y: 59, w: 306 })} loading="lazy" decoding="async" />
      <p className="wl-a wl-t wl-ssp wl-muted" style={at({ y: 147.83, fs: 18.88, lh: 21.7, x: 545 })}><Lines text={p.text} /></p>
      {p.copyright ? <p className="wl-a wl-t wl-ssp wl-muted" style={at({ y: 306, fs: 18.88, lh: 21.7, x: 545 })}>{p.copyright}</p> : null}
      <img className="wl-a wl-z5" src={`${ASSETS}creature-pointing.webp`} alt="" style={at({ x: -53, y: -161, w: 625 })} loading="lazy" decoding="async" />
    </LandingStage>
  );
}
