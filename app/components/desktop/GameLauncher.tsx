"use client";

import { useEffect, useId, useLayoutEffect, useRef, type RefObject, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { GAME_WINDOW_IDS, type DesktopState, type GameWindowId } from "./desktopState";
import { getGameMessages } from "../../i18n/gameMessages";
import type { Locale } from "../../i18n/types";
import "./game-launcher.css";

export function GameLauncher({ locale, windows, buttonRef, onOpen, open, onToggle, children }: {
  locale: Locale; windows: DesktopState["windows"]; buttonRef: RefObject<HTMLButtonElement | null>;
  onOpen: (id: GameWindowId, source?: HTMLElement) => void; open: boolean; onToggle: (value: boolean) => void; children: ReactNode;
}) {
  const copy = getGameMessages(locale);
  const menuId = useId();
  const menu = useRef<HTMLDivElement>(null);
  const close = (restore = false) => { onToggle(false); if (restore) buttonRef.current?.focus({ preventScroll: true }); };
  useLayoutEffect(() => {
    if (!open) return;
    let frame = 0;
    const positionMenu = () => {
      const anchor = buttonRef.current?.querySelector(".studio-desktop__dock-icon")?.getBoundingClientRect();
      const panel = menu.current;
      if (!anchor || !panel) return;
      const padding = 10;
      const maxHeight = Math.max(80, anchor.y - padding - 12);
      // Follow the painted icon in the same frame as Dock magnification.
      // A queued React position update can lag behind a rapidly growing icon.
      panel.style.maxHeight = `${maxHeight}px`;
      const width = panel.offsetWidth, height = panel.offsetHeight;
      panel.style.left = `${Math.max(padding, Math.min(innerWidth - width - padding, anchor.x + anchor.width / 2 - width / 2))}px`;
      panel.style.top = `${Math.max(padding, anchor.y - height - 12)}px`;
      panel.style.visibility = "visible";
    };
    const schedule = positionMenu;
    const follow = () => { positionMenu(); frame = requestAnimationFrame(follow); };
    positionMenu();
    frame = requestAnimationFrame(follow);
    const size = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(schedule);
    if (menu.current) size?.observe(menu.current);
    if (buttonRef.current) size?.observe(buttonRef.current);
    const style = new MutationObserver(positionMenu);
    const icon = buttonRef.current?.querySelector(".studio-desktop__dock-icon");
    if (icon) style.observe(icon, { attributes: true, attributeFilter: ["style"] });
    window.addEventListener("resize", schedule);
    window.addEventListener("scroll", schedule, true);
    const focusFrame = requestAnimationFrame(() => menu.current?.querySelector<HTMLButtonElement>("[role=menuitem]")?.focus({ preventScroll: true }));
    return () => { size?.disconnect(); style.disconnect(); cancelAnimationFrame(frame); cancelAnimationFrame(focusFrame); window.removeEventListener("resize", schedule); window.removeEventListener("scroll", schedule, true); };
  }, [open, buttonRef, locale]);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => { if (event.target instanceof Node && !menu.current?.contains(event.target) && !buttonRef.current?.contains(event.target)) onToggle(false); };
    const blur = () => onToggle(false);
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault(); event.stopPropagation(); onToggle(false);
      buttonRef.current?.focus({ preventScroll: true });
    };
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("keydown", escape, true);
    window.addEventListener("blur", blur);
    return () => { document.removeEventListener("keydown", escape, true); document.removeEventListener("pointerdown", outside, true); window.removeEventListener("blur", blur); };
  }, [open, buttonRef, onToggle]);
  return <>
    <button ref={buttonRef} type="button" data-dock-id="game" aria-haspopup="menu" aria-expanded={open} aria-controls={menuId} aria-label={copy.launcher.choose} onClick={() => onToggle(!open)} onKeyDown={event => {
      if (event.key === "ArrowUp" || event.key === "ArrowDown") { event.preventDefault(); onToggle(true); }
      if (event.key === "Escape" && open) { event.preventDefault(); close(true); }
    }}>{children}</button>
    {open && createPortal(<div ref={menu} id={menuId} className="game-launcher" role="menu" aria-label={copy.launcher.label} onKeyDown={event => {
      const items = Array.from(menu.current?.querySelectorAll<HTMLButtonElement>("[role=menuitem]") ?? []);
      const index = items.indexOf(document.activeElement as HTMLButtonElement);
      if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
        event.preventDefault(); items[event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : (index + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length]?.focus();
      } else if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); close(true); }
      else if (event.key === "Tab") close(true);
    }}>
      <p className="game-launcher__brand">SAME STUDIO GAME</p>
      {GAME_WINDOW_IDS.map((id, index) => {
        const game = copy.games[id], state = windows[id];
        return <button type="button" role="menuitem" data-game-id={id} key={id} onClick={() => {
          onToggle(false);
          onOpen(id, buttonRef.current?.querySelector<HTMLElement>(".studio-desktop__dock-icon") ?? undefined);
        }}><span className={`game-launcher__icon game-launcher__icon--${index}`} aria-hidden="true">{index === 0 ? <svg viewBox="0 0 24 24"><path d="M6 21V4m0 0c5-4 7 4 13 0v9c-6 4-8-4-13 0"/></svg> : index === 1 ? "2048" : <svg viewBox="0 0 24 24"><path d="M10 17V5l10-2v12M10 8l10-2"/><ellipse cx="6" cy="18" rx="4" ry="3"/><ellipse cx="16" cy="16" rx="4" ry="3"/></svg>}</span><span className="game-launcher__copy"><strong>{game.name}</strong><span>{game.description}</span><small>{state.minimized ? copy.launcher.minimized : state.open ? copy.launcher.running : copy.launcher.closed}</small></span><svg className="game-launcher__chevron" viewBox="0 0 16 16" aria-hidden="true"><path d="m6 3 5 5-5 5"/></svg></button>;
      })}
    </div>, document.body)}
  </>;
}
