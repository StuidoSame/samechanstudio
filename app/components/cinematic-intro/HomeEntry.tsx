"use client";

import { useCallback, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import CinematicIntro from "./CinematicIntro";
import { CINEMATIC_INTRO_SESSION_KEY } from "./introPolicy";
import "./home-entry.css";

export function HomeEntry({ children }: { children: ReactNode }) {
  const [active, setActive] = useState(false);
  const [departing, setDeparting] = useState(false);
  const layer = useRef<HTMLDivElement>(null);
  const desktop = useRef<HTMLDivElement>(null);
  const fade = useRef<Animation | null>(null);
  const departureTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const departureStarted = useRef(false);
  const introCompleted = useRef(false);
  const fadeCompleted = useRef(false);
  const decision = useRef<boolean | null>(null);
  const pathname = usePathname();

  useLayoutEffect(() => {
    if (!active || !desktop.current || "inert" in HTMLElement.prototype) return;
    const focusable = desktop.current.querySelectorAll<HTMLElement>("a[href], button, input, textarea, select, [tabindex], [contenteditable]");
    const previous = Array.from(focusable, element => [element, element.getAttribute("tabindex")] as const);
    for (const [element] of previous) element.setAttribute("tabindex", "-1");
    return () => {
      for (const [element, tabIndex] of previous) {
        if (tabIndex === null) element.removeAttribute("tabindex");
        else element.setAttribute("tabindex", tabIndex);
      }
    };
  }, [active]);

  const release = useCallback(() => {
    decision.current = false;
    departureStarted.current = false;
    introCompleted.current = false;
    fadeCompleted.current = false;
    if (departureTimer.current !== null) clearTimeout(departureTimer.current);
    departureTimer.current = null;
    fade.current?.cancel();
    fade.current = null;
    delete document.documentElement.dataset.cinematicIntro;
    delete document.documentElement.dataset.cinematicMotion;
    delete document.documentElement.dataset.cinematicPaused;
    setActive(false);
    setDeparting(false);
  }, []);

  const scheduleFallback = useCallback(() => {
    if (!introCompleted.current || fadeCompleted.current || document.hidden || departureTimer.current !== null) return;
    departureTimer.current = setTimeout(() => {
      departureTimer.current = null;
      if (!document.hidden) release();
    }, 300);
  }, [release]);

  useLayoutEffect(() => {
    const root = document.documentElement;
    if (decision.current === null) decision.current = root.dataset.cinematicIntro === "true";
    if (pathname !== "/") decision.current = false;
    const play = pathname === "/" && decision.current;
    // This layout effect must mirror the server's pre-paint decision before paint.
    setActive(play);
    if (!play) {
      delete root.dataset.cinematicMotion;
      return;
    }
    if (process.env.NODE_ENV === "development" && new URLSearchParams(window.location.search).get("intro") === "full") {
      root.dataset.cinematicMotion = "full";
    }
    root.dataset.cinematicIntro = "true";
    try { window.sessionStorage.setItem(CINEMATIC_INTRO_SESSION_KEY, "started"); } catch {}
    const onPageHide = () => release();
    const onPageShow = (event: PageTransitionEvent) => { if (event.persisted) release(); };
    const onVisibilityChange = () => {
      if (document.hidden) {
        root.dataset.cinematicPaused = "true";
        if (fade.current?.playState === "running") fade.current.pause();
        if (departureTimer.current !== null) clearTimeout(departureTimer.current);
        departureTimer.current = null;
      } else {
        delete root.dataset.cinematicPaused;
        if (fade.current?.playState === "paused") fade.current.play();
        scheduleFallback();
      }
    };
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("pageshow", onPageShow);
    document.addEventListener("visibilitychange", onVisibilityChange);
    if (document.hidden) onVisibilityChange();
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("pageshow", onPageShow);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      if (departureTimer.current !== null) clearTimeout(departureTimer.current);
      departureTimer.current = null;
      fade.current?.cancel();
      fade.current = null;
      delete root.dataset.cinematicIntro;
      delete root.dataset.cinematicMotion;
      delete root.dataset.cinematicPaused;
      delete root.dataset.cinematicMeasurement;
    };
  }, [pathname, release, scheduleFallback]);

  const desktopReady = useCallback(() => {
    if (departureStarted.current) return;
    departureStarted.current = true;
    document.documentElement.dataset.cinematicIntro = "desktop";
    setDeparting(true);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      && document.documentElement.dataset.cinematicMotion !== "full";
    try {
      if (!layer.current) throw new Error("Intro layer unavailable");
      const animation = layer.current.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: reduced ? 180 : 800,
        easing: "ease",
        fill: "forwards",
      });
      fade.current = animation;
      animation.onfinish = () => {
        if (fade.current !== animation) return;
        fadeCompleted.current = true;
        if (introCompleted.current) release();
      };
      if (document.hidden) animation.pause();
    } catch {
      // Unsupported animation falls back to the CSS final state.
      fadeCompleted.current = true;
    }
  }, [release]);

  const complete = useCallback(() => {
    try { window.sessionStorage.setItem(CINEMATIC_INTRO_SESSION_KEY, "complete"); } catch {}
    introCompleted.current = true;
    if (fadeCompleted.current) release();
    else scheduleFallback();
  }, [release, scheduleFallback]);

  return (
    <>
      {active && <div ref={layer} className="cinematic-layer" data-departing={departing} aria-hidden={departing || undefined} inert={departing}><CinematicIntro onSkip={release} onDesktopReady={desktopReady} onComplete={complete} /></div>}
      <div ref={desktop} className="cinematic-desktop" inert={active} aria-hidden={active || undefined}>
        {children}
      </div>
    </>
  );
}
