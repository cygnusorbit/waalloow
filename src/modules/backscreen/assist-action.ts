"use server";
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
  if (!deps.assistant) return { error: "The assistant is not switched on yet. The steps above cover the common setups." };
  try {
    return { answer: await deps.assistant.answer({ question, app: getCallApp(String(form.get("app") ?? "")).name, brandName: project.brandName }) };
  } catch {
    return { error: "The assistant could not answer right now. Please try again." };
  }
}
