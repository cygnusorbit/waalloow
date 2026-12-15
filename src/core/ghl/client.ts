type FetchLike = typeof fetch;
const BASE = "https://services.leadconnectorhq.com";
const VERSION = "2021-07-28";

export type GhlConfig = {
  enabled: boolean;
  token: string;
  locationId: string;
  tags: string[];
  /** Where a customer lands after opting in, if the funnel lives in GHL. Empty keeps them in our app. */
  redirectUrl: string;
  /** Opportunity pipeline and stages (optional). A new sign-up opens an opportunity in signupStageId; a purchase in purchaseStageId. */
  pipelineId: string;
  signupStageId: string;
  purchaseStageId: string;
  /** Keys of GHL custom fields to keep up to date (optional): the customer's plan and credit balance. */
  fieldPlan: string;
  fieldCredits: string;
};

export const EMPTY_GHL: GhlConfig = { enabled: false, token: "", locationId: "", tags: [], redirectUrl: "", pipelineId: "", signupStageId: "", purchaseStageId: "", fieldPlan: "", fieldCredits: "" };

const headers = (token: string) => ({ Authorization: `Bearer ${token}`, Version: VERSION, "Content-Type": "application/json", Accept: "application/json" });

/** Creates the contact or updates it when the email already exists. */
export const upsertContact = async (
  cfg: Pick<GhlConfig, "token" | "locationId">,
  contact: { email: string; name?: string; tags?: string[]; source?: string; customFields?: { key: string; value: string }[] },
  fetchImpl: FetchLike = fetch,
): Promise<{ id: string }> => {
  const res = await fetchImpl(`${BASE}/contacts/upsert`, {
    method: "POST",
    headers: headers(cfg.token),
    body: JSON.stringify({
      locationId: cfg.locationId,
      email: contact.email,
      name: contact.name,
      tags: contact.tags,
      source: contact.source,
      ...(contact.customFields?.length ? { customFields: contact.customFields.map((f) => ({ key: f.key, field_value: f.value })) } : {}),
    }),
    signal: AbortSignal.timeout(10000),
  });
  const json = (await res.json().catch(() => ({}))) as { contact?: { id?: string }; message?: string };
  if (!res.ok || !json.contact?.id) throw new Error(`GoHighLevel refused the contact: ${json.message ?? res.status}`);
  return { id: json.contact.id };
};

/** Cheap read that proves the token works for the location. */
export const testConnection = async (cfg: Pick<GhlConfig, "token" | "locationId">, fetchImpl: FetchLike = fetch): Promise<{ ok: boolean; message: string }> => {
  try {
    const res = await fetchImpl(`${BASE}/locations/${encodeURIComponent(cfg.locationId)}`, { headers: headers(cfg.token), signal: AbortSignal.timeout(10000) });
    if (res.ok) return { ok: true, message: "Connected." };
    return { ok: false, message: res.status === 401 || res.status === 403 ? "GoHighLevel rejected this token or location." : `GoHighLevel answered ${res.status}.` };
  } catch {
    return { ok: false, message: "Could not reach GoHighLevel." };
  }
};

/** Takes tags off a contact (for example the old plan tag when the plan changes). */
export const removeTags = async (cfg: Pick<GhlConfig, "token">, contactId: string, tags: string[], fetchImpl: FetchLike = fetch): Promise<void> => {
  if (tags.length === 0) return;
  const res = await fetchImpl(`${BASE}/contacts/${encodeURIComponent(contactId)}/tags`, {
    method: "DELETE",
    headers: headers(cfg.token),
    body: JSON.stringify({ tags }),
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`GoHighLevel refused the tag change: ${res.status}`);
};

export const createOpportunity = async (
  cfg: Pick<GhlConfig, "token" | "locationId">,
  opp: { pipelineId: string; stageId: string; contactId: string; name: string; value?: number },
  fetchImpl: FetchLike = fetch,
): Promise<{ id: string }> => {
  const res = await fetchImpl(`${BASE}/opportunities/`, {
    method: "POST",
    headers: headers(cfg.token),
    body: JSON.stringify({ pipelineId: opp.pipelineId, locationId: cfg.locationId, name: opp.name, pipelineStageId: opp.stageId, status: "open", contactId: opp.contactId, ...(opp.value !== undefined ? { monetaryValue: opp.value } : {}) }),
    signal: AbortSignal.timeout(10000),
  });
  const json = (await res.json().catch(() => ({}))) as { opportunity?: { id?: string }; message?: string };
  if (!res.ok || !json.opportunity?.id) throw new Error(`GoHighLevel refused the opportunity: ${json.message ?? res.status}`);
  return { id: json.opportunity.id };
};
