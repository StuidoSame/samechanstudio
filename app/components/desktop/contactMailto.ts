import { DOCUMENT_APPS, getDocumentApp } from "../../lib/documentRegistry.ts";
import { STUDIO_INFORMATION } from "../../lib/studioInformation.ts";

export type ContactDraft = { appId: string; subject: string; email: string; message: string };
export type ContactRequest = { appId: string; sequence: number };
export const CONTACT_RECIPIENT = STUDIO_INFORMATION.email;
export const CONTACT_APPS = DOCUMENT_APPS.filter((app) => app.kind !== "studio");

type ContactLabels = { application: string; replyEmail: string; message: string; subject: string; etc?: string };

/** Unknown ids normalize to empty and use the generic label in draft content. */
export function normalizeContactApp(appId?: string): string {
  if (!appId) return "";
  if (appId === "studio" || appId === "other" || appId === "etc") return "etc";
  const app = getDocumentApp(appId);
  return app && app.kind !== "studio" ? app.id : "";
}

function toWellFormed(value: string): string {
  let result = "";
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = value.charCodeAt(index + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        result += value[index] + value[index + 1];
        index += 1;
      } else {
        result += "\ufffd";
      }
    } else if (code >= 0xdc00 && code <= 0xdfff) {
      result += "\ufffd";
    } else {
      result += value[index];
    }
  }
  return result;
}

function safeSubjectText(value: string): string {
  return toWellFormed(value).replace(/[\p{Cc}\u2028\u2029]/gu, "").trim();
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function hasMeaningfulAppName(subject: string, appName: string): boolean {
  const escapedName = escapeRegExp(appName);
  return new RegExp(`(^|[^\\p{L}\\p{N}_])${escapedName}(?=$|[^\\p{L}\\p{N}_])`, "iu").test(subject);
}

function canonicalSubject(value: string, appName: string): string {
  const cleanSubject = safeSubjectText(value);
  const escapedName = escapeRegExp(appName);
  const bracketedPrefix = new RegExp(`^\\[\\s*${escapedName}\\s*\\]`, "iu");
  const plainPrefix = new RegExp(`^${escapedName}(?=$|[\\s:;,.!?—–-])`, "iu");
  let remainder = cleanSubject;
  let hadLeadingName = false;

  while (remainder) {
    const bracketed = remainder.match(bracketedPrefix);
    if (bracketed) {
      hadLeadingName = true;
      remainder = remainder.slice(bracketed[0].length).trimStart();
      continue;
    }
    const plain = remainder.match(plainPrefix);
    if (plain) {
      hadLeadingName = true;
      remainder = remainder.slice(plain[0].length).trimStart();
      continue;
    }
    break;
  }

  if (!hadLeadingName && hasMeaningfulAppName(cleanSubject, appName)) return cleanSubject;
  return `[${appName}]${remainder ? ` ${remainder}` : ""}`;
}

function resolveAppName(appId: string, etcLabel?: string): string {
  const normalized = normalizeContactApp(appId);
  return CONTACT_APPS.find((app) => app.id === normalized)?.name ?? (safeSubjectText(etcLabel ?? "") || "Etc.");
}

export function createContactDraft(draft: ContactDraft, labels: ContactLabels) {
  const appName = resolveAppName(draft.appId, labels.etc);
  const subject = canonicalSubject(draft.subject, appName);
  const email = toWellFormed(draft.email);
  const message = toWellFormed(draft.message);
  const body = `${labels.application}: ${appName}\n${labels.replyEmail}: ${email}\n\n${labels.message}:\n${message}`;
  const text = `${CONTACT_RECIPIENT}\n${labels.subject}: ${subject}\n\n${body}`;
  const mailto = `mailto:${CONTACT_RECIPIENT}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  return { recipient: CONTACT_RECIPIENT, subject, body, text, mailto, long: mailto.length > 1800 };
}

export function createContactMailto(draft: ContactDraft, labels: ContactLabels): string {
  return createContactDraft(draft, labels).mailto;
}
