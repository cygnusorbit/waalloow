"use client";
import { Puck, type Data } from "@puckeditor/core";
import "@puckeditor/core/puck.css";
import { useState } from "react";
import { configFor } from "@/core/pages/config";
import { savePageAction } from "@/core/pages/actions";
import type { SiteData } from "@/core/pages/site-data-shape";
import { PageAddressForm } from "./page-address-form";

export function PageEditor({ id, slug, initial, published, master, site }: { id: string; slug: string; initial: Data; published: boolean; master: boolean; site: SiteData }) {
  const [msg, setMsg] = useState("");
  const [isPublished, setPublished] = useState(published);
  const save = async (data: Data, publish: boolean) => {
    const r = await savePageAction(id, data, publish);
    if (r.ok) setPublished(publish);
    setMsg(r.ok ? (publish ? "Published" : "Saved as draft") : (r.error ?? "Could not save"));
  };
  return (
    <div>
      <p aria-live="polite" className="px-4 py-1 text-sm text-neutral-600">{msg || (isPublished ? "Live" : "Draft")}</p>
      <PageAddressForm id={id} slug={slug} />
      <Puck config={configFor(master)} data={initial} metadata={{ site }} onPublish={(d) => save(d, true)} />
    </div>
  );
}
