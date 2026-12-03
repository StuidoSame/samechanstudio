"use client";

import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { useI18n } from "../../i18n/I18nProvider";
import { getDesktopMessages } from "../../i18n/desktopMessages";
import { DocumentLink } from "../documents/DocumentLink";
import { CONTACT_APPS, CONTACT_RECIPIENT, createContactDraft, normalizeContactApp, type ContactDraft, type ContactRequest } from "./contactMailto";
import "./contact-form.css";

type Field = keyof ContactDraft;
type ErrorKey = "applicationRequired" | "subjectRequired" | "emailRequired" | "emailInvalid" | "messageRequired";
type Errors = Partial<Record<Field, ErrorKey>>;
type CopyStatus = "address" | "draft" | "failed" | null;

export function ContactForm({ contactRequest }: { contactRequest?: ContactRequest | null }) {
  const { locale } = useI18n();
  const desktopCopy = getDesktopMessages(locale);
  const copy = desktopCopy.contact;
  const [draft, setDraft] = useState<ContactDraft>({ appId: "", subject: "", email: "", message: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [prepared, setPrepared] = useState(false);
  const [copyStatus, setCopyStatus] = useState<CopyStatus>(null);
  const [manualCopy, setManualCopy] = useState(false);
  const copyVersion = useRef(0);
  const form = useRef<HTMLFormElement>(null);
  const errorFocus = useRef<Field | null>(null);

  const requestKey = contactRequest ? `${contactRequest.sequence}:${contactRequest.appId}` : null;
  const [previousRequest, setPreviousRequest] = useState<string | null>(null);
  const [previousLocale, setPreviousLocale] = useState(locale);
  if (locale !== previousLocale) {
    setPreviousLocale(locale);
    setCopyStatus(null);
  }
  if (requestKey !== previousRequest) {
    setPreviousRequest(requestKey);
    if (contactRequest) {
      setDraft((current) => ({ ...current, appId: normalizeContactApp(contactRequest.appId) }));
      setErrors((current) => ({ ...current, appId: undefined }));
      setPrepared(false);
      setCopyStatus(null);
    }
  }
  useEffect(() => { copyVersion.current += 1; }, [requestKey, locale]);
  useLayoutEffect(() => {
    const field = errorFocus.current;
    if (!field) return;
    errorFocus.current = null;
    form.current?.querySelector<HTMLElement>(`#contact-${field}`)?.focus();
  }, [errors]);

  const update = (field: Field, value: string) => {
    setDraft((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setPrepared(false);
    setCopyStatus(null);
    copyVersion.current += 1;
  };
  const generated = createContactDraft(draft, copy);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const fields = event.currentTarget.elements;
    const emailInput = fields.namedItem("contact-email") as HTMLInputElement | null;
    const next: Errors = {};
    if (!draft.appId) next.appId = "applicationRequired";
    if (!draft.subject.trim()) next.subject = "subjectRequired";
    if (!draft.email.trim()) next.email = "emailRequired";
    else if (emailInput?.validity.typeMismatch) next.email = "emailInvalid";
    if (!draft.message.trim()) next.message = "messageRequired";
    const first = Object.keys(next)[0] as Field | undefined;
    errorFocus.current = first ?? null;
    setErrors(next);
    if (first) return;
    setCopyStatus(null);
    if (generated.long) {
      setManualCopy(true);
      return;
    }
    setPrepared(true);
    try {
      window.location.href = generated.mailto;
    } catch {
      setManualCopy(true);
    }
  };
  const copyText = async (text: string, status: "address" | "draft") => {
    const version = ++copyVersion.current;
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(text);
      if (version === copyVersion.current) setCopyStatus(status);
    } catch {
      if (version === copyVersion.current) {
        setCopyStatus("failed");
        setManualCopy(true);
      }
    }
  };
  const describedBy = (field: Field) => errors[field] ? `contact-${field}-error` : undefined;
  return (
    <div className="desktop-contact">
      <h2>{desktopCopy.windowNames.contact}</h2>
      <p>{copy.intro}</p>
      <a className="desktop-text-link" href={`mailto:${CONTACT_RECIPIENT}`}>{CONTACT_RECIPIENT}</a>
      {/* Unnamed controls keep drafts out of a native submission before hydration. */}
      <form ref={form} onSubmit={submit} noValidate>
        <label htmlFor="contact-appId">{copy.application}</label>
        <select id="contact-appId" required value={draft.appId} onChange={(event) => update("appId", event.target.value)} aria-invalid={!!errors.appId} aria-describedby={describedBy("appId")}>
          <option value="" disabled>{copy.chooseApplication}</option>
          {CONTACT_APPS.map((app) => <option key={app.id} value={app.id}>{app.name}</option>)}
          <option value="etc">{copy.etc}</option>
        </select>
        {errors.appId && <span className="desktop-contact__error" id="contact-appId-error">{copy[errors.appId]}</span>}
        <label htmlFor="contact-subject">{copy.subject}</label>
        <input id="contact-subject" required maxLength={160} placeholder={copy.subjectPlaceholder} value={draft.subject} onChange={(event) => update("subject", event.target.value)} aria-invalid={!!errors.subject} aria-describedby={describedBy("subject")} />
        {errors.subject && <span className="desktop-contact__error" id="contact-subject-error">{copy[errors.subject]}</span>}
        <label htmlFor="contact-email">{copy.email}</label>
        <input id="contact-email" required type="email" autoComplete="email" inputMode="email" maxLength={254} placeholder={copy.emailPlaceholder} value={draft.email} onChange={(event) => update("email", event.target.value)} aria-invalid={!!errors.email} aria-describedby={describedBy("email")} />
        {errors.email && <span className="desktop-contact__error" id="contact-email-error">{copy[errors.email]}</span>}
        <label htmlFor="contact-message">{copy.message}</label>
        <textarea id="contact-message" required maxLength={5000} placeholder={copy.messagePlaceholder} value={draft.message} onChange={(event) => update("message", event.target.value)} aria-invalid={!!errors.message} aria-describedby={describedBy("message")} />
        {errors.message && <span className="desktop-contact__error" id="contact-message-error">{copy[errors.message]}</span>}
        <button className="desktop-contact__send" type="submit">{copy.compose}</button>
        <p className="desktop-contact__notice" role="status">{prepared ? copy.prepared : copy.notice}</p>
        {generated.long && <p className="desktop-contact__notice">{copy.longDraft}</p>}
        <div className="desktop-contact__actions">
          <button type="button" onClick={() => void copyText(CONTACT_RECIPIENT, "address")}>{copy.copyAddress}</button>
          <button type="button" onClick={() => void copyText(generated.text, "draft")}>{copy.copyDraft}</button>
        </div>
        <p className="desktop-contact__notice" role="status">{copyStatus === "address" ? copy.copiedAddress : copyStatus === "draft" ? copy.copiedDraft : copyStatus === "failed" ? copy.copyFailed : ""}</p>
        {manualCopy && <label className="desktop-contact__manual">{copy.manualCopy}<textarea readOnly value={generated.text} onFocus={(event) => event.currentTarget.select()} /></label>}
      </form>
      <DocumentLink className="desktop-text-link" type="support" appId="studio">{copy.support}</DocumentLink>
    </div>
  );
}
