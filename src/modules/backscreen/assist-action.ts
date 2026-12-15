"use server";
import { AiBudgetError, metered } from "../../core/ai/usage.ts";
import { isFlagOn } from "../../core/ops/ops.ts";
import { requireCustomer } from "../../core/auth/request-context.ts";
import { buildDeps } from "./deps.ts";
import { getCallApp } from "./guide.ts";
import { BackscreenError, getOwnedProject } from "./service.ts";

export type AssistState = { answer?: string; error?: string } | undefined;

export async function askAssistantAction(projectId: string, _prev: AssistState, form: FormData): Promise<AssistState> {
  const { session, tenant, origin, db } = await requireCustomer();
  const question = String(form.get("question") ?? "").trim();
  if (question.length < 3) return { error: "Type your question first." };
  let project;
  try {
    project = await getOwnedProject(db, tenant.id, session.user.id, projectId);
  } catch (e) {
    if (e instanceof BackscreenError) return { error: "Backdrop not found." };
    throw e;
  }
  const deps = buildDeps(origin);
  if (!deps.assistant || !(await isFlagOn(db, tenant.id, "setup_assistant", deps.secretsKey))) return { error: "The assistant is not switched on yet. The steps above cover the common setups." };
  try {
    const assistant = deps.assistant;
    const answer = await metered(db, { tenantId: tenant.id, module: "backscreen", action: "assistant", provider: assistant.key, key: deps.secretsKey }, () =>
      assistant.answer({ question, app: getCallApp(String(form.get("app") ?? "")).name, brandName: project.brandName }),
    );
    return { answer };
  } catch (e) {
    if (e instanceof AiBudgetError) return { error: "The assistant is paused for now. The steps above cover the common setups." };
    return { error: "The assistant could not answer right now. Please try again." };
  }
}
