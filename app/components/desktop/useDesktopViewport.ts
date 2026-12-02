"use client";

import { useLayoutEffect, type RefObject } from "react";
import { getDesktopViewportMetrics, type DesktopViewportMetrics } from "./desktopViewport";
import { isCompactDesktop, type DesktopAction } from "./desktopState";

type ViewportElements = {
  root: RefObject<HTMLElement | null>;
  workspace: RefObject<HTMLElement | null>;
  menu: RefObject<HTMLElement | null>;
  dock: RefObject<HTMLElement | null>;
};

/** CSS owns safe-area and content insets. The reducer receives the measured usable box. */
export function useDesktopViewport(elements: ViewportElements, dispatch: (action: DesktopAction) => void, beforeMeasure: () => void) {
  const { root: rootRef, workspace: workspaceRef, menu: menuRef, dock: dockRef } = elements;
  useLayoutEffect(() => {
    const element = rootRef.current, area = workspaceRef.current, bar = menuRef.current, launcher = dockRef.current;
    if (!element || !area || !bar || !launcher) return;
    let frame = 0, focusFrame = 0, initialized = false, disposed = false;
    let metrics: DesktopViewportMetrics | undefined;
    let previousGeometry: number[] | undefined;
    const settleChangedGeometry = (next: number[]) => {
      const changed = !previousGeometry || next.some((value, index) => value !== previousGeometry![index]);
      previousGeometry = next;
      if (changed) beforeMeasure();
    };
    const visual = window.visualViewport;
    const revealFocusedInput = () => {
      const target = document.activeElement;
      if (!(target instanceof HTMLElement) || !element.contains(target) || !target.matches("input, textarea, select")) return;
      const scroller = target.closest<HTMLElement>(".studio-window__content");
      if (!scroller) return;
      const input = target.getBoundingClientRect(), box = scroller.getBoundingClientRect();
      if (input.bottom > box.bottom - 12) scroller.scrollTop += input.bottom - box.bottom + 12;
      else if (input.top < box.top + 12) scroller.scrollTop -= box.top - input.top + 12;
    };
    const measure = () => {
      frame = 0;
      if (disposed) return;
      metrics = getDesktopViewportMetrics({ width: window.innerWidth, height: window.innerHeight }, visual, metrics);
      element.style.setProperty("--studio-viewport-height", metrics.visualHeight + "px");
      element.style.setProperty("--studio-viewport-top", metrics.visualTop + "px");
      // Apply the new CSS mode before measuring, also without ResizeObserver.
      element.dataset.desktopLayout = isCompactDesktop(metrics.width, metrics.height) ? "single" : "floating";
      if (!element.clientWidth || !element.clientHeight) {
        settleChangedGeometry([metrics.width, metrics.height, metrics.visualHeight, metrics.visualTop, element.clientWidth, element.clientHeight]);
        if (!initialized) dispatch({ type: "initialize", width: metrics.width, height: metrics.height });
        initialized = true;
        return;
      }
      // Offset metrics exclude the dock's arrival translate/scale animation.
      const top = Math.max(0, bar.offsetTop + bar.offsetHeight);
      const bottom = Math.max(0, element.clientHeight - launcher.offsetTop + 12);
      element.style.setProperty("--studio-workspace-top", top + "px");
      element.style.setProperty("--studio-workspace-bottom", bottom + "px");
      const measured = { width: Math.max(1, area.clientWidth), height: Math.max(1, area.clientHeight) };
      // Focus and no-op observer notifications still measure/reveal inputs, but
      // must not cancel a source animation whose actual geometry is unchanged.
      settleChangedGeometry([metrics.width, metrics.height, metrics.visualHeight, metrics.visualTop, element.clientWidth, element.clientHeight, top, bottom, measured.width, measured.height]);
      dispatch({ type: initialized ? "viewport" : "initialize", width: metrics.width, height: metrics.height, workspace: measured });
      initialized = true;
      // React applies the new window bounds after dispatch. Scroll against that
      // committed content box, including when ResizeObserver is unavailable.
      if (document.activeElement instanceof HTMLElement && element.contains(document.activeElement) && document.activeElement.matches("input, textarea, select")) {
        cancelAnimationFrame(focusFrame);
        focusFrame = requestAnimationFrame(() => { focusFrame = 0; if (!disposed) revealFocusedInput(); });
      }
    };
    const schedule = () => { if (!disposed && !frame) frame = requestAnimationFrame(measure); };
    const onVisualChange = () => { if (!visual || Math.abs(visual.scale - 1) <= 0.01) schedule(); };
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(schedule) : null;
    for (const observed of [element, area, bar, launcher]) observer?.observe(observed);
    measure();
    window.addEventListener("resize", schedule);
    window.addEventListener("same-studio:intro-complete", schedule);
    visual?.addEventListener("resize", onVisualChange);
    visual?.addEventListener("scroll", onVisualChange);
    element.addEventListener("focusin", schedule);
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      cancelAnimationFrame(focusFrame);
      observer?.disconnect();
      window.removeEventListener("resize", schedule);
      window.removeEventListener("same-studio:intro-complete", schedule);
      visual?.removeEventListener("resize", onVisualChange);
      visual?.removeEventListener("scroll", onVisualChange);
      element.removeEventListener("focusin", schedule);
    };
  }, [rootRef, workspaceRef, menuRef, dockRef, dispatch, beforeMeasure]);
}
