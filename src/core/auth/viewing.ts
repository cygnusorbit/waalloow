/** The Master's id when the session is a "View as customer" session, otherwise null. */
export const impersonatorOf = (auth: { session: unknown }): string | null => (auth.session as { impersonatedBy?: string | null }).impersonatedBy ?? null;

/**
 * Who to write in the audit log: the person whose account it is, plus the Master when one is acting as them (plan 3a item 14).
 * Spread it into the entry: `{ ...auditWho(session), action }`.
 */
export const auditWho = (auth: { session: unknown; user: { id: string } }): { actorId: string; impersonatorId?: string } => {
  const impersonatorId = impersonatorOf(auth);
  return impersonatorId ? { actorId: auth.user.id, impersonatorId } : { actorId: auth.user.id };
};
