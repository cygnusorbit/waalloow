export const MAX_LOGO_BYTES = 2 * 1024 * 1024;
const LOGO_TYPES = ["image/png", "image/jpeg", "image/webp"];

/** The value for an <input type="file"> accept attribute. The server accepts exactly these types (src/core/imaging/logo.ts). */
export const LOGO_ACCEPT = LOGO_TYPES.join(",");

/** null when the file can be used, otherwise the words to show the visitor. The server checks again on its own. */
export const logoFileProblem = (file: { type: string; size: number }): string | null => {
  if (!LOGO_TYPES.includes(file.type)) return "Use a PNG, JPG or WebP logo.";
  if (file.size === 0) return "The logo file is empty.";
  if (file.size > MAX_LOGO_BYTES) return "The logo must be smaller than 2 MB.";
  return null;
};

/** A brand name guessed from a file name, for the visitor to confirm: "acme-logo_v2.png" gives "Acme logo v2". */
export const nameFromFileName = (fileName: string): string => {
  const base = fileName.replace(/\.[^.]+$/, "").replace(/[-_.]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
  return base ? base.charAt(0).toUpperCase() + base.slice(1) : "";
};
