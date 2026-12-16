"use client";
import { saveBlockedWordsAction } from "@/core/moderation/actions";
import { inputClass } from "./auth-form-styles";
import { SettingsForm } from "./platform-settings-forms";

export function BlockedWordsForm({ words, custom }: { words: string[]; custom: boolean }) {
  return (
    <SettingsForm action={saveBlockedWordsAction} formKey={JSON.stringify(words)}>
      <label className="block text-sm font-medium">
        Blocked words <span className="font-normal text-neutral-600">({custom ? "your list" : "starting list"})</span>
        <textarea name="words" defaultValue={words.join("\n")} rows={14} className={`${inputClass} mt-1 font-mono text-xs`} />
      </label>
      <p className="text-sm text-neutral-600">One word or phrase per line, up to 500 lines. Empty the box and save to go back to the starting list.</p>
    </SettingsForm>
  );
}
