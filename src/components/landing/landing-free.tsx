import { at, LandingStage } from "./layer";
import { LandingCta, type LandingCtaProps } from "./landing-cta";
import { Lines } from "./lines";

export type LandingFreeProps = LandingCtaProps & { heading: string; subtitle: string };

/** Landing free backdrops: the magenta section that offers the free backdrops. */
export function LandingFree(p: LandingFreeProps) {
  return (
    <LandingStage height={436} background="var(--landing-magenta)" className="wl-free">
      <div className="wl-a wl-t wl-anton wl-white" style={at({ y: 36.26, fs: 98.1, lh: 98.1, x: 168 })}>{p.heading}</div>
      <p className="wl-a wl-t wl-ssp wl-tc wl-free-sub" style={at({ y: 149.73, fs: 32.89, lh: 38.5, x: 640 })}><Lines text={p.subtitle} /></p>
      <LandingCta {...p} x={520} y={270} waX={-77} arrowX={500} onDark />
    </LandingStage>
  );
}
