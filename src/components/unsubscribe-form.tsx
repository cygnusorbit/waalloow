"use client";
import { useState } from "react";
import { unsubscribeAction } from "@/core/email/optin-actions";
import { buttonClass } from "./auth-form-styles";

export function UnsubscribeForm({ token }: { token: string }) {
  const [state, setState] = useState<"idle" | "busy" | "done" | "bad">(token ? "idle" : "bad");
  const confirm = async () => {
    setState("busy");
    const r = await unsubscribeAction(token);
    setState(r.done ? "done" : "bad");
    if (r.done && r.redirectTo) window.location.assign(r.redirectTo);
  };
  if (state === "done") return <p>You are unsubscribed. You will not get marketing email from us.</p>;
  if (state === "bad") return <p role="alert">This unsubscribe link is not valid.</p>;
  return (
    <>
      <h1 className="text-xl font-semibold">Unsubscribe from marketing email?</h1>
      <button type="button" onClick={confirm} disabled={state === "busy"} className={buttonClass}>Unsubscribe me</button>
    </>
  );
}
