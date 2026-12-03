"use client";

import { Component, useCallback, useEffect, useState, type ComponentType, type ReactNode } from "react";
import Script from "next/script";
import { useI18n } from "../../i18n/I18nProvider";
import { getDesktopMessages } from "../../i18n/desktopMessages";
import type { DocumentWindowType } from "../../lib/documentRegistry";
import { DocumentFallback } from "../documents/DocumentFallback";
import { createDesktopEntryCoverScript } from "../documents/desktopEntryCover";
import type { DesktopExperienceProps } from "./DesktopExperience";
import { AboutStudio } from "./DesktopWindowContent";
import { DESKTOP_ROUTE_EVENT, parseDesktopLocation, type DesktopEntryTarget } from "./desktopRouting";
import "../documents/document-entry.css";

type Modules = { Desktop: ComponentType<DesktopExperienceProps>; Entry: ComponentType<{ children: ReactNode }> };
class DesktopBoundary extends Component<{ children: ReactNode; onFailure: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onFailure(); }
  render() { return this.state.failed ? null : this.props.children; }
}

function AboutFallback({ hidden }: { hidden: boolean }) {
  const { locale } = useI18n();
  const title = getDesktopMessages(locale).windowNames.about;
  return <section className="document-fallback" lang={locale} data-about-fallback="" hidden={hidden} inert={hidden} aria-hidden={hidden || undefined}>
    <main>
      <h1 className="desktop-sr-only">{title}</h1>
      <AboutStudio />
    </main>
  </section>;
}

function entryTarget(type: DocumentWindowType | "about", appId: string): DesktopEntryTarget {
  return type === "about" ? { type } : { type, appId, view: "home" };
}

/** Direct routes enhance their complete HTML with the same live home desktop. */
export function DesktopRoutePage({ type, initialAppId = "studio" }: { type: DocumentWindowType | "about"; initialAppId?: string }) {
  const [modules, setModules] = useState<Modules | null>(null);
  const [enhanced, setEnhanced] = useState(false);
  const [failed, setFailed] = useState(false);
  const [initialTarget, setInitialTarget] = useState<DesktopEntryTarget>();
  const [fallback, setFallback] = useState(() => entryTarget(type, initialAppId));
  const releaseCover = useCallback(() => window.dispatchEvent(new Event("same-studio:desktop-ready")), []);
  const fail = useCallback(() => { setEnhanced(false); setFailed(true); releaseCover(); }, [releaseCover]);
  const ready = useCallback(() => { setEnhanced(true); releaseCover(); }, [releaseCover]);
  const usable = enhanced && !failed;
  useEffect(() => {
    let active = true;
    const route = parseDesktopLocation(window.location.href);
    Promise.all([import("./DesktopExperience"), import("../cinematic-intro/HomeEntry")]).then(([desktop, entry]) => {
      if (active) {
        setInitialTarget(route && route.kind !== "home" ? route : entryTarget(type, initialAppId));
        setModules({ Desktop: desktop.DesktopExperience, Entry: entry.HomeEntry });
      }
    }).catch(() => { if (active) fail(); });
    return () => { active = false; };
  }, [type, initialAppId, fail]);
  useEffect(() => {
    const sync = () => {
      const route = parseDesktopLocation(window.location.href);
      if (route && route.kind !== "home") setFallback(route);
    };
    window.addEventListener(DESKTOP_ROUTE_EVENT, sync);
    window.addEventListener("error", fail);
    window.addEventListener("unhandledrejection", fail);
    return () => {
      window.removeEventListener(DESKTOP_ROUTE_EVENT, sync);
      window.removeEventListener("error", fail);
      window.removeEventListener("unhandledrejection", fail);
    };
  }, [fail]);
  return <div className="document-desktop-entry" data-studio-route={`/${fallback.type}`} data-desktop-enhancement={failed ? "failed" : enhanced ? "ready" : "loading"}>
    <Script id="initialize-desktop-entry" strategy="beforeInteractive" dangerouslySetInnerHTML={{ __html: createDesktopEntryCoverScript() }} />
    {fallback.type === "about" ? <AboutFallback hidden={usable} /> : <DocumentFallback type={fallback.type} appId={fallback.appId} hidden={usable} />}
    <div className="document-desktop-host" data-desktop-host="" data-ready={usable} inert={!usable} aria-hidden={!usable || undefined}>
      {modules && !failed && <DesktopBoundary onFailure={fail}><modules.Entry><modules.Desktop initialTarget={initialTarget} onReady={ready} /></modules.Entry></DesktopBoundary>}
    </div>
    <div className="document-desktop-cover" aria-hidden="true" />
  </div>;
}
