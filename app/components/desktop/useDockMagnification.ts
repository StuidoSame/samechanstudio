"use client";

import { useEffect, type RefObject } from "react";
import { dockScaleAtDistance } from "./dockMagnification";

export function useDockMagnification(dockRef: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const dock = dockRef.current;
    if (!dock) return;
    const pointerMedia = window.matchMedia("(hover: hover) and (pointer: fine)");
    const motionMedia = window.matchMedia("(prefers-reduced-motion: reduce)");
    const fullMotion = process.env.NODE_ENV === "development"
      && new URLSearchParams(window.location.search).get("intro") === "full";
    const buttons = Array.from(dock.querySelectorAll<HTMLButtonElement>("[data-dock-id]"));
    const icons = buttons.map(button => button.querySelector<HTMLElement>(".studio-desktop__dock-icon"));
    let centers: number[] = [];
    let enabled = false;
    let point: number | null = null;
    let scales = buttons.map(() => 1);
    let frame: number | null = null;
    let lastTime = 0;

    const measure = () => {
      centers = buttons.map(button => {
        const rect = button.getBoundingClientRect();
        return rect.left + rect.width / 2;
      });
      const spacing = centers.slice(1).reduce((min, center, index) => Math.min(min, center - centers[index]), Infinity);
      // Compact docks prioritize fixed 44px targets and never enlarge into neighbours.
      enabled = spacing >= 80;
    };
    const write = () => icons.forEach((icon, index) => {
      icon?.style.setProperty("--dock-scale", scales[index].toFixed(4));
      icon?.style.setProperty("--dock-lift", `${(-8 * (scales[index] - 1)).toFixed(2)}px`);
    });
    const animate = (time: number) => {
      frame = null;
      const targets = centers.map(center => enabled && point !== null ? dockScaleAtDistance(center - point) : 1);
      const instant = motionMedia.matches && !fullMotion;
      const factor = instant ? 1 : 1 - Math.exp(-Math.min(time - (lastTime || time), 50) / 85);
      lastTime = time;
      let moving = false;
      scales = scales.map((scale, index) => {
        const next = scale + (targets[index] - scale) * factor;
        if (Math.abs(next - targets[index]) > 0.001) moving = true;
        return moving || Math.abs(next - targets[index]) > 0.001 ? next : targets[index];
      });
      write();
      if (moving) frame = requestAnimationFrame(animate);
      else lastTime = 0;
    };
    const schedule = () => { if (frame === null) frame = requestAnimationFrame(animate); };
    const reset = () => { point = null; schedule(); };
    const move = (event: PointerEvent) => {
      if (!pointerMedia.matches || event.pointerType !== "mouse") return;
      point = event.clientX;
      schedule();
    };
    const enter = (event: PointerEvent) => { measure(); move(event); };
    const focus = (event: FocusEvent) => {
      const button = event.target instanceof HTMLButtonElement ? event.target : null;
      if (!button?.matches(":focus-visible")) return;
      measure();
      const index = buttons.indexOf(button);
      if (index >= 0) { point = centers[index]; schedule(); }
    };
    const blur = (event: FocusEvent) => {
      if (!(event.relatedTarget instanceof Node) || !dock.contains(event.relatedTarget)) reset();
    };
    const resize = () => { measure(); schedule(); };
    const change = () => { point = null; schedule(); };
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(resize);
    observer?.observe(dock);
    buttons.forEach(button => observer?.observe(button));
    measure();
    dock.addEventListener("pointerenter", enter);
    dock.addEventListener("pointermove", move);
    dock.addEventListener("pointerleave", reset);
    dock.addEventListener("pointercancel", reset);
    dock.addEventListener("focusin", focus);
    dock.addEventListener("focusout", blur);
    window.addEventListener("blur", reset);
    window.addEventListener("resize", resize);
    pointerMedia.addEventListener("change", change);
    motionMedia.addEventListener("change", change);
    return () => {
      if (frame !== null) cancelAnimationFrame(frame);
      observer?.disconnect();
      dock.removeEventListener("pointerenter", enter);
      dock.removeEventListener("pointermove", move);
      dock.removeEventListener("pointerleave", reset);
      dock.removeEventListener("pointercancel", reset);
      dock.removeEventListener("focusin", focus);
      dock.removeEventListener("focusout", blur);
      window.removeEventListener("blur", reset);
      window.removeEventListener("resize", resize);
      pointerMedia.removeEventListener("change", change);
      motionMedia.removeEventListener("change", change);
      icons.forEach(icon => { icon?.style.removeProperty("--dock-scale"); icon?.style.removeProperty("--dock-lift"); });
    };
  }, [dockRef]);
}
