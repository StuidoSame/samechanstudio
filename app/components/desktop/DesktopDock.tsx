"use client";

import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import { DESKTOP_ITEMS, type DesktopWindowId } from "./desktopRegistry";
import { GAME_WINDOW_IDS, type DesktopDockId, type DesktopState } from "./desktopState";
import type { Locale } from "../../i18n/types";
import { GameLauncher } from "./GameLauncher";
import { useDockMagnification } from "./useDockMagnification";
import "./desktop-dock.css";

type DesktopDockProps = {
  windows: DesktopState["windows"];
  onOpen: (id: DesktopWindowId, source?: HTMLElement) => void;
  dockRef: RefObject<HTMLElement | null>;
  buttonsRef: RefObject<Partial<Record<DesktopDockId, HTMLButtonElement | null>>>;
  locale: Locale;
  label: string;
  openLabel: (name: string) => string;
  itemLabel: (id: DesktopDockId, fallback: string) => string;
};

function DockIcon({ id, icon }: { id: DesktopDockId; icon?: string }) {
  const source = id === "apps" ? "/assets/icons/apps-launcher.svg" : icon;
  if (source) {
    const display = id === "mapary" || id === "zestoc" ? `/assets/display/v1/${id}` : null;
    // These are local official icons or the small, purpose-built launcher vector.
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={display ? `${display}-96.png` : source}
      srcSet={display ? `${display}-96.png 96w, ${display}-240.png 240w` : undefined}
      sizes={display ? "76px" : undefined} alt="" draggable={false} />;
  }
  if (id === "about") return <span className="studio-desktop__brand-icon" aria-hidden="true"><i /><i /><i /></span>;
  if (id === "contact") return <span className="studio-desktop__mail-icon" aria-hidden="true"><i /></span>;
  return <span className="studio-desktop__missing-icon" aria-hidden="true" />;
}

export function DesktopDock({ windows, onOpen, dockRef, buttonsRef, label, openLabel, itemLabel, locale }: DesktopDockProps) {
  useDockMagnification(dockRef);
  const gameButton = useRef<HTMLButtonElement>(null);
  const [gameMenu, setGameMenu] = useState(false);
  useLayoutEffect(() => { const registry = buttonsRef.current; registry.game = gameButton.current; return () => { registry.game = null; }; }, [buttonsRef]);
  const gameRunning = GAME_WINDOW_IDS.some(id => windows[id].open && !windows[id].minimized);
  return (
    <nav ref={dockRef} className="studio-desktop__dock studio-dock" aria-label={label}>
      {DESKTOP_ITEMS.map(item => {
        const artwork = <><span className="studio-desktop__dock-icon"><DockIcon id={item.id} icon={item.icon} /></span><span className="studio-desktop__dock-label">{itemLabel(item.id, item.label)}</span><span className={"studio-desktop__dock-dot" + ((item.id === "game" ? gameRunning : windows[item.id].open && !windows[item.id].minimized) ? " is-open" : "")} aria-hidden="true" /></>;
        if (item.id === "game") {
          // One physical launcher is also the source and destination for all three games.
          return <GameLauncher key={item.id} locale={locale} windows={windows} buttonRef={gameButton} open={gameMenu} onToggle={setGameMenu} onOpen={onOpen}>{artwork}</GameLauncher>;
        }
        const windowId = item.id;
        return <button
          type="button"
          key={item.id}
          data-dock-id={item.id}
          ref={node => { buttonsRef.current[item.id] = node; }}
          onClick={event => onOpen(windowId, event.currentTarget.querySelector<HTMLElement>(".studio-desktop__dock-icon") ?? undefined)}
          aria-label={openLabel(itemLabel(item.id, item.label))}
        >
          {artwork}
        </button>;
      })}
    </nav>
  );
}
