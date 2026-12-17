import localFont from "next/font/local";

/** Landing fonts, bundled (SIL Open Font License 1.1), so no font is fetched while the site runs. */
export const anton = localFont({
  src: [{ path: "./fonts/anton-latin-400-normal.woff2", weight: "400", style: "normal" }],
  variable: "--font-wl-anton",
  display: "swap",
});

export const sourceSans = localFont({
  src: [
    { path: "./fonts/source-sans-3-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/source-sans-3-latin-400-italic.woff2", weight: "400", style: "italic" },
    { path: "./fonts/source-sans-3-latin-600-normal.woff2", weight: "600", style: "normal" },
    { path: "./fonts/source-sans-3-latin-600-italic.woff2", weight: "600", style: "italic" },
    { path: "./fonts/source-sans-3-latin-700-normal.woff2", weight: "700", style: "normal" },
    { path: "./fonts/source-sans-3-latin-700-italic.woff2", weight: "700", style: "italic" },
  ],
  variable: "--font-wl-source-sans",
  display: "swap",
});

export const itim = localFont({
  src: [{ path: "./fonts/itim-latin-400-normal.woff2", weight: "400", style: "normal" }],
  variable: "--font-wl-itim",
  display: "swap",
});

export const poiret = localFont({
  src: [{ path: "./fonts/poiret-one-latin-400-normal.woff2", weight: "400", style: "normal" }],
  variable: "--font-wl-poiret",
  display: "swap",
});
