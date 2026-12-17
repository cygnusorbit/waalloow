"use server";
import { sendSignInLink } from "./signup-link.ts";

export type MagicState = { error?: string; sentTo?: string } | undefined;

/**
 * Sign up or sign in with just an email: we send a one-use link. A new address gets an account when the link is
 * clicked. If the marketing box was ticked, that consent is stored as pending and confirmed by the same click.
 * The answer is the same whether or not the address already has an account.
 */
export async function requestMagicLinkAction(_prev: MagicState, form: FormData): Promise<MagicState> {
  return sendSignInLink({
    email: String(form.get("email") ?? ""),
    name: String(form.get("name") ?? ""),
    next: String(form.get("next") ?? ""),
    optin: form.get("optin") === "on",
    listId: String(form.get("mailingListId") ?? ""),
  });
}
