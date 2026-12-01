"use client";

import { createContext, useContext } from "react";
import type { DocumentWindowType } from "../../lib/documentRegistry";

export type DocumentNavigation = {
  openDocument: (type: DocumentWindowType, appId?: string) => void;
  openContact: (appId?: string) => void;
};

export const DesktopDocumentContext = createContext<DocumentNavigation | null>(null);

/** Standalone document routes retain ordinary links when no desktop provider exists. */
export function useDocumentNavigation(): DocumentNavigation | null {
  return useContext(DesktopDocumentContext);
}
