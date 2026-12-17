import type { Field } from "@puckeditor/core";
import type { SiteData } from "./site-data-shape.ts";

/**
 * The "Mailing list" setting of a block that holds a sign-up form. In the editor it is a list to pick from (the lists come through the
 * page metadata); with no metadata it falls back to a text box for the list id. Empty means the default list.
 */
export const mailingListField = (site: SiteData | null): Field =>
  site
    ? { type: "select", label: "Mailing list", options: [{ label: "Default list", value: "" }, ...site.mailingLists.map((l) => ({ label: l.name, value: l.id }))] }
    : { type: "text", label: "Mailing list (id)" };
