export const FONT_SIZE_STORAGE_KEY = "same-studio-font-size";

export const FONT_SIZE_OPTIONS = ["small", "medium", "large", "extra-large"] as const;

export type FontSize = (typeof FONT_SIZE_OPTIONS)[number];

export function isFontSize(value: unknown): value is FontSize {
  return (
    typeof value === "string" &&
    FONT_SIZE_OPTIONS.includes(value as FontSize)
  );
}

export function initializeFontSize(view: Window, storageKey: string) {
  let fontSize = "medium";
  try {
    const stored = view.localStorage.getItem(storageKey);
    if (stored === "small" || stored === "medium" || stored === "large" || stored === "extra-large") fontSize = stored;
    else if (stored !== null) view.localStorage.setItem(storageKey, fontSize);
  } catch { /* Storage is optional. */ }
  view.document.documentElement.dataset.fontSize = fontSize;
}
