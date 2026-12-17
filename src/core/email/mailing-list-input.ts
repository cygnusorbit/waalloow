export class MailingListError extends Error {}

/** Checks what the Add Mailing List popup sent. Pure, so it is tested without a database. */
export const cleanListInput = (raw: { name: unknown; description: unknown }): { name: string; description: string } => {
  const name = String(raw.name ?? "").replace(/\s+/g, " ").trim();
  const description = String(raw.description ?? "").trim();
  if (!name) throw new MailingListError("Type a name for the mailing list.");
  if (name.length > 80) throw new MailingListError("The name can be at most 80 characters.");
  if (description.length > 300) throw new MailingListError("The description can be at most 300 characters.");
  return { name, description };
};
