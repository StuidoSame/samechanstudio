"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type RefObject } from "react";
import type { DocumentWindowType } from "../../lib/documentRegistry";
import { useI18n } from "../../i18n/I18nProvider";
import { getDesktopMessages } from "../../i18n/desktopMessages";
import { SUPPORTED_LOCALES, type Locale } from "../../i18n/types";
import "./desktop-menu.css";

export function DesktopMenu({ onOpenApps, onOpenDocument, documentButtonsRef, menuRef }: {
  onOpenApps: () => void;
  onOpenDocument: (type: DocumentWindowType) => void;
  documentButtonsRef: RefObject<Partial<Record<DocumentWindowType, HTMLButtonElement | null>>>;
  menuRef: RefObject<HTMLElement | null>;
}) {
  const { locale, messages, setLocale } = useI18n();
  const copy = getDesktopMessages(locale);
  const [expanded, setExpanded] = useState(false);
  const [languageOpen, setLanguageOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const languageRef = useRef<HTMLButtonElement>(null);
  const optionsRef = useRef<Partial<Record<Locale, HTMLButtonElement | null>>>({});
  const navigationId = useId(), languageId = useId();

  useEffect(() => {
    if (!expanded && !languageOpen) return;
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !containerRef.current?.contains(event.target)) {
        setExpanded(false);
        setLanguageOpen(false);
      }
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [expanded, languageOpen]);
  useEffect(() => {
    if (languageOpen) optionsRef.current[locale]?.focus();
  }, [languageOpen, locale]);

  const closeMenus = () => { setExpanded(false); setLanguageOpen(false); };
  const escape = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== "Escape" || (!expanded && !languageOpen)) return;
    event.preventDefault();
    event.stopPropagation();
    if (languageOpen) { setLanguageOpen(false); languageRef.current?.focus(); }
    else { setExpanded(false); toggleRef.current?.focus(); }
  };
  const languageKeys = (event: KeyboardEvent<HTMLDivElement>) => {
    const current = SUPPORTED_LOCALES.findIndex(code => optionsRef.current[code] === document.activeElement);
    let next: number;
    if (event.key === "ArrowDown") next = (current + 1) % SUPPORTED_LOCALES.length;
    else if (event.key === "ArrowUp") next = (current - 1 + SUPPORTED_LOCALES.length) % SUPPORTED_LOCALES.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = SUPPORTED_LOCALES.length - 1;
    else return;
    event.preventDefault();
    optionsRef.current[SUPPORTED_LOCALES[next]]?.focus();
  };

  return (
    <header ref={menuRef} className="studio-desktop__menu desktop-menu" onKeyDown={escape}>
      {/* The brand deliberately starts a full document entry to replay the intro. */}
      {/* The existing favicon is a small decorative asset; the link intentionally reloads the intro. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages, @next/next/no-img-element */}
      <a className="studio-desktop__wordmark desktop-menu__brand" href="/"><img src="/assets/favicon/orbit-v1/favicon-512x512.png" width="24" height="24" alt="" />SAME STUDIO</a>
      <div ref={containerRef} className="desktop-menu__container" onBlur={event => {
        if (event.relatedTarget instanceof Node && !event.currentTarget.contains(event.relatedTarget)) closeMenus();
      }}>
        <button ref={toggleRef} className="desktop-menu__toggle" type="button" aria-label={expanded ? copy.menu.closeMenu : copy.menu.openMenu} aria-expanded={expanded} aria-controls={navigationId} onClick={() => { setExpanded(value => !value); setLanguageOpen(false); }}>
          <span aria-hidden="true">☰</span>
        </button>
        <nav id={navigationId} className="desktop-menu__items" data-expanded={expanded} aria-label={copy.menu.navigationLabel}>
          <button type="button" onClick={() => { closeMenus(); onOpenApps(); }}>{copy.menu.apps}</button>
          {(["support", "privacy", "terms"] as const).map(type => <button key={type} ref={node => { documentButtonsRef.current[type] = node; }} type="button" onClick={() => { closeMenus(); onOpenDocument(type); }}>{copy.menu[type]}</button>)}
          <div className="desktop-menu__language">
            <button ref={languageRef} type="button" aria-haspopup="menu" aria-expanded={languageOpen} aria-controls={languageId} onClick={() => setLanguageOpen(value => !value)} onKeyDown={event => {
              if (event.key === "ArrowDown" || event.key === "ArrowUp") { event.preventDefault(); setLanguageOpen(true); }
            }}>{copy.menu.language}<span aria-hidden="true" className="desktop-menu__chevron">⌄</span></button>
            {languageOpen && <div id={languageId} className="desktop-menu__languages" role="menu" aria-label={copy.menu.languageOptions} onKeyDown={languageKeys}>
              {SUPPORTED_LOCALES.map(code => (
                <button key={code} ref={node => { optionsRef.current[code] = node; }} type="button" role="menuitemradio" aria-checked={locale === code} tabIndex={-1} lang={code} onClick={() => {
                  setLocale(code);
                  setLanguageOpen(false);
                  languageRef.current?.focus();
                }}><span>{messages.header.languageNames[code]}</span><span aria-hidden="true">{locale === code ? "✓" : ""}</span></button>
              ))}
            </div>}
          </div>
        </nav>
      </div>
    </header>
  );
}
