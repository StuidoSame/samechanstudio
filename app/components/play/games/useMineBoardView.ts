import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { useGameStorageStatus } from "./GameStorageNotice";
import { editGameRaw, gameObject, readGame, updateGame } from "./gameStorage";
import type { GameLevel } from "./minesEngine";
import {
  fitMineBoard, MINE_FIT_VIEW, MINE_TOUCH_CELL, MINE_VIEW_SAVE, panMineView,
  projectMineView, revealMineCellInView, validateMineViews, zoomMineView, type MineFit, type MineView,
} from "./mineViewport";
import { readGameStorage, transactGameStorage } from "./transactionalGameStorage";

export function useMineBoardView(level: GameLevel) {
  const viewport = useRef<HTMLDivElement>(null);
  const board = useRef<HTMLDivElement>(null);
  const geometry = useRef<MineFit | null>(null);
  const camera = useRef(MINE_FIT_VIEW);
  const lastAttempted = useRef(MINE_FIT_VIEW);
  const viewLifetime = useRef<{ active: boolean } | null>(null);
  const { status: storageStatus, setStatus: setStorageStatus } = useGameStorageStatus(MINE_VIEW_SAVE);
  const [showZoom, setShowZoom] = useState(level !== "easy");
  const [zoomPercent, setZoomPercent] = useState(100);

  const settleBevel = useCallback(() => {
    if (!geometry.current || !board.current) return;
    const { scale } = projectMineView(geometry.current, camera.current);
    const stroke = `${1 / scale}px`;
    if (board.current.style.getPropertyValue("--mine-stroke") === stroke) return;
    board.current.style.setProperty("--mine-stroke", stroke);
    board.current.style.setProperty("--mine-bevel", `${1.8 / scale}px`);
  }, []);

  const paint = useCallback(() => {
    if (!geometry.current || !board.current) return;
    const { x, y, scale } = projectMineView(geometry.current, camera.current);
    board.current.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
    board.current.dataset.zoom = String(scale);
    const touchOverview = geometry.current.cell * scale < MINE_TOUCH_CELL;
    if (viewport.current) viewport.current.dataset.overview = String(touchOverview);
    setZoomPercent(Math.round(scale * 100));
    setShowZoom(level !== "easy" || geometry.current.cell < 26 || scale > 1);
  }, [level]);

  const remember = useCallback(() => {
    // Keep pointer movement on the board transform. Retune the bevel once the zoom settles.
    settleBevel();
    const view = camera.current;
    const previousAttempt = lastAttempted.current;
    if (view === previousAttempt) return;
    lastAttempted.current = view;
    const lifetime = viewLifetime.current;
    void transactGameStorage(MINE_VIEW_SAVE, raw => editGameRaw(MINE_VIEW_SAVE, raw, storage =>
      updateGame(MINE_VIEW_SAVE, validateMineViews, previous => ({ version: 1, levels: { ...previous?.levels, [level]: view } }),
        (next, source) => gameObject(source) && gameObject(source.levels) ? { ...source, levels: { ...source.levels, [level]: view } } : next, storage),
    )).then(result => {
      if (!lifetime?.active || lastAttempted.current !== view) return;
      const success = result.status === "committed" && result.value.persisted;
      if (!success) lastAttempted.current = previousAttempt;
      setStorageStatus(success ? null : "failed");
    });
  }, [level, setStorageStatus, settleBevel]);

  useLayoutEffect(() => {
    const frame = viewport.current;
    const grid = board.current;
    if (!frame || !grid) return;
    const lifetime = { active: true };
    viewLifetime.current = lifetime;
    camera.current = readGame(MINE_VIEW_SAVE, validateMineViews)?.levels[level] ?? MINE_FIT_VIEW;
    lastAttempted.current = camera.current;
    const initialView = camera.current;

    const measure = () => {
      const layout = fitMineBoard(level, frame.clientWidth, frame.clientHeight, window.devicePixelRatio);
      // A minimized window has no layout. Its last usable camera still applies on restore.
      if (!layout) return;
      geometry.current = layout;
      grid.style.width = `${layout.board.x}px`;
      grid.style.height = `${layout.board.y}px`;
      grid.style.setProperty("--mine-cell", `${layout.cell}px`);
      grid.style.setProperty("--mine-gap", `${layout.gap}px`);
      grid.style.setProperty("--mine-inset", `${layout.frame}px`);
      paint();
      settleBevel();
    };

    measure();
    void readGameStorage(MINE_VIEW_SAVE).then(result => {
      if (!lifetime.active || camera.current !== initialView) return;
      if (result.status !== "committed") { setStorageStatus("failed"); return; }
      const view = editGameRaw(MINE_VIEW_SAVE, result.value, storage => readGame(MINE_VIEW_SAVE, validateMineViews, storage)).value?.levels[level];
      camera.current = view ?? MINE_FIT_VIEW;
      lastAttempted.current = camera.current;
      measure();
    });
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    observer?.observe(frame);
    window.addEventListener("resize", measure);
    return () => {
      remember();
      lifetime.active = false;
      observer?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [level, paint, remember, setStorageStatus, settleBevel]);

  const getView = useCallback(() => camera.current, []);
  const adjust = useCallback((next: MineView) => {
    if (next.x === camera.current.x && next.y === camera.current.y && next.scale === camera.current.scale) return;
    camera.current = next;
    paint();
  }, [paint]);
  const pan = useCallback((start: MineView, dx: number, dy: number) => {
    if (geometry.current) adjust(panMineView(geometry.current, start, dx, dy));
  }, [adjust]);
  const pinch = useCallback((start: MineView, multiplier: number, from: { x: number; y: number }, to: { x: number; y: number }) => {
    if (!geometry.current) return;
    const scale = projectMineView(geometry.current, start).scale;
    adjust(zoomMineView(geometry.current, start, scale * multiplier, from, to));
  }, [adjust]);
  const zoom = useCallback((direction: -1 | 1) => {
    if (!geometry.current) return;
    const { cell } = geometry.current;
    const zoomNow = projectMineView(geometry.current, camera.current).scale;
    const start = direction === 1 && zoomNow === 1 ? Math.max(1.5, 28 / cell) : zoomNow * (1.5 ** direction);
    adjust(zoomMineView(geometry.current, camera.current, start));
    remember();
  }, [adjust, remember]);
  const fit = useCallback(() => {
    adjust(MINE_FIT_VIEW);
    remember();
  }, [adjust, remember]);
  const showCell = useCallback((index: number) => {
    if (!geometry.current) return;
    adjust(revealMineCellInView(geometry.current, camera.current, index));
    remember();
  }, [adjust, remember]);

  return { viewport, board, zoomPercent, showZoom, getView, pan, pinch, zoom, fit, showCell, remember, storageStatus };
}
