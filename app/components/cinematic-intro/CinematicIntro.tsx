"use client";

import { useEffect, useRef, useState } from "react";
import { useI18n } from "../../i18n/I18nProvider";
import "./cinematic-intro.css";
import { getIntroGeometry, getIntroDisplayProjection, getIntroTextureProjection, getIntroWordmarkProjection, rebaseIntroCamera, isIntroDisplayCoveringViewport, INTRO_ARTWORK_SIZE, type IntroCamera } from "./introGeometry";
import { INTRO_TIMELINE, INTRO_WORDMARK, getIntroMotion, getIntroWordmarkOpacity, interpolateLogIntroCamera, introSmootherstep, type IntroMotionStage } from "./introMotion";
import { getIntroDiagnosticTime } from "./introDiagnostics";
import { getDesktopViewportMetrics } from "../desktop/desktopViewport";
import { INTRO_BRAND_FONT_STACK, prepareIntroBrandFont } from "../../typography/introFont";

type CinematicIntroProps = { onSkip: () => void; onDesktopReady?: () => void; onComplete?: () => void };
type CameraCorrection = { start: number; end: number; delta: IntroCamera; velocity: IntroCamera };

export default function CinematicIntro({ onSkip, onDesktopReady, onComplete }: CinematicIntroProps) {
  const { messages } = useI18n();
  const introRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<HTMLDivElement>(null);
  const displayClipRef = useRef<HTMLDivElement>(null);
  const displayRef = useRef<HTMLDivElement>(null);
  const wallpaperRef = useRef<HTMLDivElement>(null);
  const wordmarkRef = useRef<HTMLSpanElement>(null);
  const callbacks = useRef({ onSkip, onDesktopReady, onComplete });
  const [stage, setStage] = useState<IntroMotionStage | "idle">("idle");
  const [characters, setCharacters] = useState(0);
  useEffect(() => { callbacks.current = { onSkip, onDesktopReady, onComplete }; }, [onSkip, onDesktopReady, onComplete]);

  useEffect(() => {
    const intro = introRef.current, scene = sceneRef.current, displayClip = displayClipRef.current;
    const displayLayer = displayRef.current, wallpaper = wallpaperRef.current, wordmark = wordmarkRef.current;
    if (!intro || !scene || !displayClip || !displayLayer || !wallpaper || !wordmark) return;
    let active = true, decoded = false, completed = false;
    let elapsed = 0, renderedElapsed = 0, lastFrame: number | null = null;
    let frame = 0, deadline = 0, handoffElapsed = 0, readyAt: number | null = null;
    let cancelFontLoad = () => {};
    let currentStage: IntroMotionStage | "idle" = "idle", currentCharacters = 0;
    const visual = window.visualViewport;
    let viewportMetrics = getDesktopViewportMetrics({ width: window.innerWidth, height: window.innerHeight }, visual);
    let viewport = { width: viewportMetrics.width, height: viewportMetrics.visualHeight };
    let layout = getIntroGeometry(viewport.width, viewport.height);
    let correction: CameraCorrection | null = null;
    let wordWidth = 0, wordFontSize = 0;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const development = process.env.NODE_ENV === "development";
    const diagnosticTime = getIntroDiagnosticTime(window.location.search, development, INTRO_TIMELINE.complete);
    if (diagnosticTime !== null) elapsed = diagnosticTime;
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
      // Paint the SVG and live type at their projected sizes, outside the frame's
      // transformed compositor surface. No low-resolution text texture is enlarged.
      const projection = getIntroTextureProjection(layout, camera);
      // Project the texture within a stable viewport-sized box. Its layout
      // stays fixed while the camera changes the SVG's paint geometry.
      displayLayer.style.backgroundPosition = `${projection.left}px ${projection.top}px`;
      displayLayer.style.backgroundSize = `${projection.width}px ${projection.height}px`;
      displayClip.style.clipPath = "polygon(" + getIntroDisplayProjection(layout, camera).map(point => point.x + "px " + point.y + "px").join(",") + ")";
      displayClip.style.opacity = reducedMotion ? "0" : String(motion.sceneOpacity);
      const type = getIntroWordmarkProjection(layout, camera, wordFontSize);
      wordmark.style.left = type.centerX + "px";
      wordmark.style.top = type.centerY + "px";
      wordmark.style.fontSize = type.fontSize + "px";
      wordmark.style.opacity = String(motion.sceneOpacity * getIntroWordmarkOpacity(wordWidth * camera.scale, viewport.width, motion.wordmarkOpacity));
      const covers = isIntroDisplayCoveringViewport(layout, camera, viewport.width, viewport.height);
      const settledAt = Math.max(INTRO_TIMELINE.cameraEnd, correction?.end ?? 0);
      const handoffDuration = INTRO_TIMELINE.desktopReady - INTRO_TIMELINE.cameraEnd;
      if (!reducedMotion && elapsed >= settledAt && covers) {
        handoffElapsed += Math.max(0, elapsed - Math.max(renderedElapsed, settledAt));
      }
      const handoff = reducedMotion ? motion.handoffProgress
        : introSmootherstep((diagnosticTime !== null ? Math.max(0, elapsed - settledAt) : handoffElapsed) / handoffDuration);
      wallpaper.style.opacity = String(handoff);
      renderedElapsed = elapsed;
      if (development) {
        intro.dataset.elapsedMs = elapsed.toFixed(1);
        intro.dataset.renderMode = diagnosticTime === null ? "running" : "frozen-pose";
      }
      const ready = reducedMotion ? motion.desktopReady : handoffElapsed >= handoffDuration;
      if (diagnosticTime === null && ready && readyAt === null) {
        readyAt = elapsed;
        callbacks.current.onDesktopReady?.();
      }
      const finish = readyAt !== null && elapsed - readyAt >= (reducedMotion ? 180 : 800);
      const nextStage: IntroMotionStage = diagnosticTime !== null ? motion.stage : finish ? "completed" : readyAt !== null ? "desktop-arrival"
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
      viewportMetrics = getDesktopViewportMetrics({ width: window.innerWidth, height: window.innerHeight }, visual, viewportMetrics);
      intro.style.top = viewportMetrics.visualTop + "px";
      intro.style.height = viewportMetrics.visualHeight + "px";
      intro.style.bottom = "auto";
      viewport = { width: intro.clientWidth || viewportMetrics.width, height: intro.clientHeight || viewportMetrics.visualHeight };
      layout = getIntroGeometry(viewport.width, viewport.height);
      scene.style.width = layout.artworkWidth + "px";
      scene.style.height = layout.artworkHeight + "px";
      scene.style.left = layout.left + "px";
      scene.style.top = layout.top + "px";
      scene.style.transformOrigin = layout.originX + "px " + layout.originY + "px";
      correction = null;
      const preservePose = preserveCamera && diagnosticTime === null && !reducedMotion && elapsed >= INTRO_TIMELINE.cameraStart && readyAt === null;
      if (preservePose) {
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
      // Match the camera's rebase so the initial mobile minimum font does not
      // cause the projected text size to jump during an orientation change.
      wordFontSize = preservePose ? wordFontSize * layout.fit / previous.fit : Math.max(12, 38 * layout.fit);
      if (decoded) {
        wordmark.style.fontSize = wordFontSize + "px";
        wordWidth = wordmark.offsetWidth;
        render();
      }
    };
    const stop = () => {
      active = false;
      window.cancelAnimationFrame(frame);
      window.clearTimeout(deadline);
      cancelFontLoad();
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
      if (active && decoded && !completed && !document.hidden && diagnosticTime === null) frame = window.requestAnimationFrame(tick);
    };
    const onResize = () => { try { updateLayout(true); } catch { fail(); } };
    const onVisualChange = () => { if (!visual || Math.abs(visual.scale - 1) <= 0.01) onResize(); };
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
    visual?.addEventListener("resize", onVisualChange);
    visual?.addEventListener("scroll", onVisualChange);
    window.addEventListener("keydown", onKey);
    window.addEventListener("pagehide", stop);
    document.addEventListener("visibilitychange", onVisibility);
    media.addEventListener("change", onMotion);
    deadline = window.setTimeout(fail, 6000);
    const image = new Image(), displayImage = new Image(), handoffImage = new Image();
    image.src = "/assets/cinematic-intro/lavender-desktop.webp?v=1";
    displayImage.src = "/assets/cinematic-intro/lavender-display.svg";
    handoffImage.src = "/assets/cinematic-intro/lavender-display.svg#safe";
    const brandFont = prepareIntroBrandFont(document.fonts, window);
    cancelFontLoad = brandFont.cancel;
    Promise.all([image.decode(), displayImage.decode(), handoffImage.decode(), brandFont.ready]).then(([, , , fontState]) => {
      window.clearTimeout(deadline);
      if (!active || fontState === "cancelled") return;
      // Keep the fallback fixed for this playback if the soft font deadline won.
      // A late webfont must not change the width of a running typewriter.
      wordmark.style.fontFamily = fontState === "loaded" ? INTRO_BRAND_FONT_STACK : "system-ui, sans-serif";
      wordmark.style.fontWeight = "700";
      if (development) intro.dataset.fontState = fontState;
      decoded = true;
      updateLayout(false);
      if (!document.hidden && diagnosticTime === null) frame = window.requestAnimationFrame(tick);
    }).catch(() => { if (active) fail(); });
    return () => {
      stop();
      window.removeEventListener("resize", onResize);
      visual?.removeEventListener("resize", onVisualChange);
      visual?.removeEventListener("scroll", onVisualChange);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pagehide", stop);
      document.removeEventListener("visibilitychange", onVisibility);
      media.removeEventListener("change", onMotion);
    };
  }, []);

  return (
    <div className="cinematic-intro" ref={introRef} data-stage={stage} data-visible-characters={characters} role="region" aria-label={messages.navigation.introduction}>
      <button className="cinematic-skip" type="button" onClick={onSkip}>{messages.navigation.skipIntroduction}</button>
      <span className="cinematic-sr-only">{INTRO_WORDMARK}</span>
      <div className="cinematic-scene" ref={sceneRef} aria-hidden="true">
        {/* Only the device frame is scaled. Screen content is painted natively below. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="cinematic-artwork" src="/assets/cinematic-intro/lavender-desktop.webp?v=1" alt="" width={INTRO_ARTWORK_SIZE.width} height={INTRO_ARTWORK_SIZE.height} loading="eager" fetchPriority="high" />
      </div>
      <div className="cinematic-display-clip" ref={displayClipRef} aria-hidden="true">
        <div className="cinematic-display-wallpaper" ref={displayRef} />
      </div>
      <span className="cinematic-wordmark" ref={wordmarkRef} aria-hidden="true">
        <span className="cinematic-wordmark-reserve">{INTRO_WORDMARK}</span>
        <span className="cinematic-wordmark-visible">{INTRO_WORDMARK.slice(0, characters)}</span>
      </span>
      <div className="cinematic-wallpaper" ref={wallpaperRef} aria-hidden="true" />
    </div>
  );
}
