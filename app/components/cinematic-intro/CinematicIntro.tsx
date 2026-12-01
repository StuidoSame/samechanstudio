"use client";

import { useEffect, useRef, useState } from "react";
import "./cinematic-intro.css";
import { getIntroGeometry, rebaseIntroCamera, INTRO_ARTWORK_SIZE } from "./introGeometry";

const WORDMARK = "SAME STUDIO";
const ZOOM_DURATION = 1500;

type Stage = "idle" | "scene-ready" | "typing" | "brand-hold" | "zooming" | "arrived" | "completed";

type CinematicIntroProps = {
  onSkip: () => void;
  onComplete?: () => void;
};

export default function CinematicIntro({ onSkip, onComplete }: CinematicIntroProps) {
  const sceneRef = useRef<HTMLDivElement>(null);
  const wordmarkRef = useRef<HTMLSpanElement>(null);
  const skipRef = useRef(onSkip);
  const completeRef = useRef(onComplete);
  const [stage, setStage] = useState<Stage>("idle");
  const [characters, setCharacters] = useState(0);
  useEffect(() => {
    skipRef.current = onSkip;
    completeRef.current = onComplete;
  }, [onSkip, onComplete]);

  useEffect(() => {
    let active = true;
    let completed = false;
    let decoded = false;
    let animation: Animation | null = null;
    let wordAnimation: Animation | null = null;
    let currentStage: Stage = "idle";
    let currentCharacters = 0;
    let deadline = 0;
    let frame = 0;
    let safety = 0;
    let arrivalTimer = 0;
    let start = 0;
    let zoomStart = 0;
    let layout = getIntroGeometry(window.innerWidth, window.innerHeight);
    const scene = sceneRef.current;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const forceFullMotion = process.env.NODE_ENV === "development"
      && new URLSearchParams(window.location.search).get("intro") === "full";
    const image = new Image();
    image.src = "/assets/cinematic-intro/lavender-desktop.webp?v=1";
    const display = new Image();
    display.src = "/assets/cinematic-intro/lavender-display.webp";

    const changeStage = (next: Stage) => {
      if (next !== currentStage) { currentStage = next; setStage(next); }
    };
    const changeCharacters = (next: number) => {
      if (next !== currentCharacters) { currentCharacters = next; setCharacters(next); }
    };
    const updateGeometry = () => {
      if (!scene) return;
      const g = getIntroGeometry(window.innerWidth, window.innerHeight);
      const matrix = new DOMMatrix(getComputedStyle(scene).transform);
      const currentCamera = rebaseIntroCamera(layout, g, {
        translateX: matrix.e, translateY: matrix.f, scale: matrix.a,
      });
      scene.style.width = `${g.artworkWidth}px`;
      scene.style.height = `${g.artworkHeight}px`;
      scene.style.left = `${g.left}px`;
      scene.style.top = `${g.top}px`;
      scene.style.transformOrigin = `${g.originX}px ${g.originY}px`;
      scene.style.setProperty("--cinematic-art-scale", String(g.fit));
      if (animation && !completed) {
        const remaining = Math.max(1, ZOOM_DURATION - (performance.now() - zoomStart));
        animation.cancel();
        animation = scene.animate([
          { transform: `translate(${currentCamera.translateX}px, ${currentCamera.translateY}px) scale(${currentCamera.scale})` },
          { transform: `translate(${g.targetTranslateX}px, ${g.targetTranslateY}px) scale(${g.targetScale})` },
        ], { duration: remaining, easing: "cubic-bezier(0.65, 0, 0.25, 1)", fill: "forwards" });
        animation.finished.then(finish).catch(() => {});
      }
      if (wordmarkRef.current) {
        const cap = Math.min(1, window.innerWidth * 0.85 / (wordmarkRef.current.offsetWidth * g.targetScale));
        const font = parseFloat(getComputedStyle(wordmarkRef.current).fontSize);
        scene.parentElement?.style.setProperty("--cinematic-final-font", `${font * g.targetScale * cap}px`);
        if (wordAnimation?.effect instanceof KeyframeEffect) {
          wordAnimation.effect.setKeyframes([
            { transform: "translate(-50%, -50%) scale(1)" },
            { transform: `translate(-50%, -50%) scale(${cap})` },
          ]);
        }
      }
      layout = g;
    };
    const finish = () => {
      if (!active || completed) return;
      completed = true;
      window.clearTimeout(safety);
      changeCharacters(WORDMARK.length);
      changeStage("arrived");
      arrivalTimer = window.setTimeout(() => {
        if (!active) return;
        changeStage("completed");
        animation?.cancel();
        wordAnimation?.cancel();
        const durationMs = performance.now() - start;
        scene?.parentElement?.setAttribute("data-duration-ms", durationMs.toFixed(1));
        window.dispatchEvent(new CustomEvent("same-studio:intro-complete", {
          detail: { durationMs, reducedMotion: media.matches && !forceFullMotion },
        }));
        completeRef.current?.();
      }, 180);
    };
    const beginZoom = () => {
      if (!scene || !active) return;
      changeStage("zooming");
      zoomStart = performance.now();
      const g = getIntroGeometry(window.innerWidth, window.innerHeight);
      try {
        animation = scene.animate([
          { transform: "translate(0px, 0px) scale(1)" },
          { transform: `translate(${g.targetTranslateX}px, ${g.targetTranslateY}px) scale(${g.targetScale})` },
        ], { duration: ZOOM_DURATION, easing: "cubic-bezier(0.65, 0, 0.25, 1)", fill: "forwards" });
        const wordmark = wordmarkRef.current;
        if (wordmark) {
          const cap = Math.min(1, window.innerWidth * 0.85 / (wordmark.offsetWidth * g.targetScale));
          wordAnimation = wordmark.animate([
            { transform: "translate(-50%, -50%) scale(1)" },
            { transform: `translate(-50%, -50%) scale(${cap})` },
          ], { duration: ZOOM_DURATION, easing: "cubic-bezier(0.65, 0, 0.25, 1)", fill: "forwards" });
        }
        animation.finished.then(finish).catch(() => {});
        safety = window.setTimeout(finish, ZOOM_DURATION + 200);
      } catch {
        // Unsupported or interrupted animation APIs still have a finite arrival.
        finish();
      }
    };
    const tick = () => {
      if (!active) return;
      const elapsed = performance.now() - start;
      if (elapsed < 500) changeStage("scene-ready");
      else if (elapsed < 500 + WORDMARK.length * 110) {
        changeStage("typing");
        changeCharacters(Math.min(WORDMARK.length, Math.floor((elapsed - 500) / 110) + 1));
      } else {
        changeCharacters(WORDMARK.length);
        changeStage("brand-hold");
      }
      if (elapsed >= 2500) beginZoom();
      else frame = window.requestAnimationFrame(tick);
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") skipRef.current();
    };
    const handleMotion = () => {
      if (media.matches && !forceFullMotion && decoded && !completed) {
        window.cancelAnimationFrame(frame);
        animation?.cancel();
        finish();
      }
    };
    const stop = () => {
      active = false;
      window.cancelAnimationFrame(frame);
      window.clearTimeout(safety);
      window.clearTimeout(arrivalTimer);
      window.clearTimeout(deadline);
      animation?.cancel();
      wordAnimation?.cancel();
    };
    updateGeometry();
    window.addEventListener("resize", updateGeometry);
    window.addEventListener("keydown", handleKey);
    window.addEventListener("pagehide", stop);
    media.addEventListener("change", handleMotion);
    deadline = window.setTimeout(() => { if (active) { stop(); skipRef.current(); } }, 6000);
    Promise.resolve().then(() => Promise.all([image.decode(), display.decode()])).then(() => {
      window.clearTimeout(deadline);
      if (!active) return;
      decoded = true;
      updateGeometry();
      start = performance.now();
      if (media.matches && !forceFullMotion) {
        changeStage("scene-ready");
        arrivalTimer = window.setTimeout(finish, 180);
      } else {
        frame = window.requestAnimationFrame(tick);
      }
    }).catch(() => { if (active) { stop(); skipRef.current(); } });
    return () => {
      stop();
      window.removeEventListener("resize", updateGeometry);
      window.removeEventListener("keydown", handleKey);
      window.removeEventListener("pagehide", stop);
      media.removeEventListener("change", handleMotion);
    };
  }, []);

  const arrived = stage === "arrived" || stage === "completed";
  return (
    <div className="cinematic-intro" data-stage={stage} data-visible-characters={characters}>
      <button className="cinematic-skip" type="button" onClick={onSkip}>Skip introduction</button>
      <span className="cinematic-sr-only">{WORDMARK}</span>
      <div className="cinematic-scene" ref={sceneRef} aria-hidden="true">
        {/* The reference artwork is intentionally shown in its entirety. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="cinematic-artwork" src="/assets/cinematic-intro/lavender-desktop.webp?v=1" alt="" width={INTRO_ARTWORK_SIZE.width} height={INTRO_ARTWORK_SIZE.height} loading="eager" fetchPriority="high" />
        <span className="cinematic-wordmark" ref={wordmarkRef}>
          <span className="cinematic-wordmark-reserve">{WORDMARK}</span>
          <span className="cinematic-wordmark-visible">{WORDMARK.slice(0, characters)}</span>
        </span>
      </div>
      <div className={`cinematic-arrival${arrived ? " cinematic-arrival-visible" : ""}`} aria-hidden="true">
        <div className="cinematic-arrival-image" />
        <span className="cinematic-arrival-wordmark">{WORDMARK}</span>
      </div>
    </div>
  );
}
