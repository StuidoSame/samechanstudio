"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import type { DocumentWindowType } from "../../lib/documentRegistry";
import { claimDirectPageTransition, createDirectPageTransitionScript, createDirectPageReadyScript } from "./directPageUnfoldRuntime";
import "./direct-page-transition.css";

export function DirectPageTransition({ type, title, children }: { type: DocumentWindowType; title: string; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (root.current) return claimDirectPageTransition(root.current);
  }, []);
  return <>
    <script dangerouslySetInnerHTML={{ __html: createDirectPageTransitionScript() }} />
    {/* The bounded parser-time enhancement owns only this phase attribute. */}
    <div ref={root} className="direct-page-transition" data-direct-page={type} data-unfold-phase="route-ready" suppressHydrationWarning>
      <div className="direct-page-transition__reveal">{children}</div>
      <div className="direct-page-transition__chrome" aria-hidden="true"><div className="direct-page-transition__title"><span className="direct-page-transition__lights"><i/><i/><i/></span><span>{title}</span></div></div>
      <script data-direct-unfold-ready dangerouslySetInnerHTML={{ __html: createDirectPageReadyScript() }} />
    </div>
  </>;
}
