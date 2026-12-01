"use client";

import { useEffect, useRef, useState } from "react";
import "./cinematic-intro.css";
import { getIntroGeometry, rebaseIntroCamera, isIntroDisplayCoveringViewport, INTRO_ARTWORK_SIZE, INTRO_DISPLAY_REGION, type IntroCamera } from "./introGeometry";
import { INTRO_TIMELINE, INTRO_WORDMARK, getIntroMotion, getIntroWordmarkOpacity, interpolateLogIntroCamera, introSmootherstep, type IntroMotionStage } from "./introMotion";

type CinematicIntroProps = { onSkip: () => void; onDesktopReady?: () => void; onComplete?: () => void };
type CameraCorrection = { start: number; end: number; delta: IntroCamera; velocity: IntroCamera };

export default function CinematicIntro({ onSkip, onDesktopReady, onComplete }: CinematicIntroProps) {
  const introRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<HTMLDivElement>(null);
  const displayRef = useRef<HTMLDivElement>(null);
  const wallpaperRef = useRef<HTMLDivElement>(null);
  const wordmarkRef = useRef<HTMLSpanElement>(null);
  const callbacks = useRef({ onSkip, onDesktopReady, onComplete });
  const [stage, setStage] = useState<IntroMotionStage | "idle">("idle");
  const [characters, setCharacters] = useState(0);
  useEffect(() => { callbacks.current = { onSkip, onDesktopReady, onComplete }; }, [onSkip, onDesktopReady, onComplete]);

  useEffect(() => {
    const scene = sceneRef.current, displayLayer = displayRef.current, wallpaper = wallpaperRef.current, wordmark = wordmarkRef.current;
    if (!scene || !displayLayer || !wallpaper || !wordmark) return;
    let active = true, decoded = false, completed = false;
    let elapsed = 0, renderedElapsed = 0, lastFrame: number | null = null;
    let frame = 0, deadline = 0, handoffElapsed = 0, readyAt: number | null = null;
    let currentStage: IntroMotionStage | "idle" = "idle", currentCharacters = 0;
    let viewport = { width: window.innerWidth, height: window.innerHeight };
    let layout = getIntroGeometry(viewport.width, viewport.height);
    let correction: CameraCorrection | null = null;
    let wordWidth = 0;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const development = process.env.NODE_ENV === "development";
    const forceFullMotion = development && new URLSearchParams(window.location.search).get("intro") === "full";
    let reducedMotion = media.matches && !forceFullMotion;
    const intervals: number[] = [];
    let frameCount = 0;
    if (development) delete document.documentElement.dataset.cinematicMeasurement;

    const cameraAt = (time: number): IntroCamera => {
      const base = interpolateLogIntroCamera({ translateX: 0, translateY: 0, scale: 1 }, {
        translateX: layout.targetTranslateX, translateY: layout.targetTranslateY, scale: layout.targetScale,
      }, getIntroMotion(time).cameraProgress);
      if (!correction || time >= correction.end) return base;
      const duration = correction.end - correction.start;
      const u = Math.max(0, Math.min(1, (time - correction.start) / duration));
      const position = 2 * u ** 3 - 3 * u ** 2 + 1, velocity = u ** 3 - 2 * u ** 2 + u;
      return {
        translateX: base.translateX + position * correction.delta.translateX + velocity * duration * correction.velocity.translateX,
        translateY: base.translateY + position * correction.delta.translateY + velocity * duration * correction.velocity.translateY,
        scale: base.scale * Math.exp(position * correction.delta.scale + velocity * duration * correction.velocity.scale),
      };
    };
    const measure = () => {
      if (!development) return;
      const sorted = [...intervals].sort((a, b) => a - b);
      const percentile = (p: number) => sorted.length ? sorted[Math.ceil((sorted.length - 1) * p)] : 0;
      document.documentElement.dataset.cinematicMeasurement = JSON.stringify({
        durationMs: elapsed, frameCount, medianIntervalMs: percentile(0.5), p95IntervalMs: percentile(0.95),
        maxIntervalMs: sorted[sorted.length - 1] ?? 0, over33ms: intervals.filter(value => value > 33.3).length,
        reducedMotion, viewport,
      });
    };
    const render = () => {
      const motion = getIntroMotion(elapsed, reducedMotion);
      const camera = reducedMotion ? { translateX: 0, translateY: 0, scale: 1 } : cameraAt(elapsed);
      scene.style.transform = "translate(" + camera.translateX + "px, " + camera.translateY + "px) scale(" + camera.scale + ")";
      scene.style.opacity = reducedMotion ? "0" : String(motion.sceneOpacity);
      wordmark.style.opacity = String(getIntroWordmarkOpacity(wordWidth * camera.scale, viewport.width, motion.wordmarkOpacity));
      const covers = isIntroDisplayCoveringViewport(layout, camera, viewport.width, viewport.height);
      if (!reducedMotion && elapsed >= INTRO_TIMELINE.handoffStart && covers) {
        handoffElapsed += Math.max(0, elapsed - Math.max(renderedElapsed, INTRO_TIMELINE.handoffStart));
      }
      const handoff = reducedMotion ? motion.handoffProgress : introSmootherstep(handoffElapsed / (INTRO_TIMELINE.desktopReady - INTRO_TIMELINE.handoffStart));
      wallpaper.style.opacity = String(handoff);
      renderedElapsed = elapsed;
      const ready = reducedMotion ? motion.desktopReady : handoffElapsed >= INTRO_TIMELINE.desktopReady - INTRO_TIMELINE.handoffStart;
      if (ready && readyAt === null) {
        readyAt = elapsed;
        callbacks.current.onDesktopReady?.();
      }
      const finish = readyAt !== null && elapsed - readyAt >= (reducedMotion ? 180 : 800);
      const nextStage: IntroMotionStage = finish ? "completed" : readyAt !== null ? "desktop-arrival"
        : handoffElapsed > 0 ? "wallpaper-handoff" : motion.stage === "completed" || motion.stage === "desktop-arrival" ? "zooming" : motion.stage;
      if (nextStage !== currentStage) { currentStage = nextStage; setStage(nextStage); }
      if (motion.characters !== currentCharacters) { currentCharacters = motion.characters; setCharacters(motion.characters); }
      if (finish && !completed) {
        completed = true;
        introRef.current?.setAttribute("data-duration-ms", elapsed.toFixed(1));
        measure();
        window.dispatchEvent(new CustomEvent("same-studio:intro-complete", { detail: { durationMs: elapsed, reducedMotion } }));
        callbacks.current.onComplete?.();
      }
    };
    const updateLayout = (preserveCamera: boolean) => {
      const previous = layout;
      const before = cameraAt(elapsed), after = cameraAt(elapsed + 1);
      viewport = { width: window.innerWidth, height: window.innerHeight };
      layout = getIntroGeometry(viewport.width, viewport.height);
      scene.style.width = layout.artworkWidth + "px";
      scene.style.height = layout.artworkHeight + "px";
      scene.style.left = layout.left + "px";
      scene.style.top = layout.top + "px";
      scene.style.transformOrigin = layout.originX + "px " + layout.originY + "px";
      scene.style.setProperty("--cinematic-art-scale", String(layout.fit));
      displayLayer.style.left = layout.wallpaper.left + "px";
      displayLayer.style.top = layout.wallpaper.top + "px";
      displayLayer.style.width = layout.wallpaper.width + "px";
      displayLayer.style.height = layout.wallpaper.height + "px";
      correction = null;
      if (preserveCamera && !reducedMotion && elapsed >= INTRO_TIMELINE.cameraStart && readyAt === null) {
        const rebased = rebaseIntroCamera(previous, layout, before);
        const base = cameraAt(elapsed), next = cameraAt(elapsed + 1);
        // Preserve the displayed pose and velocity, then decay onto the same timeline.
        correction = {
          start: elapsed, end: Math.max(INTRO_TIMELINE.cameraEnd, elapsed + 240),
          delta: { translateX: rebased.translateX - base.translateX, translateY: rebased.translateY - base.translateY, scale: Math.log(rebased.scale / base.scale) },
          velocity: { translateX: after.translateX - before.translateX - (next.translateX - base.translateX), translateY: after.translateY - before.translateY - (next.translateY - base.translateY), scale: Math.log(after.scale / before.scale) - Math.log(next.scale / base.scale) },
        };
      }
      // The reserve span keeps this measurement stable throughout real typing.
      wordWidth = wordmark.offsetWidth;
      if (decoded) render();
    };
    const stop = () => {
      active = false;
      window.cancelAnimationFrame(frame);
      window.clearTimeout(deadline);
      frame = 0;
      lastFrame = null;
    };
    const fail = () => { stop(); callbacks.current.onSkip(); };
    const tick = (now: number) => {
      frame = 0;
      if (!active || completed || document.hidden) { lastFrame = null; return; }
      if (lastFrame !== null) {
        const delta = Math.max(0, now - lastFrame);
        elapsed += delta;
        if (development && intervals.length < 600) intervals.push(delta);
      }
      frameCount += 1;
      lastFrame = now;
      try { render(); } catch { fail(); return; }
      if (!completed) frame = window.requestAnimationFrame(tick);
    };
    const onVisibility = () => {
      window.cancelAnimationFrame(frame);
      frame = 0;
      lastFrame = null;
      if (active && decoded && !completed && !document.hidden) frame = window.requestAnimationFrame(tick);
    };
    const onResize = () => { try { updateLayout(true); } catch { fail(); } };
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") fail(); };
    const onMotion = () => {
      if (media.matches && !forceFullMotion && !reducedMotion && !completed) {
        reducedMotion = true;
        if (readyAt !== null) readyAt = elapsed;
        else elapsed = Math.min(elapsed, INTRO_TIMELINE.reducedDesktopReady);
        renderedElapsed = elapsed;
        lastFrame = null;
        if (decoded) render();
      }
    };
    updateLayout(false);
    window.addEventListener("resize", onResize);
    window.addEventListener("keydown", onKey);
    window.addEventListener("pagehide", stop);
    document.addEventListener("visibilitychange", onVisibility);
    media.addEventListener("change", onMotion);
    deadline = window.setTimeout(fail, 6000);
    const image = new Image(), displayImage = new Image();
    image.src = "/assets/cinematic-intro/lavender-desktop.webp?v=1";
    displayImage.src = "/assets/cinematic-intro/lavender-display.webp";
    Promise.all([image.decode(), displayImage.decode()]).then(() => {
      window.clearTimeout(deadline);
      if (!active) return;
      decoded = true;
      updateLayout(false);
      if (!document.hidden) frame = window.requestAnimationFrame(tick);
    }).catch(() => { if (active) fail(); });
    return () => {
      stop();
      window.removeEventListener("resize", onResize);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pagehide", stop);
      document.removeEventListener("visibilitychange", onVisibility);
      media.removeEventListener("change", onMotion);
    };
  }, []);

  return (
    <div className="cinematic-intro" ref={introRef} data-stage={stage} data-visible-characters={characters}>
      <button className="cinematic-skip" type="button" onClick={onSkip}>Skip introduction</button>
      <span className="cinematic-sr-only">{INTRO_WORDMARK}</span>
      <div className="cinematic-scene" ref={sceneRef} aria-hidden="true">
        {/* Product geometry is unchanged; the wallpaper and type share this camera. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="cinematic-artwork" src="/assets/cinematic-intro/lavender-desktop.webp?v=1" alt="" width={INTRO_ARTWORK_SIZE.width} height={INTRO_ARTWORK_SIZE.height} loading="eager" fetchPriority="high" />
        <div className="cinematic-display-clip" style={{ clipPath: "polygon(" + INTRO_DISPLAY_REGION.corners.map(point => point.x * 100 + "% " + point.y * 100 + "%").join(",") + ")" }}>
          <div className="cinematic-display-wallpaper" ref={displayRef} />
        </div>
        <span className="cinematic-wordmark" ref={wordmarkRef}>
          <span className="cinematic-wordmark-reserve">{INTRO_WORDMARK}</span>
          <span className="cinematic-wordmark-visible">{INTRO_WORDMARK.slice(0, characters)}</span>
        </span>
      </div>
      <div className="cinematic-wallpaper" ref={wallpaperRef} aria-hidden="true" />
    </div>
  );
}
