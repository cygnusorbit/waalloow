"use client";
import { saveBlockedEmailDomainsAction } from "@/core/email/blocked-domains-actions";
import { SettingsForm, TextAreaField } from "./platform-settings-forms";

export function BlockedDomainsForm({ domains, custom }: { domains: string[]; custom: boolean }) {
  return (
    <SettingsForm action={saveBlockedEmailDomainsAction} formKey={JSON.stringify(domains)}>
      <TextAreaField
        label={`Blocked email domains (${custom ? "your list" : "starting list"})`}
        name="domains"
        defaultValue={domains.join("\n")}
        rows={14}
        mono
        hint="One domain per line, like example.com. Subdomains are included. Empty the box and save to go back to the starting list."
      />
    </SettingsForm>
  );
}
