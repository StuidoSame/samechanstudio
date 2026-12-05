"use client";

import { useEffect, useState } from "react";
import { GAME_STORAGE_MESSAGES, type GameStorageStatus } from "../../../i18n/gameStorageMessages";
import type { Locale } from "../../../i18n/types";
import { hasGameLegacyChanges } from "./transactionalGameStorage";
import "./game-storage-notice.css";

export function useGameStorageStatus(key: string) {
  const [status, setStatus] = useState<GameStorageStatus>(null);
  const [legacy, setLegacy] = useState(false);
  useEffect(() => {
    let active = true;
    function compare() {
      void hasGameLegacyChanges(key).then(changed => {
        if (active && changed !== null) setLegacy(changed);
      });
    }
    function onStorage(event: StorageEvent) {
      if (event.key === key || event.key === null) compare();
    }
    compare();
    window.addEventListener("storage", onStorage);
    return () => {
      active = false;
      window.removeEventListener("storage", onStorage);
    };
  }, [key]);
  return { status: status ?? (legacy ? "legacy" : null), setStatus };
}

export function GameStorageNotice({ status, locale, onRetry, failureMessage }: { status: GameStorageStatus; locale: Locale; onRetry?: () => void; failureMessage?: string }) {
  if (!status || status === "pending") return null;
  const copy = GAME_STORAGE_MESSAGES[locale];
  return <div className="game-storage-notice" data-save-notice={status}>
    <span role="status">{status === "failed" ? failureMessage ?? copy.failed : copy[status]}</span>
    {status === "failed" && onRetry && <button type="button" onClick={onRetry}>{copy.retry}</button>}
  </div>;
}
