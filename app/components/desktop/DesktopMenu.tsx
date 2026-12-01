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
  const [languagePresent, setLanguagePresent] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const navigationRef = useRef<HTMLElement>(null);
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
    const desktop = navigationRef.current?.closest("[data-desktop-layout]");
    if (!desktop || typeof MutationObserver === "undefined") return;
    const observer = new MutationObserver(() => {
      const navigation = navigationRef.current;
      if (navigation?.contains(document.activeElement) && getComputedStyle(navigation).display === "none") {
        setLanguageOpen(false);
        toggleRef.current?.focus();
      }
    });
    observer.observe(desktop, { attributes: true, attributeFilter: ["data-desktop-layout"] });
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (languageOpen) optionsRef.current[locale]?.focus();
  }, [languageOpen, locale]);
  useEffect(() => {
    if (languageOpen || !languagePresent) return;
    const timer = window.setTimeout(() => setLanguagePresent(false), 200);
    return () => window.clearTimeout(timer);
  }, [languageOpen, languagePresent]);

  const openLanguage = () => { setLanguagePresent(true); setLanguageOpen(true); };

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
        <button ref={toggleRef} className="desktop-menu__toggle" type="button" aria-label={expanded ? copy.menu.closeMenu : copy.menu.openMenu} aria-expanded={expanded} aria-controls={navigationId} onClick={() => {
          if (navigationRef.current?.contains(document.activeElement)) toggleRef.current?.focus();
          setExpanded(value => !value);
          setLanguageOpen(false);
        }}>
          <span aria-hidden="true">☰</span>
        </button>
        <nav ref={navigationRef} id={navigationId} className="desktop-menu__items" data-expanded={expanded} aria-label={copy.menu.navigationLabel}>
          <button type="button" onClick={() => { closeMenus(); onOpenApps(); }}>{copy.menu.apps}</button>
          {(["support", "privacy", "terms"] as const).map(type => <button key={type} ref={node => { documentButtonsRef.current[type] = node; }} type="button" onClick={() => { closeMenus(); onOpenDocument(type); }}>{copy.menu[type]}</button>)}
          <div className="desktop-menu__language">
            <button ref={languageRef} type="button" aria-haspopup="menu" aria-expanded={languageOpen} aria-controls={languageId} onClick={() => { if (languageOpen) { setLanguageOpen(false); languageRef.current?.focus(); } else openLanguage(); }} onKeyDown={event => {
              if (event.key === "ArrowDown" || event.key === "ArrowUp") { event.preventDefault(); openLanguage(); }
            }}><svg className="desktop-menu__globe" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true" focusable="false"><circle cx="8" cy="8" r="6.2" /><path d="M1.8 8h12.4M8 1.8c1.8 1.7 2.6 3.8 2.6 6.2S9.8 12.5 8 14.2C6.2 12.5 5.4 10.4 5.4 8S6.2 3.5 8 1.8Z" /></svg>{copy.menu.language}<svg className="desktop-menu__chevron" width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" focusable="false"><path d="m2.5 4.5 3.5 3.5 3.5-3.5" /></svg></button>
            {languagePresent && <div id={languageId} className="desktop-menu__languages" data-open={languageOpen} role="menu" aria-label={copy.menu.languageOptions} aria-hidden={!languageOpen} inert={!languageOpen} onAnimationEnd={event => { if (event.target === event.currentTarget && event.animationName === "desktop-language-close" && !languageOpen) setLanguagePresent(false); }} onKeyDown={languageKeys}>
              {SUPPORTED_LOCALES.map(code => (
                <button key={code} ref={node => { optionsRef.current[code] = node; }} type="button" role="menuitemradio" aria-checked={locale === code} tabIndex={-1} lang={code} onClick={() => {
                  setLocale(code);
                  setLanguageOpen(false);
                  languageRef.current?.focus();
                }}><span>{messages.header.languageNames[code]}</span>{locale === code && <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true" focusable="false"><path d="m2 6 2.5 2.5L10 3" /></svg>}</button>
              ))}
            </div>}
          </div>
        </nav>
      </div>
    </header>
  );
}
