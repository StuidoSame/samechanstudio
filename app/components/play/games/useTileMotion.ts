import { useCallback, useLayoutEffect, useRef, useState, type RefObject } from "react";
import type { TileSave, TileTransition } from "./tileEngine";
import { createTileMotionQueue, planTileMotion, TILE_MOTION, tileTransform, type TileMotionPlan } from "./tileMotion";

type Scene = { state: TileSave; phase: "idle" | "sliding" | "contact"; plan?: TileMotionPlan };
const ease = "cubic-bezier(.22, 1, .36, 1)";
const motionQuery = "(prefers-reduced-motion: reduce)";

export function useTileMotion(initial: TileSave, latest: RefObject<TileSave>, layer: RefObject<HTMLDivElement | null>, active: boolean) {
  const [scene, setScene] = useState<Scene>(() => ({ state: initial, phase: "idle" }));
  const [pending, setPending] = useState(0);
  const [queue] = useState(createTileMotionQueue);
  const animations = useRef(new Set<Animation>());
  const slides = useRef<Animation[]>([]);

  const cancel = useCallback(() => {
    queue.clear();
    for (const animation of animations.current) animation.cancel();
    animations.current.clear();
    slides.current = [];
  }, [queue]);

  const settle = useCallback((state: TileSave) => {
    cancel();
    setPending(0);
    setScene({ state, phase: "idle" });
  }, [cancel]);

  function play(before: TileSave, transition: TileTransition) {
    if (!layer.current || typeof layer.current.animate !== "function" || matchMedia(motionQuery).matches) {
      settle(transition.state);
      return;
    }
    const plan = planTileMotion(before, transition);
    if (queue.add(plan)) setScene({ state: plan.before, phase: "sliding", plan });
    setPending(queue.pending());
  }

  useLayoutEffect(() => {
    const media = matchMedia(motionQuery);
    const sync = () => {
      if (queue.current() || animations.current.size) settle(latest.current);
    };
    const hide = () => { if (document.hidden) sync(); };
    const changeMotion = () => { if (media.matches) sync(); };
    const node = layer.current;
    let width = node?.offsetWidth, height = node?.offsetHeight;
    const resize = () => {
      if (!node || (width === node.offsetWidth && height === node.offsetHeight)) return;
      width = node.offsetWidth;
      height = node.offsetHeight;
      sync();
    };
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(resize) : null;
    if (node) observer?.observe(node);
    if (!observer) window.addEventListener("resize", resize);
    media.addEventListener?.("change", changeMotion);
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("blur", sync);
    return () => {
      observer?.disconnect();
      if (!observer) window.removeEventListener("resize", resize);
      media.removeEventListener?.("change", changeMotion);
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("blur", sync);
      cancel();
    };
  }, [cancel, latest, layer, queue, settle]);

  useLayoutEffect(() => {
    if (active || (!queue.current() && !animations.current.size)) return;
    // React has made this window inactive. Finish before its next visible paint.
    const state = latest.current;
    queueMicrotask(() => { if (latest.current === state) settle(state); });
  }, [active, latest, queue, settle]);

  useLayoutEffect(() => {
    const entry = queue.current();
    const plan = scene.plan;
    const node = layer.current;
    if (!active || !entry || entry.plan !== plan || !plan || !node) return;
    const tiles = new Map(Array.from(node.querySelectorAll<HTMLElement>(".tile-piece"), tile => [Number(tile.dataset.tileId), tile]));
    function animate(element: HTMLElement, id: string, keyframes: Keyframe[], options: KeyframeAnimationOptions) {
      const animation = element.animate(keyframes, options);
      animation.id = id;
      animations.current.add(animation);
      void animation.finished.then(
        () => { animations.current.delete(animation); },
        () => { animations.current.delete(animation); },
      );
      return animation;
    }

    if (scene.phase === "sliding") {
      slides.current = plan.slides.flatMap(({ id, from, to }) => {
        const element = tiles.get(id);
        return element ? [animate(element, `tile-slide:${plan.after.moves}:${id}`, [
          { transform: tileTransform(from) }, { transform: tileTransform(to) },
        ], { duration: entry.compressed ? TILE_MOTION.queuedSlide : TILE_MOTION.slide, easing: ease, fill: "forwards" })] : [];
      });
      void Promise.all(slides.current.map(animation => animation.finished)).then(() => {
        if (queue.current() === entry) setScene({ state: plan.after, phase: "contact", plan });
      }, () => { /* A newer view already represents the accepted state. */ });
      return;
    }

    // The committed tile positions now match the filled slide endpoint.
    for (const animation of slides.current) animation.cancel();
    slides.current = [];
    const effects: Animation[] = [];
    for (const tile of plan.mergeEffects) {
      const face = tiles.get(tile.id)?.querySelector<HTMLElement>(".tile-face");
      if (!face) continue;
      for (const animation of face.getAnimations()) animation.cancel();
      effects.push(animate(face, `tile-merge:${plan.after.moves}:${tile.id}`, [
        { transform: "scale(1)" }, { transform: "scale(1.12)", offset: .44 }, { transform: "scale(1)" },
      ], { duration: TILE_MOTION.merge, easing: "ease-out" }));
    }
    const spawn = plan.spawned === null ? null : tiles.get(plan.spawned)?.querySelector<HTMLElement>(".tile-face");
    if (spawn) effects.push(animate(spawn, `tile-spawn:${plan.after.moves}:${plan.spawned}`, [
      { transform: "scale(.55)", opacity: 0 }, { transform: "scale(1.05)", opacity: 1, offset: .68 }, { transform: "scale(1)", opacity: 1 },
    ], { duration: TILE_MOTION.spawn, easing: "ease-out" }));

    // Contact is already committed and the face effects can overlap the next slide.
    // Avoid holding the input queue for another refresh on a slow display.
    queueMicrotask(() => {
      if (queue.current() !== entry) return;
      const next = queue.advance();
      setPending(queue.pending());
      if (next) setScene({ state: next.plan.before, phase: "sliding", plan: next.plan });
    });
    void Promise.allSettled(effects.map(animation => animation.finished)).then(() => {
      setScene(previous => previous === scene && !queue.pending() ? { state: scene.state, phase: "idle" } : previous);
    });
  }, [active, layer, queue, scene]);

  return { scene, pending, full: queue.full, play, settle };
}
