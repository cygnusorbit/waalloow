"use client";
import { Puck, type Data } from "@puckeditor/core";
import "@puckeditor/core/puck.css";
import { useState } from "react";
import { pageConfig } from "@/core/pages/config";
import { savePageAction } from "@/core/pages/actions";

export function PageEditor({ id, initial, published }: { id: string; initial: Data; published: boolean }) {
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
      <Puck config={pageConfig} data={initial} onPublish={(d) => save(d, true)} />
    </div>
  );
}
