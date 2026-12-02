const INTRO_BRAND_FAMILY = '"Nunito"';
export const INTRO_BRAND_FONT = `700 38px ${INTRO_BRAND_FAMILY}`;
export const INTRO_BRAND_FONT_STACK = `${INTRO_BRAND_FAMILY}, system-ui, sans-serif`;
export const INTRO_BRAND_SAMPLE = "SAME STUDIO";
export const INTRO_FONT_WAIT_MS = 2000;

type FontReadiness = "loaded" | "fallback" | "cancelled";
type FontLoader = Pick<FontFaceSet, "load">;
type FontTimers = Pick<Window, "setTimeout" | "clearTimeout">;

/** A soft font deadline keeps loading finite; cancellation always releases its timer. */
export function prepareIntroBrandFont(fonts: FontLoader | undefined, view: FontTimers) {
  let finish: (result: FontReadiness) => void = () => {};
  const ready = new Promise<FontReadiness>(resolve => {
    let settled = false;
    const timer = typeof fonts?.load === "function"
      ? view.setTimeout(() => finish("fallback"), INTRO_FONT_WAIT_MS) : undefined;
    finish = result => {
      if (settled) return;
      settled = true;
      if (timer !== undefined) view.clearTimeout(timer);
      resolve(result);
    };
    if (typeof fonts?.load !== "function") { finish("fallback"); return; }
    try {
      fonts.load(INTRO_BRAND_FONT, INTRO_BRAND_SAMPLE).then(
        faces => finish(faces.length > 0 ? "loaded" : "fallback"),
        () => finish("fallback"),
      );
    } catch { finish("fallback"); }
  });
  return { ready, cancel: () => finish("cancelled") };
}
