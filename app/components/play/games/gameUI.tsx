import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import type { GameMessages } from "../../../i18n/gameMessages";

export function isGameKey(event: KeyboardEvent) {
  return !event.defaultPrevented && !event.nativeEvent.isComposing && event.key !== "Process"
    && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey
    && !(event.target instanceof HTMLElement && event.target.closest("input, textarea, select, [contenteditable]:not([contenteditable=false])"));
}

export function handleGameDialogKey(event: KeyboardEvent<HTMLElement>, focusable: string, onClose?: () => void) {
  if (event.nativeEvent.isComposing) return;
  if (event.key === "Escape" && onClose) {
    event.preventDefault();
    event.stopPropagation();
    onClose();
    return;
  }
  if (event.key !== "Tab") return;

  const dialog = event.currentTarget;
  const items = dialog.querySelectorAll<HTMLElement>(focusable);
  if (items.length === 0) return;
  const first = items[0];
  const last = items[items.length - 1];
  const focused = dialog.ownerDocument.activeElement;
  const boundary = event.shiftKey ? first : last;
  if (focused !== boundary) return;

  event.preventDefault();
  (event.shiftKey ? last : first).focus();
}

export function useGameActivity(active: boolean) {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    if (!active) return;
    let subscribed = true;
    const refresh = () => {
      if (subscribed) setVisible(!document.hidden);
    };
    const blur = () => setVisible(false);
    queueMicrotask(refresh);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("blur", blur);
    window.addEventListener("focus", refresh);
    window.addEventListener("pageshow", refresh);
    return () => {
      subscribed = false;
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("blur", blur);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("pageshow", refresh);
    };
  }, [active]);
  return active && visible;
}

export function ConfirmGameAction({ children, copy, onConfirm, onCancel }: { children: ReactNode; copy: GameMessages["common"]; onConfirm: () => void; onCancel: () => void }) {
  const cancel = useRef<HTMLButtonElement>(null);
  useEffect(() => { cancel.current?.focus(); }, []);
  return (
    <div className="arcade-confirm" onKeyDown={event => {
      if (event.key !== "Escape" || event.nativeEvent.isComposing) return;
      event.preventDefault();
      event.stopPropagation();
      onCancel();
    }}>
      <p>{children}</p>
      <div className="arcade-actions">
        <button ref={cancel} onClick={onCancel} type="button">{copy.cancel}</button>
        <button className="arcade-primary" onClick={onConfirm} type="button">{copy.continue}</button>
      </div>
    </div>
  );
}

export function GameMetric({ label, children }: { label: string; children: ReactNode }) {
  return <div className="arcade-metric"><dt>{label}</dt><dd>{children}</dd></div>;
}

export function elapsedLabel(elapsed: number, locale: string) {
  const wholeSeconds = Math.max(0, Math.floor(elapsed / 1000));
  const number = new Intl.NumberFormat(locale, { minimumIntegerDigits: 2, useGrouping: false });
  return `${number.format(Math.floor(wholeSeconds / 60))}:${number.format(wholeSeconds % 60)}`;
}
