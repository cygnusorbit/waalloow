import { Render } from "@puckeditor/core/rsc";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { pageConfig } from "@/core/pages/config";
import { getThemeChoice } from "@/core/themes/service";
import { themeVars } from "@/core/themes/themes";
import { getPublishedBySlug } from "@/core/pages/service";

async function Body({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { tenant } = await getRequestTenant();
  const page = await getPublishedBySlug(getDb(), tenant.id, slug);
  if (!page) notFound();
  const style = themeVars(await getThemeChoice(getDb(), tenant.id)) as React.CSSProperties;
  return <div style={style} className="min-h-screen bg-(--page-bg)"><Render config={pageConfig} data={page.data as never} /></div>;
}

export default function PublicPage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={null}>
      <Body params={params} />
    </Suspense>
  );
}
