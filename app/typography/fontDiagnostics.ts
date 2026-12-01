/** Called only in development; observe existing requests without loading more fonts. */
export function installFontDiagnostics(view: Window, document: Document) {
  let active = true;
  const fonts = document.fonts;
  const capture = () => {
    if (!active) return;
    const resources = view.performance.getEntriesByType("resource")
      .filter(entry => /\.woff2?(?:[?#]|$)/i.test(entry.name))
      .map(entry => {
        const resource = entry as PerformanceResourceTiming;
        const url = new URL(resource.name, view.location.href);
        return {
          pathname: url.pathname,
          ...(url.searchParams.has("v") ? { version: url.searchParams.get("v") } : {}),
          transferSize: resource.transferSize,
          encodedBodySize: resource.encodedBodySize,
          decodedBodySize: resource.decodedBodySize,
        };
      });
    document.documentElement.dataset.typography = JSON.stringify({
      locale: document.documentElement.lang,
      fontLocale: document.documentElement.dataset.fontLocale,
      status: fonts?.status ?? "unsupported",
      faces: fonts ? Array.from(fonts, face => ({ family: face.family, weight: face.weight, status: face.status })) : [],
      resources,
    });
  };
  capture();
  fonts?.ready.then(() => { if (active) capture(); }, () => {});
  fonts?.addEventListener("loading", capture);
  fonts?.addEventListener("loadingdone", capture);
  fonts?.addEventListener("loadingerror", capture);
  view.addEventListener("resize", capture);
  return () => {
    active = false;
    fonts?.removeEventListener("loading", capture);
    fonts?.removeEventListener("loadingdone", capture);
    fonts?.removeEventListener("loadingerror", capture);
    view.removeEventListener("resize", capture);
  };
}
