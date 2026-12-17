import { ASSETS, at, LandingStage } from "./layer";
import { LandingCta, type LandingCtaProps } from "./landing-cta";
import { Lines } from "./lines";

export type LandingEngineProps = LandingCtaProps & {
  headTop: string;
  headBottom: string;
  paragraphTop: string;
  paragraphBottom: string;
  schematicOne: string;
  schematicTwo: string;
  bubbleOne: string;
  bubbleTwo: string;
  thoughts: { text: string }[];
};

type Thought = { x: number; y: number; rotate: number; flip: boolean; fs: number; textRotate: number };
const THOUGHTS: Thought[] = [
  { x: 159, y: 920.5, rotate: 0, flip: true, fs: 44, textRotate: -8 },
  { x: 45, y: 1098, rotate: -6, flip: true, fs: 30, textRotate: -8 },
  { x: 912, y: 927, rotate: 0, flip: false, fs: 40, textRotate: 14 },
  { x: 1000, y: 1110, rotate: 6, flip: false, fs: 40, textRotate: 21 },
];

/** Landing engine: the next-gen staging section with two schematics, speech bubbles and the peeking creature. */
export function LandingEngine(p: LandingEngineProps) {
  /* eslint-disable @next/next/no-img-element -- absolutely placed design layers at exact sizes */
  return (
    <LandingStage height={1375} background="var(--landing-white)" className="wl-staging">
      <div className="wl-a wl-t wl-anton" style={at({ y: -3.71, fs: 91.58, lh: 91.58, x: 85 })}>{p.headTop}</div>
      <div className="wl-a wl-t wl-anton" style={at({ y: 100.46, fs: 70.85, lh: 70.85, x: 138 })}>{p.headBottom}</div>
      <figure className="wl-a wl-dia" style={at({ x: 107, y: 203, w: 422, h: 387 })}>
        <img src={`${ASSETS}diagram-layers.webp`} alt="" style={at({ x: 27, y: 20, w: 365 })} loading="lazy" decoding="async" />
        <figcaption>{p.schematicOne}</figcaption>
      </figure>
      <p className="wl-a wl-t wl-ssp wl-body" style={at({ y: 223.82, fs: 28.29, lh: 33.4, x: 586 })}><Lines text={p.paragraphTop} /></p>
      <LandingCta {...p} x={657} y={426} waX={-79} arrowX={497} />
      <div className="wl-a wl-bub" style={at({ x: 109, y: 641, w: 235, h: 109 })}><img src={`${ASSETS}bubble-speech.webp`} alt="" /><span>{p.bubbleOne}</span></div>
      <div className="wl-a wl-bub" style={at({ x: 384, y: 646, w: 235, h: 109 })}><img src={`${ASSETS}bubble-speech.webp`} alt="" /><span>{p.bubbleTwo}</span></div>
      <p className="wl-a wl-t wl-ssp wl-body" style={at({ y: 753.82, fs: 28.29, lh: 33.4, x: 105 })}><Lines text={p.paragraphBottom} /></p>
      <figure className="wl-a wl-dia" style={at({ x: 765, y: 601, w: 422, h: 332 })}>
        <img src={`${ASSETS}diagram-photonic.webp`} alt="" style={at({ x: 18, y: 19, w: 387 })} loading="lazy" decoding="async" />
        <figcaption>{p.schematicTwo}</figcaption>
      </figure>
      {THOUGHTS.map((g, i) => (
        <div key={i} className="wl-a wl-thought" style={at({ x: g.x, y: g.y, w: 238, h: 195 }, { transform: `rotate(${g.rotate}deg)` })}>
          <img src={`${ASSETS}bubble-thought.webp`} alt="" style={{ transform: `scaleX(${g.flip ? -1 : 1})` }} loading="lazy" decoding="async" />
          <span style={at({ fs: g.fs }, { transform: `rotate(${g.textRotate}deg)` })}><Lines text={p.thoughts[i]?.text ?? ""} /></span>
        </div>
      ))}
      <img className="wl-a wl-z4" src={`${ASSETS}creature-peek.webp`} alt="" style={at({ x: 147, y: 955, w: 980 })} loading="lazy" decoding="async" />
      <img className="wl-a wl-z4 wl-blink" src={`${ASSETS}creature-lids.webp`} alt="" aria-hidden="true" style={at({ x: 147, y: 1214.9, w: 980 })} loading="lazy" decoding="async" />
    </LandingStage>
  );
}
