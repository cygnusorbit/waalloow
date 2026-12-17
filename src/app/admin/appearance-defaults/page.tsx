import { redirect } from "next/navigation";

/** Appearance defaults now lives on the Themes page, as its second tab. */
export default function AppearanceDefaultsPage() {
  redirect("/admin/themes?tab=defaults");
}
