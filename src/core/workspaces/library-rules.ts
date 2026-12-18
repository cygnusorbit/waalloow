import type { WsRole } from "./workspaces.ts";

/** Who may do what in the Shared library: members, admins and owners add; viewers only look. */
export const canAddToLibrary = (role: WsRole): boolean => role !== "viewer";

/** The person who shared an item can take it back, and so can a workspace owner or admin. Viewers never can. */
export const canRemoveFromLibrary = (role: WsRole, sharedBy: string, userId: string): boolean =>
  role === "owner" || role === "admin" || (role !== "viewer" && sharedBy === userId);
