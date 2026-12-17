import { useActionState, useState, useTransition } from "react";
import { createFreeBackdropAction, scanSitePublicAction, type StartState } from "@/modules/backscreen/start-action";
import type { ScanResult } from "@/modules/backscreen/scan";

/**
 * The popup's answers and its two server calls (the website scan and the last step). The homepage box, the /start page and the page-builder
 * block all open the same popup, so they keep the same rules; only the popup decides how the steps look.
 */
export function useStartWizard(initialSite: string, lockedEmail: string, prefillEmail: string) {
  const [state, formAction, pending] = useActionState<StartState, FormData>(createFreeBackdropAction, undefined);
  const [site, setSite] = useState(initialSite);
  const [brandName, setBrandName] = useState("");
  const [logo, setLogo] = useState<File | null>(null);
  const [logoUrl, setLogoUrl] = useState("");
  const [noLogo, setNoLogo] = useState(false);
  const [backdropId, setBackdropId] = useState("");
  const [email, setEmail] = useState(lockedEmail || prefillEmail);
  const [name, setName] = useState("");
  const [agree, setAgree] = useState(true);
  const [optin, setOptin] = useState(false);
  const [scan, setScan] = useState<ScanResult>();
  const [scanning, startScan] = useTransition();

  const runScan = () =>
    startScan(async () => {
      const fd = new FormData();
      fd.set("siteUrl", site);
      const r = await scanSitePublicAction(undefined, fd);
      setScan(r);
      setLogoUrl(r.logos?.[0]?.url ?? "");
      if (r.logos?.length) setLogo(null);
      if (r.brandName && !brandName) setBrandName(r.brandName);
    });

  const submit = (fd: FormData) => {
    if (logo && !noLogo) fd.set("logo", logo);
    formAction(fd);
  };

  return { state, pending, site, setSite, brandName, setBrandName, logo, setLogo, logoUrl, setLogoUrl, noLogo, setNoLogo, backdropId, setBackdropId, email, setEmail, name, setName, agree, setAgree, optin, setOptin, scan, setScan, scanning, runScan, submit, locked: lockedEmail !== "" };
}
