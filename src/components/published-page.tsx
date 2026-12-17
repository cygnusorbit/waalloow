import { Render } from "@puckeditor/core/rsc";
import { getDb } from "@/core/db/client";
import { pageConfig } from "@/core/pages/config";
import { loadSiteData } from "@/core/pages/site-data";
import { wantsSiteShell } from "@/core/pages/site-data-shape";
import { getThemeChoice } from "@/core/themes/service";
import { themeVars } from "@/core/themes/themes";
import { SiteShell } from "./site-shell";

/** One way to show a published builder page: with live site data for the blocks, and the site header and footer when the page asks for them. */
export async function PublishedPage({ data, tenant }: { data: unknown; tenant: { id: string; name: string } }) {
  const db = getDb();
  const site = await loadSiteData(db, tenant);
  const body = <Render config={pageConfig} data={data as never} metadata={{ site }} />;
  if (wantsSiteShell((data as { root?: unknown } | null)?.root)) return <SiteShell>{body}</SiteShell>;
  const style = themeVars(await getThemeChoice(db, tenant.id)) as React.CSSProperties;
  return <div style={style} className="min-h-screen bg-(--page-bg)">{body}</div>;
}
