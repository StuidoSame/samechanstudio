"use client";

import type { RefObject } from "react";
import { DESKTOP_ITEMS, type DesktopWindowId } from "./desktopRegistry";
import type { DesktopState } from "./desktopState";
import { useDockMagnification } from "./useDockMagnification";
import "./desktop-dock.css";

type DesktopDockProps = {
  windows: DesktopState["windows"];
  onOpen: (id: DesktopWindowId, source?: HTMLElement) => void;
  dockRef: RefObject<HTMLElement | null>;
  buttonsRef: RefObject<Partial<Record<DesktopWindowId, HTMLButtonElement | null>>>;
  label: string;
  openLabel: (name: string) => string;
  itemLabel: (id: DesktopWindowId, fallback: string) => string;
};

function DockIcon({ id, icon }: { id: DesktopWindowId; icon?: string }) {
  const source = id === "apps" ? "/assets/icons/apps-launcher.svg" : icon;
  if (source) {
    // These are local official icons or the small, purpose-built launcher vector.
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={source} alt="" draggable={false} />;
  }
  if (id === "about") return <span className="studio-desktop__brand-icon" aria-hidden="true"><i /><i /><i /></span>;
  if (id === "contact") return <span className="studio-desktop__mail-icon" aria-hidden="true"><i /></span>;
  return <span className="studio-desktop__missing-icon" aria-hidden="true" />;
}

export function DesktopDock({ windows, onOpen, dockRef, buttonsRef, label, openLabel, itemLabel }: DesktopDockProps) {
  useDockMagnification(dockRef);
  return (
    <nav ref={dockRef} className="studio-desktop__dock studio-dock" aria-label={label}>
      {DESKTOP_ITEMS.map(item => (
        <button
          type="button"
          key={item.id}
          data-dock-id={item.id}
          ref={node => { buttonsRef.current[item.id] = node; }}
          onClick={event => onOpen(item.id, event.currentTarget.querySelector<HTMLElement>(".studio-desktop__dock-icon") ?? undefined)}
          aria-label={openLabel(itemLabel(item.id, item.label))}
        >
          <span className="studio-desktop__dock-icon"><DockIcon id={item.id} icon={item.icon} /></span>
          <span className="studio-desktop__dock-label">{itemLabel(item.id, item.label)}</span>
          <span className={"studio-desktop__dock-dot" + (windows[item.id].open && !windows[item.id].minimized ? " is-open" : "")} aria-hidden="true" />
        </button>
      ))}
    </nav>
  );
}
