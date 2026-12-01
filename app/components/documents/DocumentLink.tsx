"use client";

import type { ReactNode } from "react";
import { getDocumentUrl, type DocumentWindowType } from "../../lib/documentRegistry";
import { useDocumentNavigation } from "./DesktopDocumentContext";

/** Keep public URLs usable while desktop navigation opens the existing window. */
export function DocumentLink({ type, appId, children, className }: {
  type: DocumentWindowType; appId?: string; children: ReactNode; className?: string;
}) {
  const navigation = useDocumentNavigation();
  return <a className={className} href={getDocumentUrl(type, appId)} onClick={event => {
    if (!navigation || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    navigation.openDocument(type, appId);
  }}>{children}</a>;
}
