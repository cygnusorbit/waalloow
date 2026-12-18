import type { WsRole } from "./workspaces.ts";

/** The plan entitlement that lets a person own more than their personal workspace. Its limit is how many extra ones; no number means unlimited. */
export const TEAM_WORKSPACES_KEY = "team.workspaces";

export const MAX_WORKSPACE_NAME = 80;

/** `limit`: undefined = the plan does not have the entitlement, null = unlimited, number = how many extra workspaces. */
export const canCreateWorkspace = (limit: number | null | undefined, ownedExtra: number): boolean => (limit === undefined ? false : limit === null ? true : ownedExtra < limit);

export const canRenameWorkspace = (role: WsRole): boolean => role === "owner" || role === "admin";

/** Only the owner hands a workspace over, and a person's own personal workspace stays theirs. */
export const canTransferWorkspace = (role: WsRole, personal: boolean): boolean => role === "owner" && !personal;

export const cleanWorkspaceName = (raw: string): string => {
  const name = raw.replace(/\s+/g, " ").trim();
  if (!name) throw new Error("Give the workspace a name.");
  if (name.length > MAX_WORKSPACE_NAME) throw new Error(`The name can be up to ${MAX_WORKSPACE_NAME} characters.`);
  return name;
};

/** Only the owner deletes a workspace, and a person's own personal workspace cannot be deleted (it goes with the account). */
export const canDeleteWorkspace = (role: WsRole, personal: boolean): boolean => role === "owner" && !personal;
