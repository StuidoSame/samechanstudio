export const INTRO_ARTWORK_SIZE = { width: 1672, height: 941 } as const;

// Normalized once so the clipping window and camera share the same artwork coordinates.
export const INTRO_DISPLAY_REGION = {
  corners: [
    { x: 445 / 1672, y: 168 / 941 },
    { x: 1225 / 1672, y: 168 / 941 },
    { x: 1245 / 1672, y: 570 / 941 },
    { x: 428 / 1672, y: 570 / 941 },
  ],
  center: { x: 836.5 / 1672, y: 369 / 941 },
  innerSafeWidth: 780 / 1672,
  innerHeight: 402 / 941,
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
  const targetScale = Math.max(
    viewportWidth / (artworkWidth * INTRO_DISPLAY_REGION.innerSafeWidth),
    viewportHeight / (artworkHeight * INTRO_DISPLAY_REGION.innerHeight),
  ) * 1.02;
  const targetTranslateX = viewportWidth / 2 - displayCenterX;
  const targetTranslateY = viewportHeight / 2 - displayCenterY;
  const camera = interpolateIntroCamera(
    { translateX: 0, translateY: 0, scale: 1 },
    { translateX: targetTranslateX, translateY: targetTranslateY, scale: targetScale },
    progress,
  );
  return {
    artworkWidth, artworkHeight, left, top, fit,
    displayCenterX, displayCenterY, originX, originY,
    targetScale, targetTranslateX, targetTranslateY,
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
