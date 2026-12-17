/** Default props of the Landing blocks. One source for the block list in config.tsx and the "Landing page (full)" template. */
import type { LandingHeroProps } from "./landing-hero";
import type { LandingImpressionProps } from "./landing-impression";
import type { LandingMeetProps } from "./landing-meet";
import type { LandingEngineProps } from "./landing-engine";
import type { LandingWhyProps } from "./landing-why";
import type { LandingHowProps } from "./landing-how";
import type { LandingGalleryProps } from "./landing-gallery";
import type { LandingFreeProps } from "./landing-free";
import type { LandingFooterProps } from "./landing-footer";
import type { LandingCtaProps } from "./landing-cta";

export const ctaDefaults = {
  siteLabel: "Your email",
  sitePlaceholder: "Enter your email here!",
  siteHint: "you@yourcompany.com",
  buttonLabel: "Make Mine",
  uploadLabel: "upload your logo",
  uploadHref: "/start",
} satisfies LandingCtaProps;

export const landingDefaults = {
  LandingHero: {
        pillLabel: "My Backdrop", pillHref: "/start",
        headlineTop: "YOUR BRAND BEHIND", headlineBottom: "EVERY CALL !!",
        subtitle: "Turn your logo into a photoreal video-call backdrop in\nabout 9 seconds with WaallooW. Free to try.",
        siteLabel: "Your email", sitePlaceholder: "Enter your email here!", siteHint: "you@yourcompany.com", buttonLabel: "Make Mine",
        uploadLabel: "upload your logo", uploadHref: "/start", perfectForLabel: "Perfect for",
        playEffect: "yes",
        pairs: [
          { before: "/landing/assets/call-doctor-conference.webp", after: "/landing/assets/call-doctor-office.webp", beforeAlt: "Doctor in a conference hall", afterAlt: "Doctor in an office with a branded wall" },
          { before: "/landing/assets/call-may-before.webp", after: "/landing/assets/call-may-after.webp", beforeAlt: "May cooking in a busy home kitchen", afterAlt: "The same call in an office with the May's Kitchen logo on the wall" },
          { before: "/landing/assets/call-aston-before.webp", after: "/landing/assets/call-aston-after.webp", beforeAlt: "A man on a call from his apartment", afterAlt: "The same call in a lobby with the Aston logo on the wall" },
        ],
      } satisfies LandingHeroProps,
  LandingImpression: {
        heading: "EVERY CALL IS A BRAND IMPRESSION",
        windowA: { title: "Amateur", mark: "\u{1F615}", caption: "Your logo on the wall.", image: "/landing/assets/call-hupseng-cafe.webp" },
        windowB: { title: "Beginner", mark: "\u{1F642}", caption: "Blurred, still forgettable.", image: "/landing/assets/call-hupseng-blur.webp" },
        windowC: { title: "WaallooW Technology", mark: "\u2605", caption: "Your logo on the wall.", image: "/landing/assets/call-hupseng-office.webp" },
        ledeName: "Waa-llooow",
        ledeFirst: "I have watched your human\nmeetings through my night-vision eyes, and\nfrankly, the visual bar on Earth is on the floor!\nProspects, clients, and candidates spend hours\nstaring behind you. Yet! right now they see blurred\nbedrooms, generic stock offices, or empty walls.",
        ledeSecond: "When I try to show that to my people on\nPlanet Lumaria, they just whir-blip in\ndisbelief",
        ledeKora: "(kora-blim-no!)",
        bubble: "I\u2019m Lumi, from Planet Lumaria",
      } satisfies LandingImpressionProps,
  LandingMeet: {
        heading: "MEET",
        before: "/landing/assets/call-ocean.webp", beforeAlt: "Man waving from a seaside office",
        after: "/landing/assets/call-street.webp", afterAlt: "Same man waving from a street stall",
      } satisfies LandingMeetProps,
  LandingEngine: {
        headTop: "Next-Gen Visual Staging Engine", headBottom: "powered by precision light-layering",
        paragraphTop: "Drop in your logo, and it builds a realistic room with\nyour brand on the wall. Your logo is placed as its own\nsacred layer\u2014with true perspective, lighting, and\nshadow. My tech never redraws or distorts it, so your\nmark stays sharp, accurate, and on-brand.",
        paragraphBottom: "Choose a style, from clean corporate to warm and\ncreative. You can also speak to it in plain human words\n(vel-tor\u2014\"easy command\"). Ask for \"more plants\" or\n\"evening light\" and watch the room shift in seconds.",
        schematicOne: "MULTI-LAYER LIGHT SEPARATION SCHEMATIC", schematicTwo: "PHOTONIC ENERGY CONDUIT ROUTING",
        bubbleOne: "\"more plants\"", bubbleTwo: "\"evening light\"",
        thoughts: [{ text: "Slow +\nMore $$" }, { text: "Inconsistent" }, { text: "Look\nBlurred" }, { text: "Look\nGeneric" }],
        ...ctaDefaults,
      } satisfies LandingEngineProps,
  LandingWhy: {
        heading: "WHY YOU NEED THIS", script: "(Zel-Kora)",
        paragraph: "WaallooW fixes all four in the time it takes to brew a cup of\nEarth coffee (paff-lum!) so upload your logo with WaallooW\nand help me raise Earth's video-call technology!",
        ...ctaDefaults,
      } satisfies LandingWhyProps,
  LandingHow: {
        heading: "HOW IT WORKS", script: "(Tora-Vael)", subtitle: "No design skills, no Photoshop, 5 free tries a day.",
        steps: [
          { title: "Enter your email", text: "Type your email, then paste your\nwebsite or upload your logo. We pull\nyour logo automatically." },
          { title: "Pick a style", text: "Pick a style. Professional, creative,\nminimal, or describe your own." },
          { title: "Use it", text: "Get your backdrop. It's ready in about\n9 seconds. Download it, then set it up\nin Zoom, Teams, Meet, Webex, or Slack\nwith our step-by-step guide." },
        ],
      } satisfies LandingHowProps,
  LandingGallery: {
        headTop: "WHAT IT LOOKS", headBottom: "LIKE WITH YOUR LOGO",
        subtitle: "Example companies, real results: every backdrop here\nwas made by WaallooW in about 9 seconds.",
        moreLabel: "Go see gallery...", moreHref: "#gallery",
        items: [
          { image: "/landing/assets/gallery-1.webp", alt: "NovaFrame lobby" }, { image: "/landing/assets/gallery-2.webp", alt: "Kestrel lounge" },
          { image: "/landing/assets/gallery-3.webp", alt: "Verdant conservatory" }, { image: "/landing/assets/gallery-4.webp", alt: "VALO seaside office" },
          { image: "/landing/assets/gallery-5.webp", alt: "Veloura penthouse" }, { image: "/landing/assets/gallery-6.webp", alt: "Aura Lab studio" },
          { image: "/landing/assets/gallery-7.webp", alt: "Solaris atrium" }, { image: "/landing/assets/gallery-8.webp", alt: "KansoLab lounge" },
        ],
      } satisfies LandingGalleryProps,
  LandingFree: {
        heading: "FREE BACKDROPS FOR YOU",
        subtitle: "Office and fun rooms without a logo, free for Zoom, Teams and Meet.\nEnter your email below, to create a free account and access free downloads.",
        ...ctaDefaults,
      } satisfies LandingFreeProps,
  LandingFooter: {
        perfectForLabel: "Perfect for",
        text: "WaallooW lets you create professional branded video call backgrounds that look\nlike real offices, with your logo displayed as a realistic wall-mounted sign. Perfect\nfor Zoom, Microsoft Teams, Google Meet, Webex, Slack, and any video\nconferencing platform.",
    copyright: "Copyrights\u00a0 \u00a9 2026. All Rights Reserved",
      } satisfies LandingFooterProps,
};
