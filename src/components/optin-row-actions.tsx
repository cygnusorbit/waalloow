import { deleteOptinAction } from "@/core/email/optin-admin-actions";
import { OptinListsForm } from "@/components/mailing-list-forms";
import { PersonCell } from "@/components/ui/avatar";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import { ModalButton } from "@/components/ui/modal";
import { StatusBadge } from "@/components/ui/status-badge";

export type OptinView = { id: string; email: string; source: string; consentText: string; hasAccount: boolean; state: string; asked: string; confirmed: string; unsubscribed: string };

/** The bin and the eye at the end of a subscriber row. The eye opens a popup with that person's consent details. */
export function OptinRowActions({ r, lists, listIds }: { r: OptinView; lists?: { id: string; name: string }[]; listIds?: string[] }) {
  return (
    <div className="flex items-center gap-1">
      <ConfirmDelete name={r.email} label="Delete subscriber" icon warning="Its consent record goes with it, so you can no longer show proof of consent for this address." onDelete={deleteOptinAction.bind(null, r.id)} />
      <ModalButton icon="eye" label={`View ${r.email}`} title="Subscriber details">
        <div className="mb-5"><PersonCell name={r.email} line={r.state} /></div>
        <dl className="grid grid-cols-[9rem_1fr] gap-x-4 gap-y-3 text-sm">
          <dt className="text-muted">Email</dt><dd className="break-all">{r.email}</dd>
          <dt className="text-muted">Status</dt><dd><StatusBadge status={r.state} /></dd>
          <dt className="text-muted">Source</dt><dd>{r.source}</dd>
          <dt className="text-muted">Wording shown</dt><dd>{r.consentText}</dd>
          <dt className="text-muted">Asked</dt><dd>{r.asked}</dd>
          <dt className="text-muted">Confirmed</dt><dd>{r.confirmed}</dd>
          <dt className="text-muted">Unsubscribed</dt><dd>{r.unsubscribed}</dd>
          <dt className="text-muted">Has an account</dt><dd>{r.hasAccount ? "Yes" : "No"}</dd>
        </dl>
        {lists && lists.length > 0 ? <OptinListsForm optinId={r.id} lists={lists} selected={listIds ?? []} /> : null}
      </ModalButton>
    </div>
  );
}
