"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { buildDeps } from "./deps.ts";
import { requireStudio } from "./guard.ts";
import { deleteAsset, findTool, runTool, StudioError, uploadAsset } from "./service.ts";

export type StudioState = { error?: string; uploaded?: string } | undefined;
const text = (f: FormData, n: string) => String(f.get(n) ?? "");

const readFile = async (f: FormData, name: string): Promise<{ fileName: string; data: Buffer } | null> => {
  const file = f.get(name);
  if (!(file instanceof File) || file.size === 0) return null;
  return { fileName: file.name, data: Buffer.from(await file.arrayBuffer()) };
};

const refuse = (s: { session: unknown; canEdit: boolean }) => {
  if ((s.session as { impersonatedBy?: string | null }).impersonatedBy) throw new StudioError("invalid_input", "You are viewing as this customer, so changes are turned off.");
  if (!s.canEdit) throw new StudioError("invalid_input", "You can look at this workspace's files but not change them.");
};

/** Adds a picture to My Files. */
export async function uploadAction(_p: StudioState, form: FormData): Promise<StudioState> {
  const s = await requireStudio();
  try {
    refuse(s);
    const f = await readFile(form, "file");
    if (!f) throw new StudioError("invalid_input", "Choose a picture first.");
    await uploadAsset(buildDeps(), { tenantId: s.tenant.id, workspaceId: s.workspace.workspaceId, userId: s.session.user.id, fileName: f.fileName, data: f.data });
  } catch (e) {
    if (e instanceof StudioError) return { error: e.message };
    throw e;
  }
  revalidatePath("/app/creativestudio/files");
  return { uploaded: "Added to My Files." };
}

/** Runs a tool on a file from My Files, or on a picture chosen in the same form (it is added to My Files first). Then shows the result. */
export async function runToolAction(_p: StudioState, form: FormData): Promise<StudioState> {
  const s = await requireStudio();
  const tool = text(form, "tool");
  if (!findTool(tool)) return { error: "Unknown tool." };
  let resultId: string;
  try {
    refuse(s);
    const deps = buildDeps();
    const base = { tenantId: s.tenant.id, workspaceId: s.workspace.workspaceId, userId: s.session.user.id };
    let assetId = text(form, "assetId");
    const picked = findTool(tool)!;
    // Headshots: the selfie goes straight to the tool and is not added to My Files.
    const selfie = picked.selfie ? await readFile(form, "selfie") : null;
    const f = picked.selfie ? null : await readFile(form, "file");
    if (f) assetId = (await uploadAsset(deps, { ...base, fileName: f.fileName, data: f.data })).id;
    if (!assetId && findTool(tool)!.needsPicture) throw new StudioError("invalid_input", "Choose a picture first.");
    const options = Object.fromEntries([...form.entries()].filter(([k, v]) => typeof v === "string" && !["tool", "assetId", "selfie"].includes(k) && !k.startsWith("$ACTION")).map(([k, v]) => [k, String(v)]));
    resultId = (await runTool(deps, { ...base, workspaceIds: s.workspaceIds, tool, assetId, options, picture: selfie?.data })).id;
  } catch (e) {
    if (e instanceof StudioError) return { error: e.message };
    throw e;
  }
  revalidatePath("/app/creativestudio/files");
  revalidatePath("/app/credits");
  redirect(`/app/creativestudio/tools/${tool}?result=${resultId}`);
}

export async function deleteAssetAction(form: FormData): Promise<void> {
  const s = await requireStudio();
  try {
    refuse(s);
    await deleteAsset(buildDeps(), { tenantId: s.tenant.id, workspaceIds: s.workspaceIds, userId: s.session.user.id, id: text(form, "id") });
  } catch (e) {
    if (!(e instanceof StudioError)) throw e;
  }
  revalidatePath("/app/creativestudio/files");
}
