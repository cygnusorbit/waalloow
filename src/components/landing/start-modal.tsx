"use client";
import { useEffect, useTransition, useId, useMemo, useRef, useState, type CSSProperties, type DragEvent, type FormEvent, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { Icon } from "@/components/ui/icons";
import { formatProblem, normaliseEmail } from "@/core/email/email-shape";
import { LOGO_ACCEPT, logoFileProblem, nameFromFileName } from "@/components/logo-file";
import { ToggleSwitch } from "@/components/toggle-switch";
import { useStartWizard } from "@/components/use-start-wizard";
import { getStartInfoAction, startOptinAction, type StartInfo, type StartOptinState } from "@/modules/backscreen/start-action";
import { sourceSans } from "./fonts";
import "./start-modal.css";

type Step = 1 | 2 | 3;

const TITLES: Record<Step, string> = { 1: "Add your logo", 2: "Pick your Backdrop", 3: "Almost done" };
const LEDES: Record<Step, string> = {
  1: "Upload your logo or try to retrieve it from your website. This will be displayed as a 3D wall sign in your office backdrop.",
  2: "Choose the room your logo goes on.",
  3: "We email you a link to download your Backdrop. Opening it also confirms your email. No password needed.",
};

/**
 * The email box as a form that still works without JavaScript (it goes to /start?email=). With JavaScript, sending it checks the address
 * first (format, mail server, typo hint) and saves it on the default mailing list as pending, then opens the popup. The upload link, when it
 * points to /start, opens the popup without an email. The popup is a sibling of the form, never inside it.
 */
export function StartLauncher({ className, style, mailingListId, noteClassName, noteStyle, children }: { className: string; style?: CSSProperties; mailingListId?: string; noteClassName: string; noteStyle?: CSSProperties; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [info, setInfo] = useState<StartInfo | null>(null);
  const [state, setState] = useState<StartOptinState>();
  const [checking, startCheck] = useTransition();
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    let live = true;
    getStartInfoAction().then((i) => { if (live) setInfo(i); }, () => undefined);
    return () => { live = false; };
  }, []);

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const submitter = (e.nativeEvent as SubmitEvent).submitter;
    const fd = new FormData(e.currentTarget, submitter instanceof HTMLElement ? submitter : null);
    // 1 the box is not empty, 2 the address looks right (both instant, in the browser), 3 the server check, 4 the popup
    const typed = normaliseEmail(String(fd.get("email") ?? ""));
    const local = typed ? formatProblem(typed) : "Type your email address.";
    if (local) {
      setState({ error: local });
      markBox(true);
      return;
    }
    if (mailingListId) fd.set("mailingListId", mailingListId);
    startCheck(async () => {
      const r = await startOptinAction(undefined, fd);
      setState(r);
      markBox(!!r?.error);
      if (r?.ok) {
        setEmail(r.email ?? "");
        setOpen(true);
      }
    });
  };
  const onClick = (e: MouseEvent<HTMLFormElement>) => {
    const link = (e.target as Element).closest("a.wl-upl");
    if (!(link instanceof HTMLAnchorElement) || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    if (new URL(link.href, window.location.href).pathname !== "/start") return;
    e.preventDefault();
    setEmail("");
    setOpen(true);
  };
  /** Flags the email box for assistive technology and, when it is wrong, puts the cursor back in it. */
  const markBox = (bad: boolean) => {
    const input = form.current?.elements.namedItem("email");
    if (!(input instanceof HTMLInputElement)) return;
    if (bad) { input.setAttribute("aria-invalid", "true"); input.focus(); } else input.removeAttribute("aria-invalid");
  };
  const applySuggestion = (s: string) => {
    const input = form.current?.elements.namedItem("email");
    if (input instanceof HTMLInputElement) {
      const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
      set?.call(input, s); // keeps the typing-animation field and React in step with the new value
      input.dispatchEvent(new Event("input", { bubbles: true }));
    }
  };

  return (
    <>
      <form ref={form} className={className} style={style} action="/start" method="get" noValidate onSubmit={onSubmit} onClick={onClick} onInput={() => { if (state?.error) { setState(undefined); markBox(false); } }}>
        {children}
        <div className={noteClassName} style={noteStyle} aria-live="polite">
          {state?.error ? (
            <span role="alert" className="wl-bad">
              {state.error}
              {state.suggestion ? (
                <>
                  {" "}
                  <button type="button" className="wl-note-btn" onClick={() => applySuggestion(state.suggestion ?? "")}>Use {state.suggestion}</button>
                  {" · "}
                  <button type="submit" name="keep" value="1" className="wl-note-btn" disabled={checking}>Keep what I typed</button>
                </>
              ) : null}
            </span>
          ) : info?.consentText ? (
            <span>{info.consentText}</span>
          ) : null}
        </div>
      </form>
      {open && info ? <StartModal initialSite="" lockedEmail={email} prefillEmail="" mailingListId={mailingListId} info={info} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

/** The popup for the no-JavaScript fallback and the builder block: opens at once, and sends the visitor home when it closes. */
export function StartPopupPage({ initialSite, prefillEmail, mailingListId, onClosed }: { initialSite: string; prefillEmail: string; mailingListId?: string; onClosed: () => void }) {
  const [info, setInfo] = useState<StartInfo | null>(null);
  useEffect(() => {
    let live = true;
    getStartInfoAction().then((i) => { if (live) setInfo(i); }, () => undefined);
    return () => { live = false; };
  }, []);
  return info ? <StartModal initialSite={initialSite} lockedEmail="" prefillEmail={prefillEmail} mailingListId={mailingListId} info={info} onClose={onClosed} /> : null;
}

/** The 3-step popup: 1 logo (website scan with previews, or upload, or none), 2 a Backdrop from the library, 3 email, name and the policy. */
function StartModal({ initialSite, lockedEmail, prefillEmail, mailingListId, info, onClose }: { initialSite: string; lockedEmail: string; prefillEmail: string; mailingListId?: string; info: StartInfo; onClose: () => void }) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const scanned = useRef(false);
  const w = useStartWizard(initialSite, lockedEmail, prefillEmail);
  const { runScan } = w;
  const [step, setStep] = useState<Step>(1);
  const [problem, setProblem] = useState("");
  const [over, setOver] = useState(false);
  const preview = useMemo(() => (w.logo ? URL.createObjectURL(w.logo) : ""), [w.logo]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  useEffect(() => {
    const d = dialog.current;
    if (d && !d.open) d.showModal();
  }, []);

  // A visitor who typed a website expects it to be read straight away.
  useEffect(() => {
    if (!initialSite || scanned.current) return;
    scanned.current = true;
    runScan();
  }, [initialSite, runScan]);

  const close = () => dialog.current?.close();
  const logos = w.scan?.logos ?? [];
  const logoReady = !!w.logo || !!w.logoUrl;

  const takeFile = (file: File | null | undefined) => {
    if (!file) return;
    const bad = logoFileProblem(file);
    if (bad) return setProblem(bad);
    setProblem("");
    w.setLogo(file);
    w.setLogoUrl("");
    w.setNoLogo(false);
    if (!w.brandName) w.setBrandName(nameFromFileName(file.name));
  };
  const onDrop = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setOver(false);
    takeFile(e.dataTransfer.files[0]);
  };
  const goStep2 = (withoutLogo: boolean) => {
    w.setNoLogo(withoutLogo);
    setProblem("");
    setStep(2);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLFormElement>) => {
    const target = e.target as HTMLInputElement;
    if (e.key !== "Enter" || target.tagName !== "INPUT" || target.type !== "text" || step === 3) return;
    e.preventDefault();
    if (step === 1 && w.site.trim() && !w.scanning) runScan();
  };
  const guard = (e: FormEvent<HTMLFormElement>) => { if (step !== 3) e.preventDefault(); };

  const sent = w.state?.sentTo;
  return (
    <dialog ref={dialog} aria-labelledby={`${id}t`} onClose={onClose} className={`wl-modal ${sourceSans.variable}`}>
      <button type="button" className="wl-modal-x" aria-label="Close" onClick={close}><Icon name="close" /></button>
      {sent ? (
        <div role="status">
          <h2 id={`${id}t`}>Check your email</h2>
          <p className="wl-modal-lede">We sent a link to {sent}. Open it to download your Backdrop and confirm your email. It works once and expires in {w.state?.hours ?? 24} hours.</p>
          <div className="wl-modal-row"><button type="button" className="wl-modal-btn wl-pink" onClick={close}>Close</button></div>
        </div>
      ) : (
        <form action={w.submit} onSubmit={guard} onKeyDown={onKeyDown}>
          <h2 id={`${id}t`}>{TITLES[step]}</h2>
          <p className="wl-modal-lede">{LEDES[step]}</p>
          <p className="wl-modal-sr" aria-live="polite">Step {step} of 3</p>
          <ol className="wl-modal-steps" aria-hidden="true">
            {([1, 2, 3] as const).map((n) => <li key={n} className={step >= n ? "wl-on" : undefined} />)}
          </ol>
          <input type="hidden" name="brandName" value={w.brandName} />
          <input type="hidden" name="logoUrl" value={w.logoUrl} />
          <input type="hidden" name="noLogo" value={w.noLogo ? "1" : "0"} />
          <input type="hidden" name="backdropId" value={w.backdropId} />
          <input type="hidden" name="emailLocked" value={w.locked ? "1" : "0"} />
          {mailingListId ? <input type="hidden" name="mailingListId" value={mailingListId} /> : null}

          {step === 1 ? (
            <>
              <div className="wl-modal-box">
                <label className="wl-modal-boxlabel" htmlFor={`${id}site`}>Retrieve your logo automatically</label>
                <div className="wl-modal-find">
                  <input id={`${id}site`} type="text" inputMode="url" autoComplete="url" placeholder="yourcompany.com" value={w.site} onChange={(e) => { w.setSite(e.target.value); w.setScan(undefined); w.setLogoUrl(""); }} />
                  <button type="button" className="wl-modal-btn wl-pink wl-small" onClick={runScan} disabled={w.scanning || !w.site.trim()}>
                    <Icon name="search" className="h-4 w-4" /> {w.scanning ? "Finding…" : "Find logo"}
                  </button>
                </div>
                {w.scan?.error ? <p role="alert" className="wl-modal-msg wl-bad">{w.scan.error}</p> : null}
                {w.scan && !w.scan.error && logos.length === 0 ? <p role="status" className="wl-modal-msg">We could not find a logo on that site. Upload yours below, or continue without one.</p> : null}
                {logos.length > 0 ? (
                  <fieldset className="wl-modal-picks">
                    <legend className="wl-modal-msg">Pick your logo</legend>
                    {logos.map((l, i) => (
                      <label key={l.url} className={`wl-modal-pick${w.logoUrl === l.url && !w.logo ? " wl-on" : ""}`}>
                        <input type="radio" name="logoPick" className="wl-modal-sr" checked={w.logoUrl === l.url && !w.logo} onChange={() => { w.setLogoUrl(l.url); w.setLogo(null); w.setNoLogo(false); }} />
                        {/* eslint-disable-next-line @next/next/no-img-element -- a small preview made on the server, shown as a data address */}
                        <img src={l.preview} alt={`Logo option ${i + 1}`} />
                      </label>
                    ))}
                  </fieldset>
                ) : null}
              </div>
              <p className="wl-modal-or"><span>OR UPLOAD DIRECTLY</span></p>
              <label className={`wl-modal-drop${over ? " wl-over" : ""}`} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={onDrop}>
                <input type="file" className="wl-modal-sr" accept={LOGO_ACCEPT} onChange={(e) => { takeFile(e.target.files?.[0]); e.target.value = ""; }} />
                {preview ? (
                  /* eslint-disable-next-line @next/next/no-img-element -- a local preview of the chosen file */
                  <img className="wl-modal-preview" src={preview} alt="Your logo" />
                ) : (
                  <span className="wl-modal-dot"><Icon name="upload" /></span>
                )}
                <strong>{w.logo ? w.logo.name : "Drag & drop or click to upload"}</strong>
                <small>PNG, JPG or WebP, up to 2 MB</small>
              </label>
              {problem ? <p role="alert" className="wl-modal-msg wl-bad">{problem}</p> : null}
              {w.logo ? <button type="button" className="wl-modal-link" onClick={() => w.setLogo(null)}>Remove logo</button> : null}
              <button type="button" className="wl-modal-link" onClick={() => goStep2(true)}>Continue without a logo — background only</button>
              <div className="wl-modal-row">
                <button type="button" className="wl-modal-btn" onClick={close}><span aria-hidden="true">←</span> Close</button>
                <button type="button" className="wl-modal-btn wl-pink" disabled={!logoReady} onClick={() => goStep2(false)}>Continue <span aria-hidden="true">→</span></button>
              </div>
            </>
          ) : null}

          {step === 2 ? (
            <>
              {info.backdrops.length === 0 ? (
                <p role="status" className="wl-modal-msg wl-bad">There are no Backdrops to choose from yet. Please come back soon.</p>
              ) : (
                <fieldset className="wl-modal-rooms">
                  <legend className="wl-modal-sr">Backdrop</legend>
                  {info.backdrops.map((b) => (
                    <label key={b.id} className={`wl-modal-room${w.backdropId === b.id ? " wl-on" : ""}`}>
                      <input type="radio" name="roomPick" className="wl-modal-sr" checked={w.backdropId === b.id} onChange={() => w.setBackdropId(b.id)} />
                      {/* eslint-disable-next-line @next/next/no-img-element -- the Backdrop's own small picture */}
                      <img src={`/api/backdrops/${b.id}/thumb`} alt={b.name} loading="lazy" />
                      <span>{b.name}</span>
                    </label>
                  ))}
                </fieldset>
              )}
              <div className="wl-modal-row">
                <button type="button" className="wl-modal-btn" onClick={() => setStep(1)}><span aria-hidden="true">←</span> Back</button>
                <button type="button" className="wl-modal-btn wl-pink" disabled={!w.backdropId} onClick={() => setStep(3)}>Continue <span aria-hidden="true">→</span></button>
              </div>
            </>
          ) : null}

          {step === 3 ? (
            <>
              <label className="wl-modal-field">Email
                <input name="email" type="email" required autoComplete="email" readOnly={w.locked} value={w.email} onChange={(e) => w.setEmail(e.target.value)} />
              </label>
              <label className="wl-modal-field">Your name
                <input name="name" type="text" required maxLength={100} autoComplete="name" value={w.name} onChange={(e) => w.setName(e.target.value)} />
              </label>
              <div className="wl-modal-consent">
                <ToggleSwitch name="agree" label="I agree to the Terms and Privacy policy" checked={w.agree} onChange={(e) => w.setAgree(e.target.checked)} />
                <p className="wl-modal-terms">
                  <a href={info.termsUrl} target="_blank" rel="noreferrer">Terms</a>
                  {" · "}
                  <a href={info.privacyUrl} target="_blank" rel="noreferrer">Privacy policy</a>
                </p>
                {w.locked ? null : <ToggleSwitch name="optin" label={info.consentText} checked={w.optin} onChange={(e) => w.setOptin(e.target.checked)} />}
              </div>
              {w.state?.error ? (
                <p role="alert" className="wl-modal-msg wl-bad">
                  {w.state.error}
                  {w.state.suggestion ? (
                    <>
                      {" "}
                      <button type="button" className="wl-modal-link" onClick={() => w.setEmail(w.state?.suggestion ?? w.email)}>Use {w.state.suggestion}</button>
                      <button type="submit" name="keep" value="1" className="wl-modal-link" disabled={w.pending}>Keep what I typed</button>
                    </>
                  ) : null}
                </p>
              ) : null}
              <div className="wl-modal-row">
                <button type="button" className="wl-modal-btn" onClick={() => setStep(2)}><span aria-hidden="true">←</span> Back</button>
                <button type="submit" className="wl-modal-btn wl-pink" disabled={w.pending || !w.agree}>{w.pending ? "Creating…" : "Create my Backdrop"}</button>
              </div>
            </>
          ) : null}
        </form>
      )}
    </dialog>
  );
}
