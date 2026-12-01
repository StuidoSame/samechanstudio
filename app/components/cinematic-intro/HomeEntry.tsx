"use client";

import { useCallback, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import CinematicIntro from "./CinematicIntro";
import { CINEMATIC_INTRO_SESSION_KEY } from "./introPolicy";
import "./home-entry.css";

export function HomeEntry({ children }: { children: ReactNode }) {
  const [active, setActive] = useState(false);
  const decision = useRef<boolean | null>(null);
  const pathname = usePathname();

  const release = useCallback(() => {
    decision.current = false;
    delete document.documentElement.dataset.cinematicIntro;
    setActive(false);
  }, []);

  useLayoutEffect(() => {
    const root = document.documentElement;
    if (decision.current === null) decision.current = root.dataset.cinematicIntro === "true";
    if (pathname !== "/") decision.current = false;
    const play = pathname === "/" && decision.current;
    // This layout effect must mirror the server's pre-paint decision before paint.
    setActive(play);
    if (!play) return;
    root.dataset.cinematicIntro = "true";
    try { window.sessionStorage.setItem(CINEMATIC_INTRO_SESSION_KEY, "started"); } catch {}
    const onPageHide = () => release();
    const onPageShow = (event: PageTransitionEvent) => { if (event.persisted) release(); };
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("pageshow", onPageShow);
      delete root.dataset.cinematicIntro;
    };
  }, [pathname, release]);

  const complete = useCallback(() => {
    decision.current = false;
    try { window.sessionStorage.setItem(CINEMATIC_INTRO_SESSION_KEY, "complete"); } catch {}
    // The arrival holds for Phase 1. A future main can subscribe to the completion event.
    document.documentElement.dataset.cinematicIntro = "arrived";
  }, []);

  return (
    <>
      {active && <CinematicIntro onSkip={release} onComplete={complete} />}
      <div className="cinematic-legacy" inert={active} aria-hidden={active || undefined}>
        {children}
      </div>
    </>
  );
}
