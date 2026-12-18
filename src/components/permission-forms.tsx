"use client";
import { useActionState } from "react";
import { resetRolePermissionsAction, saveRolePermissionsAction, type PermissionState } from "@/core/staff/permission-actions";
import type { Level } from "@/core/staff/permissions";
import { buttonStyles } from "./ui/button";
import { FormMessage } from "./ui/form-card";
import { ToggleSwitch } from "./toggle-switch";

export type PermissionRowView = { key: string; label: string; level: Level };

/** One role's grid: a "View" and a "Change" switch per admin page. Change includes View. */
export function RolePermissionForm({ role, rows }: { role: string; rows: PermissionRowView[] }) {
  const [state, save, saving] = useActionState<PermissionState, FormData>(saveRolePermissionsAction, undefined);
  const [resetState, reset, resetting] = useActionState<PermissionState, FormData>(resetRolePermissionsAction, undefined);
  const error = state?.error ?? resetState?.error;
  const saved = state?.saved || resetState?.saved;
  return (
    <div className="space-y-3">
      <form action={save} key={rows.map((r) => r.level).join("")} className="space-y-3">
        <input type="hidden" name="role" value={role} />
        <table className="w-full text-start text-sm">
          <thead><tr><th>Page</th><th className="w-32">View</th><th className="w-32">Change</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key} className="align-middle">
                <td className="py-1.5">{r.label}</td>
                <td><ToggleSwitch label="" aria-label={`${role} can view ${r.label}`} name={`view:${r.key}`} defaultChecked={r.level !== "none"} /></td>
                <td><ToggleSwitch label="" aria-label={`${role} can change ${r.label}`} name={`manage:${r.key}`} defaultChecked={r.level === "manage"} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={saving} className={buttonStyles("primary", "md")}>Save</button>
        </div>
      </form>
      <form action={reset}>
        <input type="hidden" name="role" value={role} />
        <button type="submit" disabled={resetting} className={buttonStyles("secondary", "sm")}>Reset to default</button>
      </form>
      {error ? <FormMessage kind="error">{error}</FormMessage> : saved ? <FormMessage kind="saved">Saved. The menu and the pages follow it now.</FormMessage> : null}
    </div>
  );
}
