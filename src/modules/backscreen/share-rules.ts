import { createHash, randomBytes } from "node:crypto";

/** How long a share link lives. "never" means until the owner turns it off. */
export const SHARE_EXPIRY_CHOICES = [
  { value: "1", label: "1 day" },
  { value: "7", label: "7 days" },
  { value: "30", label: "30 days" },
  { value: "never", label: "Never" },
] as const;

/** A backdrop can have this many live links at once, so a list of them stays readable and a leak is easy to clean up. */
export const MAX_ACTIVE_LINKS = 10;

const DAY = 86_400_000;

/** The moment a link ends for a chosen expiry: a Date, null for never, or undefined when the choice is not one of the offered ones. */
export const expiryFor = (choice: string, now: Date): Date | null | undefined => {
  if (choice === "never") return null;
  if (choice === "1" || choice === "7" || choice === "30") return new Date(now.getTime() + Number(choice) * DAY);
  return undefined;
};

/** 24 random bytes as 32 URL-safe characters: too many to guess. Only its hash is stored, so the link is shown once. */
export const newShareToken = (): string => randomBytes(24).toString("base64url");
export const isShareToken = (t: string): boolean => /^[A-Za-z0-9_-]{32}$/.test(t);
export const hashShareToken = (t: string): string => createHash("sha256").update(t).digest("hex");

export type ShareState = "active" | "expired" | "off";

/** Turned off wins over expired, because the owner's choice is the clearer thing to show. */
export const shareState = (l: { expiresAt: Date | null; revokedAt: Date | null }, now: Date): ShareState =>
  l.revokedAt ? "off" : l.expiresAt && l.expiresAt.getTime() <= now.getTime() ? "expired" : "active";
