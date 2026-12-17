"use client";
import { useState } from "react";
import { slugify } from "./slugify";

/**
 * A key or address that follows the name while the owner types it, and stops following once the owner edits it by hand.
 * Emptying it makes it follow again. Call reset() when the form is cleared.
 */
export function useAutoSlug(max = 64, letterFirst = false) {
  const [slug, setSlug] = useState("");
  const [edited, setEdited] = useState(false);
  return {
    slug,
    fromName: (name: string) => { if (!edited) setSlug(slugify(name, max, letterFirst)); },
    fromHand: (value: string) => { setEdited(value !== ""); setSlug(value); },
    reset: () => { setSlug(""); setEdited(false); },
  };
}
