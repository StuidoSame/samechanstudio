"use client";

import { lazy, Suspense } from "react";
import { getGameMessages, type GameId } from "../../../i18n/gameMessages";
import type { Locale } from "../../../i18n/types";
import "./game-window.css";

export type { GameId } from "../../../i18n/gameMessages";

const Games = {
  minesweeper: lazy(() => import("./Minesweeper").then(module => ({ default: module.Minesweeper }))),
  "game-2048": lazy(() => import("./TileGame").then(module => ({ default: module.TileGame }))),
  rhythm: lazy(() => import("./Rhythm").then(module => ({ default: module.Rhythm }))),
};

export function GameWindow({ id, active, locale }: { id: GameId; active: boolean; locale: Locale }) {
  const Game = Games[id];
  return <Suspense fallback={<p className="arcade-loading" role="status">{getGameMessages(locale).common.loading}</p>}>
    <Game active={active} locale={locale}/>
  </Suspense>;
}
