import type { ReactNode } from "react";
import { buttonStyles } from "./button";
import { Card, CardBody, CardHeader } from "./card";
import { FormActions, FormGrid } from "./field";

/**
 * The inside of a saved form: a two-column field grid, messages, and the Save button at the bottom right.
 * Put it inside the page's <form>. By default it is its own card (with a header when a title is given).
 * Pass bare when the page already draws the card or toolbar around the form.
 * Fields are Field rows, or anything that spans both columns with md:col-span-2.
 */
export function FormCard({ title, subtitle, children, messages, button = "Save", pending = false, bare = false }: { title?: string; subtitle?: string; children: ReactNode; messages?: ReactNode; button?: string; pending?: boolean; bare?: boolean }) {
  const body = (
    <>
      <FormGrid>{children}</FormGrid>
      {messages ? <div className="mt-4 space-y-1">{messages}</div> : null}
      <FormActions>
        <button type="submit" disabled={pending} className={buttonStyles("primary", "md", "ml-auto")}>{button}</button>
      </FormActions>
    </>
  );
  if (bare) return body;
  return (
    <Card>
      {title ? <CardHeader title={title} subtitle={subtitle} /> : null}
      <CardBody className={title ? "pt-0" : undefined}>{body}</CardBody>
    </Card>
  );
}

/** One line of form feedback in the shared colours. */
export const FormMessage = ({ kind, children }: { kind: "error" | "saved"; children: ReactNode }) =>
  kind === "error"
    ? <p role="alert" className="text-[0.8125rem] text-danger-ink">{children}</p>
    : <p role="status" className="text-[0.8125rem] text-success-ink">{children}</p>;
