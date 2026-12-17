/** Hosts that belong to the platform itself (local dev, the main domain). From the PLATFORM_HOSTS setting. */
export const platformHosts = (): string[] => (process.env.PLATFORM_HOSTS ?? "localhost").split(",").map((h) => h.trim()).filter(Boolean);
