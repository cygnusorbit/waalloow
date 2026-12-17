import { ASSETS, at, LandingStage } from "./layer";
import { Lines } from "./lines";

type Win = { title: string; mark: string; caption: string; image: string };
export type LandingImpressionProps = {
  heading: string;
  windowA: Win;
  windowB: Win;
  windowC: Win;
  ledeName: string;
  ledeFirst: string;
  ledeSecond: string;
  ledeKora: string;
  /** What Lumi's speech bubble says. The words are part of the picture, so this is its description for screen readers. Optional because pages saved before it existed do not have it; the block render fills in the default. */
  bubble?: string;
};

type Geometry = { x: number; y: number; w: number; h: number; rotate: number; crop: { left: number; top: number; width: number; rotate: number }; star?: boolean };

const WINDOWS: Geometry[] = [
  { x: 101, y: 146.93, w: 404, h: 342.15, rotate: -3, crop: { left: -45.5, top: -21.48, width: 459.76, rotate: 3 } },
  { x: 436, y: 203.93, w: 404, h: 342.15, rotate: 5, crop: { left: -46.5, top: -13.73, width: 468.56, rotate: -5 }, },
  { x: 776, y: 149, w: 516, h: 437, rotate: 0, crop: { left: -36, top: -9.29, width: 463, rotate: 0 }, star: true },
];

/* eslint-disable @next/next/no-img-element -- absolutely placed design layers at exact sizes */
const Window = ({ g, w }: { g: Geometry; w: Win }) => (
  <div className="wl-a wl-win" style={at({ x: g.x, y: g.y, w: g.w, h: g.h }, { transform: `rotate(${g.rotate}deg)` })}>
    <img className="wl-wf" src={`${ASSETS}window-frame.webp`} alt="" loading="lazy" decoding="async" />
    <div className="wl-wscreen">
      <img
        src={w.image}
        alt=""
        style={{ left: `calc(${g.crop.left}*var(--k))`, top: `calc(${g.crop.top}*var(--k))`, width: `calc(${g.crop.width}*var(--k))`, transform: `rotate(${g.crop.rotate}deg)` }}
        loading="lazy"
        decoding="async"
      />
    </div>
    <div className="wl-wt">{w.title}&nbsp;{g.star ? <b className="wl-star">{w.mark}</b> : <i>{w.mark}</i>}</div>
    <div className="wl-ws">{w.caption}</div>
  </div>
);

/** Landing impression: the navy section with three call windows and the creature's message. */
export function LandingImpression(p: LandingImpressionProps) {
  const wins = [p.windowA, p.windowB, p.windowC];
  return (
    <LandingStage height={1024} background="var(--landing-navy)" className="wl-impression">
      <div className="wl-a wl-t wl-anton" style={at({ y: 62.75, fs: 58.65, lh: 58.65, x: 259 }, { color: "var(--landing-white)" })}>{p.heading}</div>
      {WINDOWS.map((g, i) => <Window key={i} g={g} w={wins[i]} />)}
      <img className="wl-a wl-z5" src={`${ASSETS}creature-thinking.webp`} alt="" style={at({ x: -58, y: 325, w: 748 })} loading="lazy" decoding="async" />
      <img className="wl-a wl-z6" src={`${ASSETS}bubble-lumi.webp`} alt={p.bubble ?? ""} style={at({ x: -16, y: 435, w: 196 })} loading="lazy" decoding="async" />
      <p className="wl-a wl-t wl-ssp wl-lede" style={at({ x: 592, y: 597.69, fs: 28.68, lh: 33.4 })}>
        <b><i>{p.ledeName}</i></b>, <Lines text={p.ledeFirst} />
        <br /><br />
        <Lines text={p.ledeSecond} /> <em className="wl-kora">{p.ledeKora}</em>.
      </p>
      <img className="wl-a" src={`${ASSETS}crystal.webp`} alt="" style={at({ x: 1100, y: 872, w: 96 })} loading="lazy" decoding="async" />
    </LandingStage>
  );
}
