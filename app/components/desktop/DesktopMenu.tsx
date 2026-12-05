"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type RefObject } from "react";
import { DOCUMENT_WINDOW_TYPES, getDocumentUrl, type DocumentWindowType } from "../../lib/documentRegistry";
import { useI18n } from "../../i18n/I18nProvider";
import { DESKTOP_APPEARANCE_MESSAGES, getDesktopMessages } from "../../i18n/desktopMessages";
import { SUPPORTED_LOCALES, type Locale } from "../../i18n/types";
import { FONT_SIZE_OPTIONS, type FontSize } from "../../accessibility/types";
import { useFontSize } from "../../accessibility/FontSizeProvider";
import { THEME_PREFERENCES, type ThemePreference } from "../../theme/types";
import { useTheme } from "../../theme/ThemeProvider";
import "./desktop-menu.css";

function AppearanceSetting({ setting, label, labels, values, selected, open, onToggle, onSelect }: {
  setting: "font" | "theme"; label: string; labels: readonly string[]; values: readonly string[]; selected: string; open: boolean; onToggle: () => void; onSelect: (value: string) => void;
}) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [present, setPresent] = useState(open);
  useEffect(() => {
    if (open || !present) return;
    const timer = window.setTimeout(() => setPresent(false), 200);
    return () => window.clearTimeout(timer);
  }, [open, present]);
  useEffect(() => { if (open) panel.current?.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus(); }, [open]);
  const navigate = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Tab") {
      onToggle();
      trigger.current?.focus();
      return;
    }
    const options = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]'));
    const current = options.indexOf(document.activeElement as HTMLButtonElement);
    const next = event.key === "ArrowDown" ? (current + 1) % options.length : event.key === "ArrowUp" ? (current - 1 + options.length) % options.length : event.key === "Home" ? 0 : event.key === "End" ? options.length - 1 : -1;
    if (next >= 0) { event.preventDefault(); options[next]?.focus(); }
  };
  return <div className={`desktop-menu__setting desktop-menu__setting--${setting}`}>
    <button ref={trigger} type="button" aria-label={label} title={label} aria-haspopup="menu" aria-expanded={open} aria-controls={id} onClick={() => { if (!open) setPresent(true); onToggle(); }} onKeyDown={event => { if (!open && (event.key === "ArrowDown" || event.key === "ArrowUp")) { event.preventDefault(); setPresent(true); onToggle(); } }}>
      {setting === "font" ? <span className="desktop-menu__aa" aria-hidden="true">Aa</span> : <AppearanceIcon value={selected}/>}<span className="desktop-menu__setting-label">{label}</span><svg className="desktop-menu__chevron" width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" focusable="false"><path d="m2.5 4.5 3.5 3.5 3.5-3.5" /></svg>
    </button>
    {(open || present) && <div ref={panel} id={id} className="desktop-menu__languages" data-open={open} role="menu" aria-label={label} aria-hidden={!open || undefined} inert={!open} onKeyDown={navigate} onAnimationEnd={event => { if (event.target === event.currentTarget && !open) setPresent(false); }}>
      {values.map((value, index) => <button type="button" role="menuitemradio" aria-checked={selected === value} tabIndex={-1} key={value} data-setting-value={value} onClick={() => { onSelect(value); trigger.current?.focus(); }}><span className={setting === "font" ? `desktop-menu__size-preview desktop-menu__size-preview--${value}` : "desktop-menu__theme-option"}>{setting === "theme" && <AppearanceIcon value={value}/>} {labels[index]}</span>{selected === value && <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true" focusable="false"><path d="m2 6 2.5 2.5L10 3" /></svg>}</button>)}
    </div>}
  </div>;
}

function AppearanceIcon({ value }: { value: string }) {
  return <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true" focusable="false">{value === "system" ? <><rect x="2" y="2.5" width="12" height="9" rx="1.5"/><path d="M6 14h4M8 11.5V14"/></> : value === "dark" ? <path d="M12.8 10A5.8 5.8 0 0 1 6 3.2 5.8 5.8 0 1 0 12.8 10Z"/> : <><circle cx="8" cy="8" r="3"/><path d="M8 1v1.4M8 13.6V15M1 8h1.4M13.6 8H15M3 3l1 1M12 12l1 1M13 3l-1 1M4 12l-1 1"/></>}</svg>;
}

export function DesktopMenu({ onOpenApps, onOpenDocument, documentLinksRef, menuRef }: {
  onOpenApps: (source?: HTMLElement) => void;
  onOpenDocument: (type: DocumentWindowType, source?: HTMLElement) => void;
  documentLinksRef: RefObject<Partial<Record<DocumentWindowType, HTMLAnchorElement | null>>>;
  menuRef: RefObject<HTMLElement | null>;
}) {
  const { locale, messages, setLocale } = useI18n();
  const copy = getDesktopMessages(locale);
  const settings = DESKTOP_APPEARANCE_MESSAGES[locale];
  const { fontSize, setFontSize } = useFontSize();
  const { preference, setPreference } = useTheme();
  const [settingsOpen, setSettingsOpen] = useState<"font" | "theme" | null>(null);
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
    if (!expanded && !languageOpen && !settingsOpen) return;
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !containerRef.current?.contains(event.target)) {
        setExpanded(false);
        setLanguageOpen(false);
        setSettingsOpen(null);
      }
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [expanded, languageOpen, settingsOpen]);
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

  const openLanguage = () => { setSettingsOpen(null); setLanguagePresent(true); setLanguageOpen(true); };

  const closeMenus = () => { setExpanded(false); setLanguageOpen(false); setSettingsOpen(null); };
  const escape = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== "Escape" || (!expanded && !languageOpen && !settingsOpen)) return;
    event.preventDefault();
    event.stopPropagation();
    if (settingsOpen) { const name = settingsOpen; setSettingsOpen(null); document.querySelector<HTMLButtonElement>(`.desktop-menu__setting--${name} > button`)?.focus(); }
    else if (languageOpen) { setLanguageOpen(false); languageRef.current?.focus(); }
    else { setExpanded(false); toggleRef.current?.focus(); }
  };
  const languageKeys = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Tab") {
      setLanguageOpen(false);
      languageRef.current?.focus();
      return;
    }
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
      <a className="studio-desktop__wordmark desktop-menu__brand" href="/"><img src="/assets/favicon/orbit-v1/favicon-96x96.png" width="24" height="24" alt="" />SAME STUDIO</a>
      <div ref={containerRef} className="desktop-menu__container" onBlur={event => {
        if (event.relatedTarget instanceof Node && !event.currentTarget.contains(event.relatedTarget)) closeMenus();
      }}>
        <button ref={toggleRef} className="desktop-menu__toggle" type="button" aria-label={expanded ? copy.menu.closeMenu : copy.menu.openMenu} aria-expanded={expanded} aria-controls={navigationId} onClick={() => {
          toggleRef.current?.focus();
          setExpanded(value => !value);
          setLanguageOpen(false);
          setSettingsOpen(null);
        }}>
          <span aria-hidden="true">☰</span>
        </button>
        <nav ref={navigationRef} id={navigationId} className="desktop-menu__items" data-expanded={expanded} aria-label={copy.menu.navigationLabel}>
          <button type="button" onClick={event => { onOpenApps(event.currentTarget); closeMenus(); }}>{copy.menu.apps}</button>
          {DOCUMENT_WINDOW_TYPES.map(type => (
            <a key={type} href={getDocumentUrl(type)} data-document-link={type} ref={node => { documentLinksRef.current[type] = node; }} onClick={event => {
              if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
              event.preventDefault();
              onOpenDocument(type, event.currentTarget);
              closeMenus();
            }}>{copy.menu[type]}</a>
          ))}
          {(["font", "theme"] as const).map(setting => <AppearanceSetting key={setting} setting={setting} label={setting === "font" ? settings.textSize : settings.appearance} labels={setting === "font" ? settings.sizes : settings.themes} values={setting === "font" ? FONT_SIZE_OPTIONS : THEME_PREFERENCES} selected={setting === "font" ? fontSize : preference} open={settingsOpen === setting} onToggle={() => { setLanguageOpen(false); setSettingsOpen(current => current === setting ? null : setting); }} onSelect={value => { if (setting === "font") setFontSize(value as FontSize); else setPreference(value as ThemePreference); setSettingsOpen(null); }} />)}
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
