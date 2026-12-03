"use client";

import { lazy, Suspense, useState, type ComponentType } from "react";
import { useI18n } from "../../i18n/I18nProvider";
import { getDesktopMessages } from "../../i18n/desktopMessages";

type StoreViewProps = { appId: string; onRetry: () => void };

function StoreLoadingError({ onRetry }: StoreViewProps) {
  const { locale } = useI18n();
  const copy = getDesktopMessages(locale).apps;
  return <div>
    <p role="alert">{copy.storeLoadFailed}</p>
    <button type="button" className="desktop-back" onClick={onRetry}>{copy.retryStoreLoad}</button>
  </div>;
}

function lazyStoreWindow() {
  return lazy<ComponentType<StoreViewProps>>(async () => {
    try {
      const { StoreWindow } = await import("./StoreWindow");
      return { default: StoreWindow };
    } catch {
      return { default: StoreLoadingError };
    }
  });
}

const InitialStoreView = lazyStoreWindow();

export function DeferredStoreWindow({ appId, open }: { appId: string; open: boolean }) {
  const [opened, setOpened] = useState(open);
  const [StoreView, setStoreView] = useState(() => InitialStoreView);
  const { locale } = useI18n();
  if (open && !opened) setOpened(true);
  // Keep the mounted store's tabs and scroll state after its first open.
  if (!open && !opened) return null;
  return <Suspense fallback={<p role="status">{getDesktopMessages(locale).apps.loadingStore}</p>}>
    <StoreView appId={appId} onRetry={() => setStoreView(lazyStoreWindow())} />
  </Suspense>;
}
