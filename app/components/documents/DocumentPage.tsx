"use client";

import { Component, useCallback, useEffect, useState, type ComponentType, type ReactNode } from "react";
import type { DesktopExperienceProps } from "../desktop/DesktopExperience";
import { DESKTOP_ROUTE_EVENT, parseDesktopLocation, type DesktopDocumentTarget } from "../desktop/desktopRouting";
import type { DocumentWindowType } from "../../lib/documentRegistry";
import { DocumentFallback } from "./DocumentFallback";
import { createDesktopEntryCoverScript } from "./desktopEntryCover";
import "./document-entry.css";

type Modules = { Desktop: ComponentType<DesktopExperienceProps>; Entry: ComponentType<{ children: ReactNode }> };
class DesktopBoundary extends Component<{ children: ReactNode; onFailure: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onFailure(); }
  render() { return this.state.failed ? null : this.props.children; }
}

/** Direct routes enhance their complete HTML with the same live home desktop. */
export function DocumentPage({ type, initialAppId = "studio" }: { type: DocumentWindowType; initialAppId?: string }) {
  const [modules, setModules] = useState<Modules | null>(null);
  const [enhanced, setEnhanced] = useState(false);
  const [failed, setFailed] = useState(false);
  const [initialTarget, setInitialTarget] = useState<DesktopDocumentTarget | undefined>(undefined);
  const [fallback, setFallback] = useState({ type, appId: initialAppId });
  const releaseCover = useCallback(() => window.dispatchEvent(new Event("same-studio:desktop-ready")), []);
  const fail = useCallback(() => { setEnhanced(false); setFailed(true); releaseCover(); }, [releaseCover]);
  const ready = useCallback(() => { setEnhanced(true); releaseCover(); }, [releaseCover]);
  const usable = enhanced && !failed;
  useEffect(() => {
    let active = true;
    const route = parseDesktopLocation(window.location.href);
    Promise.all([import("../desktop/DesktopExperience"), import("../cinematic-intro/HomeEntry")]).then(([desktop, entry]) => {
      if (active) {
        setInitialTarget(route?.kind === "document" ? route : { type, appId: initialAppId, view: "home" });
        setModules({ Desktop: desktop.DesktopExperience, Entry: entry.HomeEntry });
      }
    }).catch(() => { if (active) fail(); });
    return () => { active = false; };
  }, [type, initialAppId, fail]);
  useEffect(() => {
    const sync = () => {
      const route = parseDesktopLocation(window.location.href);
      if (route?.kind === "document") setFallback({ type: route.type, appId: route.appId });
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
  return <div className="document-desktop-entry" data-desktop-enhancement={failed ? "failed" : enhanced ? "ready" : "loading"}>
    <script dangerouslySetInnerHTML={{ __html: createDesktopEntryCoverScript() }} />
    <DocumentFallback type={fallback.type} appId={fallback.appId} hidden={usable} />
    <div className="document-desktop-host" data-desktop-host="" data-ready={usable} inert={!usable} aria-hidden={!usable || undefined}>
      {modules && !failed && <DesktopBoundary onFailure={fail}><modules.Entry><modules.Desktop initialDocument={initialTarget} onReady={ready} /></modules.Entry></DesktopBoundary>}
    </div>
    <div className="document-desktop-cover" aria-hidden="true" />
  </div>;
}
