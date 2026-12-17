import { at, LandingStage } from "./layer";
import { LandingCta, type LandingCtaProps } from "./landing-cta";
import { Lines } from "./lines";

export type LandingWhyProps = LandingCtaProps & { heading: string; script: string; paragraph: string };

/** Landing why: the navy "why you need this" section with the website box. */
export function LandingWhy(p: LandingWhyProps) {
  return (
    <LandingStage height={645} background="var(--landing-navy)" className="wl-why">
      <div className="wl-a wl-t wl-anton wl-white" style={at({ y: 65.81, fs: 95.34, lh: 95.34, x: 197 })}>{p.heading}</div>
      <div className="wl-a wl-t wl-script" style={at({ y: 117.59, fs: 44.8, lh: 44.8, x: 903 })}>{p.script}</div>
      <p className="wl-a wl-t wl-ssp wl-tc wl-white" style={at({ y: 186.19, fs: 36.76, lh: 43, x: 640.5 })}><Lines text={p.paragraph} /></p>
      <LandingCta {...p} x={401} y={397} waX={-77} arrowX={500} onDark />
    </LandingStage>
  );
}
