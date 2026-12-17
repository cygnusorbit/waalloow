"use client";
import { saveBlockedWordsAction } from "@/core/moderation/actions";
import { SettingsForm, TextAreaField } from "./platform-settings-forms";

export function BlockedWordsForm({ words, custom }: { words: string[]; custom: boolean }) {
  return (
    <SettingsForm action={saveBlockedWordsAction} formKey={JSON.stringify(words)}>
      <TextAreaField
        label={`Blocked words (${custom ? "your list" : "starting list"})`}
        name="words"
        defaultValue={words.join("\n")}
        rows={14}
        mono
        hint="One word or phrase per line, up to 500 lines. Empty the box and save to go back to the starting list."
      />
    </SettingsForm>
  );
}
