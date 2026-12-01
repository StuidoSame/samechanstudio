export const INTRO_ARTWORK_SIZE = { width: 1672, height: 941 } as const;
// Two source pixels inside the measured screen avoid sampling its black bezel.
// The shared SVG's #safe viewBox is the corresponding crop: 2 2 776 398.
export const INTRO_WALLPAPER_REGION = { left: 447, top: 170, width: 776, height: 398 } as const;
// The native texture also covers the perspective screen's wider lower corners.
export const INTRO_TEXTURE_REGION = { left: 425, top: 166, width: 820, height: 406 } as const;
export const INTRO_VIEWPORT_GUARD = 1;

// Normalized once so the clipping window and camera share the same artwork coordinates.
export const INTRO_DISPLAY_REGION = {
  corners: [
    { x: 445 / 1672, y: 168 / 941 },
    { x: 1225 / 1672, y: 168 / 941 },
    { x: 1245 / 1672, y: 570 / 941 },
    { x: 428 / 1672, y: 570 / 941 },
  ],
  center: { x: 836.5 / 1672, y: 369 / 941 },
  innerSafeWidth: INTRO_WALLPAPER_REGION.width / 1672,
  innerHeight: INTRO_WALLPAPER_REGION.height / 941,
} as const;

export type IntroCamera = {
  translateX: number;
  translateY: number;
  scale: number;
};

/** Progress is already eased by the caller; interpolation remains deterministic on resize. */
export function interpolateIntroCamera(from: IntroCamera, to: IntroCamera, progress: number): IntroCamera {
  const amount = Math.min(1, Math.max(0, progress));
  return {
    translateX: from.translateX + (to.translateX - from.translateX) * amount,
    translateY: from.translateY + (to.translateY - from.translateY) * amount,
    scale: from.scale + (to.scale - from.scale) * amount,
  };
}

/**
 * Place the complete artwork with contain, then scale about its display center.
 * Apply translate(...) scale(...) with transform-origin: originX originY.
 * No DOM measurements or previous viewport state are required.
 */
export function getIntroGeometry(viewportWidth: number, viewportHeight: number, progress = 0) {
  const fit = Math.min(viewportWidth / INTRO_ARTWORK_SIZE.width, viewportHeight / INTRO_ARTWORK_SIZE.height);
  const artworkWidth = INTRO_ARTWORK_SIZE.width * fit;
  const artworkHeight = INTRO_ARTWORK_SIZE.height * fit;
  const left = (viewportWidth - artworkWidth) / 2;
  const top = (viewportHeight - artworkHeight) / 2;
  const originX = artworkWidth * INTRO_DISPLAY_REGION.center.x;
  const originY = artworkHeight * INTRO_DISPLAY_REGION.center.y;
  const displayCenterX = left + originX;
  const displayCenterY = top + originY;
  const wallpaper = {
    left: INTRO_WALLPAPER_REGION.left * fit,
    top: INTRO_WALLPAPER_REGION.top * fit,
    width: INTRO_WALLPAPER_REGION.width * fit,
    height: INTRO_WALLPAPER_REGION.height * fit,
    centerX: (INTRO_WALLPAPER_REGION.left + INTRO_WALLPAPER_REGION.width / 2) * fit,
    centerY: (INTRO_WALLPAPER_REGION.top + INTRO_WALLPAPER_REGION.height / 2) * fit,
  };
  const targetScale = Math.max(
    (viewportWidth + 2 * INTRO_VIEWPORT_GUARD) / wallpaper.width,
    (viewportHeight + 2 * INTRO_VIEWPORT_GUARD) / wallpaper.height,
  );
  // Center the safe content crop rather than the slightly asymmetric frame.
  const targetTranslateX = viewportWidth / 2 - displayCenterX - (wallpaper.centerX - originX) * targetScale;
  const targetTranslateY = viewportHeight / 2 - displayCenterY - (wallpaper.centerY - originY) * targetScale;
  const camera = interpolateIntroCamera(
    { translateX: 0, translateY: 0, scale: 1 },
    { translateX: targetTranslateX, translateY: targetTranslateY, scale: targetScale },
    progress,
  );
  return {
    artworkWidth, artworkHeight, left, top, fit,
    displayCenterX, displayCenterY, originX, originY,
    targetScale, targetTranslateX, targetTranslateY, wallpaper,
    ...camera,
  };
}

export type IntroGeometry = ReturnType<typeof getIntroGeometry>;

/** Keep every artwork pixel fixed while replacing the contain layout after resize. */
export function rebaseIntroCamera(
  previous: IntroGeometry,
  next: IntroGeometry,
  camera: IntroCamera = previous,
): IntroCamera {
  return {
    translateX: previous.displayCenterX + camera.translateX - next.displayCenterX,
    translateY: previous.displayCenterY + camera.translateY - next.displayCenterY,
    scale: camera.scale * previous.fit / next.fit,
  };
}

export function getIntroWallpaperProjection(geometry: IntroGeometry, camera: IntroCamera) {
  return {
    left: geometry.displayCenterX + camera.translateX + (geometry.wallpaper.left - geometry.originX) * camera.scale,
    top: geometry.displayCenterY + camera.translateY + (geometry.wallpaper.top - geometry.originY) * camera.scale,
    width: geometry.wallpaper.width * camera.scale,
    height: geometry.wallpaper.height * camera.scale,
  };
}

/** Full SVG plane; the safe wallpaper crop above remains the final handoff reference. */
export function getIntroTextureProjection(geometry: IntroGeometry, camera: IntroCamera) {
  return {
    left: geometry.displayCenterX + camera.translateX + (INTRO_TEXTURE_REGION.left * geometry.fit - geometry.originX) * camera.scale,
    top: geometry.displayCenterY + camera.translateY + (INTRO_TEXTURE_REGION.top * geometry.fit - geometry.originY) * camera.scale,
    width: INTRO_TEXTURE_REGION.width * geometry.fit * camera.scale,
    height: INTRO_TEXTURE_REGION.height * geometry.fit * camera.scale,
  };
}

/** Sibling layers use viewport coordinates and native paint sizes, never ancestor scale. */
export function getIntroWordmarkProjection(
  geometry: IntroGeometry,
  camera: IntroCamera,
  baseFontSize = Math.max(12, 38 * geometry.fit),
) {
  return {
    centerX: geometry.displayCenterX + camera.translateX,
    centerY: geometry.displayCenterY + camera.translateY,
    fontSize: baseFontSize * camera.scale,
  };
}

export function getIntroDisplayProjection(geometry: IntroGeometry, camera: IntroCamera) {
  return INTRO_DISPLAY_REGION.corners.map(point => ({
    x: geometry.displayCenterX + camera.translateX + (point.x * geometry.artworkWidth - geometry.originX) * camera.scale,
    y: geometry.displayCenterY + camera.translateY + (point.y * geometry.artworkHeight - geometry.originY) * camera.scale,
  }));
}

/** Do not dissolve the product until the bezel is completely outside the viewport. */
export function isIntroDisplayCoveringViewport(geometry: IntroGeometry, camera: IntroCamera, viewportWidth: number, viewportHeight: number) {
  const polygon = getIntroDisplayProjection(geometry, camera);
  return [{ x: 0, y: 0 }, { x: viewportWidth, y: 0 }, { x: viewportWidth, y: viewportHeight }, { x: 0, y: viewportHeight }].every(point =>
    polygon.every((a, index) => {
      const b = polygon[(index + 1) % polygon.length];
      return (b.x - a.x) * (point.y - a.y) - (b.y - a.y) * (point.x - a.x) >= -1e-7;
    }),
  );
}
