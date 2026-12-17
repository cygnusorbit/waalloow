/** Turns a name into a short address: lowercase letters, numbers and single dashes. "Pro Plus!" becomes "pro-plus". */
export const slugify = (text: string, max = 64, letterFirst = false): string => {
  let s = text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+/, "");
  if (letterFirst) s = s.replace(/^[^a-z]+/, "");
  return s.slice(0, max).replace(/-+$/, "");
};
