import { cookies } from "next/headers";
import { getBrandKit, EMPTY_KIT, type BrandKit } from "./brandkit.ts";
import { teamState } from "./gate.ts";
import { ensurePersonalWorkspace, listMemberships, pickWorkspace, type Membership } from "./workspaces.ts";

type Db = Parameters<typeof listMemberships>[0];

/** The workspace the person is working in. The cookie only says which one they picked; membership is always checked. */
export const currentWorkspace = async (db: Db, tenantId: string, userId: string): Promise<{ list: Membership[]; current: Membership }> => {
  await ensurePersonalWorkspace(db, tenantId, userId);
  const list = await listMemberships(db, tenantId, userId);
  return { list, current: pickWorkspace(list, (await cookies()).get("ws")?.value, userId)! };
};

/** The brand kit that applies to this person's new backdrops: empty unless Team features are on for the workspace. */
export const activeBrandKit = async (db: Db, tenantId: string, userId: string): Promise<{ kit: BrandKit; workspaceId: string }> => {
  const { current } = await currentWorkspace(db, tenantId, userId);
  const team = await teamState(db, tenantId, current);
  return { kit: team.on ? await getBrandKit(db, tenantId, current.workspaceId) : EMPTY_KIT, workspaceId: current.workspaceId };
};
