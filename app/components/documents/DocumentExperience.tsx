"use client";

/* Official local app icons are reused at their source dimensions. */
/* eslint-disable @next/next/no-img-element */

import { useId, useState } from "react";
import type { ResolvedDocument } from "../../lib/documentContentData";
import { DOCUMENT_APPS } from "../../lib/documentRegistry";
import { getDocumentMessages } from "../../i18n/documentMessages";
import { getDocumentExperienceMessages } from "../../i18n/documentExperienceMessages";
import "./document-experience.css";

export type DocumentExperienceProps = {
  document: ResolvedDocument;
  query: string;
  onQueryChange: (query: string) => void;
  onSelectApp: (appId: string) => void;
  onRead: (sectionId?: string) => void;
  onOpenContact: (appId?: string) => void;
};

function Icon({ name }: { name: "search" | "arrow" | "grid" | "mail" | "file" | "database" | "shield" | "user" | "trash" | "card" | "settings" | "cloud" | "warning" }) {
  const paths = {
    search: <><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></>, arrow: <path d="m9 5 7 7-7 7"/>,
    grid: <><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>,
    mail: <><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/></>, file: <><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v5h4M9 12h6M9 16h6"/></>,
    database: <><ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v11c0 4 14 4 14 0V6M5 11c0 4 14 4 14 0"/></>,
    shield: <><path d="M12 3 20 6v5c0 5-3 8-8 10-5-2-8-5-8-10V6z"/><path d="m9 12 2 2 4-4"/></>, user: <><circle cx="12" cy="8" r="4"/><path d="M4 21c0-5 3-7 8-7s8 2 8 7z"/></>,
    trash: <><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 10v7M14 10v7"/></>,
    card: <><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M6 15h4"/></>,
    settings: <><circle cx="12" cy="12" r="3"/><path d="m10 3 4 0 .5 2.2 2 1.2 2.1-.7 2 3.5-1.6 1.5v2.5l1.6 1.5-2 3.5-2.1-.7-2 1.2L14 21h-4l-.5-2.2-2-1.2-2.1.7-2-3.5L5 13.2v-2.4L3.4 9.3l2-3.5 2.1.7 2-1.2Z"/></>,
    cloud: <><path d="M7 19H6a4 4 0 0 1-.3-8A6.5 6.5 0 0 1 18 9.5 4.8 4.8 0 0 1 18 19h-1M12 21v-8m-3 3 3-3 3 3"/></>,
    warning: <><path d="M12 3 2.8 19h18.4L12 3ZM12 9v5M12 17h.01"/></>,
  };
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

function Bubble() { const gradient = useId(); return <svg className="document-experience__bubble" viewBox="0 0 250 190" aria-hidden="true"><defs><linearGradient id={gradient} x2=".8" y2="1"><stop stopColor="#74dacf"/><stop offset="1" stopColor="#13a99a"/></linearGradient></defs><path d="M18 111c0-31 26-51 59-51 35 0 58 20 58 48s-24 49-57 49H64l-18 14v-20c-17-8-28-22-28-40Z" fill="#c9f3ee"/><path d="M72 70c0-42 36-64 83-64 49 0 81 27 81 67s-30 68-80 68h-18l-26 19v-28c-25-11-40-33-40-62Z" fill={`url(#${gradient})`}/><text x="154" y="111" textAnchor="middle" fontSize="94" fontWeight="700" fill="white">?</text><path d="m218 12 8-11m8 28 13-7m-7 25h9" stroke="#49b8aa" strokeWidth="6" strokeLinecap="round"/></svg>; }
function Shield() { const gradient = useId(); return <svg className="document-experience__shield" viewBox="0 0 300 230" aria-hidden="true"><defs><linearGradient id={gradient} x2="1" y2="1"><stop stopColor="#c3a2ff"/><stop offset=".55" stopColor="#6f4cae"/><stop offset="1" stopColor="#b68bff"/></linearGradient></defs><ellipse cx="150" cy="125" rx="134" ry="35" transform="rotate(-19 150 125)" fill="none" stroke="#b995ff" strokeWidth="2"/><path d="M150 20c22 15 50 22 76 28v65c0 47-27 78-76 101-49-23-76-54-76-101V48c26-6 54-13 76-28Z" fill={`url(#${gradient})`} stroke="#dec8ff" strokeWidth="2"/><path d="M150 34c18 12 41 19 62 24v53c0 39-22 65-62 86-40-21-62-47-62-86V58c21-5 44-12 62-24Z" fill="#3f286d" opacity=".65"/><path d="M135 98V86a15 15 0 0 1 30 0v12" fill="none" stroke="#e8d6ff" strokeWidth="6"/><rect x="123" y="96" width="54" height="49" rx="9" fill="#bb99f0"/><circle cx="150" cy="115" r="5" fill="#41296a"/><path d="m148 118-2 12h8l-2-12" fill="#41296a"/></svg>; }
function Book() {
  const paper = useId();
  return <svg className="document-experience__book" viewBox="0 0 360 195" aria-hidden="true">
    <defs><linearGradient id={paper} x1="0" x2="1" y1="0" y2="1"><stop stopColor="#fffdf6"/><stop offset="1" stopColor="#efd9c6"/></linearGradient></defs>
    <ellipse cx="180" cy="164" rx="157" ry="18" fill="#aa7f6d" opacity=".16"/>
    <path d="M17 151 39 66c51-16 95-7 141 19 46-26 90-35 141-19l22 85c-59-9-110-2-163 21-53-23-104-30-163-21Z" fill="#b8866e"/>
    <path d="M20 145 41 60c50-15 93-6 139 20 46-26 89-35 139-20l21 85c-57-9-108-3-160 20-52-23-103-29-160-20Z" fill="#e2bf9f" stroke="#cb9d7f" strokeWidth="2"/>
    <path d="M23 139 45 53c49-14 92-5 135 24 43-29 86-38 135-24l22 86c-58-10-109-3-157 18-48-21-99-28-157-18Z" fill={`url(#${paper})`} stroke="#d9b6a0" strokeWidth="2"/>
    <path d="M23 139c58-8 107-2 157 18 50-20 99-26 157-18M21 146c59-8 108-2 159 19 51-21 100-27 159-19M180 77v80" fill="none" stroke="#d0a989" strokeWidth="2"/>
    <path d="M69 76c30-3 60 3 82 14M66 91c29-2 58 4 82 15M63 105c27 0 54 5 77 14M211 90c23-11 52-17 81-14M211 105c23-11 52-17 82-15M211 120c24-10 50-15 78-14" fill="none" stroke="#dfc4af" strokeWidth="2.5" strokeLinecap="round"/>
    <path d="M174 163h12l-3 27-8-7-7 6Z" fill="#d88d77"/>
  </svg>;
}

function Scope({ document, onSelectApp }: Pick<DocumentExperienceProps, "document" | "onSelectApp">) {
  const copy = getDocumentExperienceMessages(document.requestedLocale);
  return <label className="document-experience__scope"><span>{copy.scope}</span><select value={document.app?.id ?? document.appId} onChange={event => onSelectApp(event.target.value)}>{DOCUMENT_APPS.map(app => <option key={app.id} value={app.id}>{app.name}</option>)}</select></label>;
}

function Support({ document, query, onQueryChange, onSelectApp, onRead, onOpenContact }: DocumentExperienceProps) {
  const [allApps, setAllApps] = useState(false);
  const copy = getDocumentExperienceMessages(document.requestedLocale);
  const common = getDocumentMessages(document.requestedLocale);
  if (document.type !== "support" || document.status !== "available") return null;
  const normalized = query.trim().toLocaleLowerCase(document.requestedLocale);
  const matches = document.content.faq.filter(item => [item.question, ...item.answer].some(text => text.toLocaleLowerCase(document.requestedLocale).includes(normalized)));
  const helpRows = normalized ? matches.slice(0, 8).map((item, index) => ({ title: item.question, question: item.question, icon: (["card", "settings", "cloud", "warning"] as const)[index % 4] })) : [2, 9, 1, 0].map((faqIndex, index) => ({ title: copy.categories[index], question: document.content.faq[faqIndex].question, icon: (["card", "settings", "cloud", "warning"] as const)[index] }));
  const apps = DOCUMENT_APPS.filter(app => app.kind !== "studio");
  const shown = normalized ? apps.filter(app => app.name.toLocaleLowerCase(document.requestedLocale).includes(normalized)) : allApps ? apps : ["mapary", "runtronome", "zestoc"].map(id => apps.find(app => app.id === id)).filter(app => app !== undefined);
  return <div className="document-experience document-experience--support">
    <header className="document-experience__support-hero"><div className="document-experience__hero-copy"><p className="document-experience__brand">SAME STUDIO</p><h1>{copy.help}</h1><p>{copy.subtitle}</p><label className="document-experience__search"><Icon name="search"/><span className="document-experience__sr-only">{common.search}</span><input type="search" value={query} placeholder={copy.search} onChange={event => onQueryChange(event.target.value)}/></label></div><Bubble/></header>
    <div className="document-experience__support-body"><section><h2>{copy.choose}</h2><div className="document-experience__apps">{shown.map(app => <button key={app.id} data-document-app={app.id} type="button" onClick={() => onSelectApp(app.id)}>{app.icon ? <img src={app.icon} alt="" width="54" height="54"/> : <span className="document-experience__app-fallback"><Icon name="grid"/></span>}<strong>{app.name}</strong><Icon name="arrow"/></button>)}{!normalized && <button type="button" onClick={() => setAllApps(!allApps)} aria-expanded={allApps}><span className="document-experience__app-fallback"><Icon name="grid"/></span><strong>{allApps ? copy.less : copy.all}</strong><Icon name="arrow"/></button>}</div></section>
      <div className="document-experience__support-columns"><section><h2>{copy.frequent}</h2><div className="document-experience__help-list">{helpRows.map(item => <button key={item.question} data-document-help type="button" onClick={() => { onQueryChange(item.question); onRead("support-faq"); }}><span className="document-experience__help-icon"><Icon name={item.icon}/></span><span>{item.title}</span><Icon name="arrow"/></button>)}{matches.length === 0 && shown.length === 0 && <p role="status" aria-live="polite">{copy.noResults}</p>}</div></section><aside className="document-experience__contact"><div className="document-experience__envelope"><Icon name="mail"/></div><h2>{copy.need}</h2><p>{copy.contactDescription}</p><button type="button" onClick={() => onOpenContact(document.app?.id)}><Icon name="mail"/>{copy.contact}</button><span>✉ &nbsp; contact@samestudio.kr</span></aside></div>
    </div>
  </div>;
}

function Privacy(props: DocumentExperienceProps) {
  const { document, onSelectApp, onRead } = props;
  const copy = getDocumentExperienceMessages(document.requestedLocale);
  const common = getDocumentMessages(document.requestedLocale);
  const sections = document.status === "available" && document.type === "privacy" ? document.content.sections : [];
  const ids = ["information", "storage", "rights", "storage"] as const;
  const icons = ["database", "shield", "user", "trash"] as const;
  return <div className="document-experience document-experience--privacy"><div className="document-experience__privacy-hero"><div><p className="document-experience__brand">SAME STUDIO</p><h1>{common.privacy}</h1><p className="document-experience__privacy-description">{copy.privacyDescription}</p><Scope document={document} onSelectApp={onSelectApp}/></div><Shield/></div>
    {document.status === "missing" ? <div className="document-experience__missing"><h2>{common.missingTitle}</h2><p>{common.missingDescription}</p></div> : <><div className="document-experience__privacy-grid">{ids.map((id, index) => { const section = sections.find(item => item.id === id); return section && <button key={`${id}-${index}`} type="button" onClick={() => onRead(id)}><span className="document-experience__privacy-icon"><Icon name={icons[index]}/></span><span><strong>{copy.privacyCards[index]}</strong><small lang={document.sourceLocale ?? undefined}>{section.intro}</small></span></button>; })}</div><button type="button" className="document-experience__privacy-full" onClick={() => onRead()}><span className="document-experience__privacy-icon"><Icon name="file"/></span><span className="document-experience__privacy-full-copy"><strong>{copy.fullPrivacy}</strong><small>{copy.privacyDescription}</small></span><Icon name="arrow"/></button></>}
  </div>;
}

function Terms({ document, onSelectApp, onRead }: DocumentExperienceProps) {
  const copy = getDocumentExperienceMessages(document.requestedLocale);
  const common = getDocumentMessages(document.requestedLocale);
  const content = document.status === "available" && document.type === "terms" ? document.content : undefined;
  return <div className="document-experience document-experience--terms"><div className="document-experience__terms-layout"><div className="document-experience__terms-cover"><p className="document-experience__brand">SAME STUDIO</p><h1>{common.termsOfService}</h1><span className="document-experience__cover-rule"/><p>{copy.termsSubtitle}</p><Book/></div><div className="document-experience__terms-content"><header><span className="document-experience__terms-file"><Icon name="file"/></span><div><h2>{common.contents}</h2><p>{copy.contentsDescription}</p></div></header><Scope document={document} onSelectApp={onSelectApp}/>{content ? <><nav aria-label={content.contents.navigationLabel} className="document-experience__terms-list">{["using-service", "payments", "content"].map((id, index) => { const section = content.sections.find(item => item.id === id); return section && <button key={section.id} type="button" onClick={() => onRead(section.id)}><span>{String(index + 1).padStart(2, "0")}</span><strong>{copy.termsTopics[index]}</strong><Icon name="arrow"/></button>; })}<details className="document-experience__terms-extra" lang={document.sourceLocale ?? undefined}><summary>{content.contents.label}</summary>{content.sections.filter(section => !["using-service", "payments", "content"].includes(section.id)).map(section => <button key={section.id} type="button" onClick={() => onRead(section.id)}><span>{section.number}</span><strong>{section.title}</strong><Icon name="arrow"/></button>)}</details><button type="button" className="document-experience__terms-full" onClick={() => onRead()}><span><Icon name="file"/></span><strong>{copy.fullTerms}</strong><Icon name="arrow"/></button></nav><p className="document-experience__terms-date" lang={document.sourceLocale ?? undefined}><span aria-hidden="true">ⓘ</span> &nbsp; {content.hero.updated}</p></> : <div className="document-experience__missing"><h2>{common.missingTitle}</h2><p>{common.missingDescription}</p></div>}</div></div></div>;
}

export function DocumentExperience(props: DocumentExperienceProps) {
  if (props.document.type === "support") return <Support {...props}/>;
  if (props.document.type === "privacy") return <Privacy {...props}/>;
  if (props.document.type === "terms") return <Terms {...props}/>;
  return null;
}
