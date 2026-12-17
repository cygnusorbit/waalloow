export type LegalSection = { title: string; body: string[] };

const LEAD = /^([^.\n]{3,38})\.\s+([\s\S]+)$/;

/** A short line with no closing punctuation is a section title; the paragraphs after it belong to it. Nothing is hidden or dropped. */
export const toSections = (paragraphs: string[]): LegalSection[] => {
  const out: LegalSection[] = [];
  for (const p of paragraphs) {
    const isTitle = p.length <= 80 && !p.includes("\n") && !/[.:;,]$/.test(p);
    const last = out[out.length - 1];
    const lead = isTitle ? null : LEAD.exec(p);
    if (isTitle) out.push({ title: p, body: [] });
    else if (lead) out.push({ title: lead[1] ?? "", body: [lead[2] ?? ""] });
    else if (last) last.body.push(p);
    else out.push({ title: "", body: [p] });
  }
  return out;
};

/** The first line of a legal text is its heading; the rest is plain text split into sections. */
export const parseLegalText = (text: string, fallbackTitle: string): { heading: string; sections: LegalSection[] } => {
  const [first = "", ...rest] = text.split("\n");
  const paragraphs = rest.join("\n").split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  return { heading: first.trim() || fallbackTitle, sections: toSections(paragraphs) };
};
