"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { getGameMessages, type GameMessages } from "../../../i18n/gameMessages";
import type { Locale } from "../../../i18n/types";
import { elapsedLabel, handleGameDialogKey, useGameActivity } from "./gameUI";
import { GameStorageNotice, useGameStorageStatus } from "./GameStorageNotice";
import { editGameRaw, readGame } from "./gameStorage";
import { commitMineBoard, GAME_LEVELS, initializeMineSave, MAX_MINE_TIME, MINE_CONFIG, MINE_SAVE, mineFlag, mineReveal, newMineBoard, newMineSave, selectMineLevel, updateMineSave, validateMineSave, type GameLevel, type MineBoard, type MineSave } from "./minesEngine";
import { newGameOperationId, readGameStorage, transactGameStorage } from "./transactionalGameStorage";
import { MineGrid, type MineAction } from "./MineGrid";
import { MineIcon, MineSmiley, MineSymbol, type MineFace } from "./MineSymbols";
import { useMineBoardView } from "./useMineBoardView";
import "./minesweeper.css";

type Panel = "records" | "help" | "confirm";

function MinePanel({ panel, title, closeLabel, active, onClose, children }: {
  panel: Panel;
  title: string;
  closeLabel: string;
  active: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDivElement>(null);
  const id = useId();
  useLayoutEffect(() => {
    if (active) dialog.current?.querySelector<HTMLElement>("[data-initial-focus]")?.focus({ preventScroll: true });
  }, [active, panel]);
  return <div className="mine-overlay" onPointerDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div ref={dialog} className={`mine-dialog${panel === "confirm" ? " arcade-confirm" : ""}`}
      data-mine-panel={panel} role="dialog" aria-modal="true" aria-labelledby={id}
      onKeyDown={event => handleGameDialogKey(event, "button:not(:disabled), select:not(:disabled)", onClose)}>
      <header className="mine-dialog-header">
        <h3 id={id}>{title}</h3>
        {panel !== "confirm" && <button type="button" aria-label={closeLabel} onClick={onClose} data-initial-focus>
          <MineIcon name="close"/>
        </button>}
      </header>
      {children}
    </div>
  </div>;
}

function MineRecords({ records, initialLevel, copy, locale }: {
  records: MineSave["records"];
  initialLevel: GameLevel;
  copy: GameMessages;
  locale: Locale;
}) {
  const [level, setLevel] = useState(initialLevel);
  const record = records[level];
  const rounds = record.wins + record.losses;
  const number = new Intl.NumberFormat(locale);
  const percent = new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 0 });
  return <>
    <select className="mine-records-level" aria-label={copy.common.level} value={level}
      onChange={event => setLevel(event.target.value as GameLevel)}>
      {GAME_LEVELS.map(id => <option key={id} value={id}>{copy.levels[id]}</option>)}
    </select>
    <dl className="mine-records">
      <div><dt>{copy.common.best}</dt><dd>{record.best === null ? "—" : elapsedLabel(record.best, locale)}</dd></div>
      <div><dt>{copy.common.played}</dt><dd>{number.format(rounds)}</dd></div>
      <div><dt>{copy.common.wins}</dt><dd>{number.format(record.wins)}</dd></div>
      <div><dt>{copy.common.losses}</dt><dd>{number.format(record.losses)}</dd></div>
      <div><dt>{copy.common.winRate}</dt><dd>{percent.format(rounds ? record.wins / rounds : 0)}</dd></div>
    </dl>
  </>;
}

type MineEdit = { current: MineSave } & (
  { kind: "board"; next: MineBoard; change: "play" | "reset" | "checkpoint" }
  | { kind: "level"; level: GameLevel }
);

export function Minesweeper({ active, locale }: { active: boolean; locale: Locale }) {
  const copy = getGameMessages(locale);
  const [data, setData] = useState(() => readGame(MINE_SAVE, validateMineSave) ?? newMineSave());
  const live = useRef(data);
  const mounted = useRef(false);
  const ready = useRef(false);
  const writing = useRef(false);
  const edits = useRef<MineEdit[]>([]);
  const conflicts = useRef(new Set<GameLevel>());
  const [canRetry, setCanRetry] = useState(false);
  const { status: storageStatus, setStatus: setStorageStatus } = useGameStorageStatus(MINE_SAVE);
  const [flagMode, setFlagMode] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [confirm, setConfirm] = useState<GameLevel | "reset" | null>(null);
  const [clock, setClock] = useState<{ level: GameLevel; time: number } | null>(null);
  const focusReturn = useRef<Pick<HTMLElement, "focus"> | null>(null);
  const running = useRef<{ level: GameLevel; start: number } | null>(null);
  const playable = useGameActivity(active);
  const confirming = panel === "confirm";
  const board = data.boards[data.level];
  const started = board.status === "playing";
  const { mines } = MINE_CONFIG[data.level];
  const padded = useMemo(() => new Intl.NumberFormat(locale, { minimumIntegerDigits: 3, useGrouping: false }), [locale]);
  const number = useMemo(() => new Intl.NumberFormat(locale, { useGrouping: false }), [locale]);
  const percent = useMemo(() => new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 0 }), [locale]);
  const numberOfFlags = useMemo(() => board.cells.filter(cell => cell === 1).length, [board.cells]);
  const { viewport, board: grid, getView, pan, pinch, showCell, remember, zoom, fit, zoomPercent, showZoom, storageStatus: viewStorageStatus } = useMineBoardView(data.level);
  const gridView = useMemo(() => ({ viewport, board: grid, getView, pan, pinch, showCell, remember }), [viewport, grid, getView, pan, pinch, showCell, remember]);

  const commit = useCallback((next: MineSave) => {
    live.current = next;
    setData(next);
  }, []);
  useEffect(() => {
    let active = true;
    mounted.current = true;
    setStorageStatus("pending");
    void transactGameStorage(MINE_SAVE, raw => editGameRaw(MINE_SAVE, raw, storage => initializeMineSave(storage, newGameOperationId))).then(result => {
      if (!active) return;
      if (result.status === "committed" && result.value.save) commit(result.value.save);
      ready.current = true;
      setStorageStatus(result.status === "committed" && result.value.persisted ? null : "failed");
    });
    return () => { active = false; mounted.current = false; };
  }, [commit, setStorageStatus]);

  const flush = useCallback(async () => {
    if (writing.current || !edits.current.length) return;
    writing.current = true;
    if (mounted.current) { setCanRetry(false); setStorageStatus("pending"); }
    while (edits.current.length) {
      const edit = edits.current[0];
      const operationId = edit.kind === "board" && edit.change === "play" && (edit.next.status === "won" || edit.next.status === "lost")
        ? edit.next.round : undefined;
      const result = await transactGameStorage(MINE_SAVE, raw => editGameRaw(MINE_SAVE, raw, storage => edit.kind === "board"
        ? commitMineBoard(edit.current, edit.next, edit.change, storage)
        : { ...selectMineLevel(edit.current, edit.level, storage), conflicted: false }), operationId);
      if (result.status === "failed" || (result.status === "committed" && !result.value.persisted)) {
        writing.current = false;
        if (mounted.current) { setCanRetry(true); setStorageStatus("failed"); }
        return;
      }
      edits.current.shift();
      let records: MineSave["records"] | undefined;
      if (result.status === "committed") {
        if (edit.kind === "board") {
          if (result.value.conflicted) conflicts.current.add(edit.next.level);
          else conflicts.current.delete(edit.next.level);
        }
        records = result.value.save.records;
      } else {
        const latest = await readGameStorage(MINE_SAVE);
        if (latest.status === "committed") records = editGameRaw(MINE_SAVE, latest.value, storage => readGame(MINE_SAVE, validateMineSave, storage)).value?.records;
      }
      if (mounted.current && !edits.current.length && records) commit({ ...live.current, records });
    }
    writing.current = false;
    if (mounted.current) setStorageStatus(conflicts.current.size ? "conflict" : null);
  }, [commit, setStorageStatus]);

  const changeBoard = useCallback((current: MineSave, next: MineBoard, change: "play" | "reset" | "checkpoint") => {
    commit(updateMineSave(current, next));
    edits.current.push({ kind: "board", current, next, change });
    void flush();
  }, [commit, flush]);
  const snapshot = useCallback((current: MineBoard) => {
    const run = running.current;
    return run?.level === current.level && current.status === "playing"
      ? { ...current, elapsed: Math.min(MAX_MINE_TIME, Math.max(current.elapsed, Math.round(performance.now() - run.start))) }
      : current;
  }, []);
  useEffect(() => {
    if (!playable || !started || confirming) return;
    const level = data.level;
    const base = live.current.boards[level].elapsed;
    running.current = { level, start: performance.now() - base };
    let lastSave = base;
    const checkpoint = (lifecycle = false) => {
      if (!ready.current || (!lifecycle && edits.current.length) || conflicts.current.has(level)) return;
      const current = live.current;
      const currentBoard = current.boards[level];
      const next = snapshot(currentBoard);
      if (next === currentBoard) return;
      if (next.elapsed === currentBoard.elapsed) return;
      changeBoard(current, next, "checkpoint");
    };
    const timer = setInterval(() => {
      const time = snapshot(live.current.boards[level]).elapsed;
      setClock({ level, time });
      if (time - lastSave >= 5000) { lastSave = time; checkpoint(); }
    }, 1000);
    const checkpointBeforeHide = () => checkpoint(true);
    window.addEventListener("pagehide", checkpointBeforeHide);
    return () => {
      checkpointBeforeHide();
      running.current = null;
      clearInterval(timer);
      window.removeEventListener("pagehide", checkpointBeforeHide);
    };
  }, [changeBoard, confirming, data.level, playable, snapshot, started]);

  const act = useCallback((action: MineAction, index: number, pointer = false) => {
    if (!ready.current || (!playable && !pointer) || panel || document.hidden) return;
    const current = live.current;
    const currentBoard = snapshot(current.boards[current.level]);
    const next = action === "flag" ? mineFlag(currentBoard, index) : mineReveal(currentBoard, index);
    if (next === currentBoard) return;
    const startedRound = currentBoard.status === "ready" && next.status !== "ready";
    changeBoard(current, startedRound ? { ...next, round: newGameOperationId() } : next, "play");
  }, [changeBoard, panel, playable, snapshot]);

  function chooseLevel(level: GameLevel) {
    if (!ready.current) return;
    const current = live.current;
    commit({ ...current, level });
    edits.current.push({ kind: "level", current, level });
    void flush();
  }

  function openPanel(next: Panel, trigger: Pick<HTMLElement, "focus">) {
    focusReturn.current = trigger;
    setPanel(next);
  }

  function closePanel() {
    setConfirm(null);
    setPanel(null);
    const trigger = focusReturn.current;
    focusReturn.current = null;
    requestAnimationFrame(() => trigger?.focus({ preventScroll: true }));
  }

  function changeLevel(level: GameLevel, trigger: HTMLSelectElement) {
    if (level === data.level) return;
    if (started) {
      setConfirm(level);
      openPanel("confirm", trigger);
      return;
    }
    chooseLevel(level);
  }

  function reset(trigger: HTMLButtonElement) {
    if (!ready.current) return;
    const current = live.current;
    const currentBoard = current.boards[current.level];
    if (currentBoard.status === "playing" || (currentBoard.status === "ready" && currentBoard.cells.includes(1))) {
      setConfirm("reset");
      openPanel("confirm", trigger);
      return;
    }
    setClock(null);
    changeBoard(current, { ...newMineBoard(current.level), round: newGameOperationId() }, "reset");
  }

  function confirmAction() {
    const current = live.current;
    if (confirm === "reset") {
      setClock(null);
      changeBoard(current, { ...newMineBoard(current.level), round: newGameOperationId() }, "reset");
    } else if (confirm) chooseLevel(confirm);
    closePanel();
  }

  const elapsed = started && clock?.level === data.level ? Math.max(board.elapsed, clock.time) : board.elapsed;
  const status = board.status === "ready" ? copy.mines.ready
    : board.status === "won" ? copy.common.win
      : board.status === "lost" ? copy.common.lose : playable ? copy.mines.playing : copy.common.paused;
  const face: MineFace = board.status === "won" || board.status === "lost" ? board.status : pressed ? "surprised" : "smile";

  return <article className="arcade-game mine-game" data-arcade="minesweeper" data-level={data.level} data-state={board.status} data-save-state={storageStatus ?? "ready"}>
    <div className="mine-layout" inert={Boolean(panel)}>
      <div className="mine-toolbar">
        <select className="mine-difficulty" aria-label={copy.common.level} value={data.level}
          onChange={event => changeLevel(event.target.value as GameLevel, event.currentTarget)}>
          {GAME_LEVELS.map(level => {
            const { columns, rows, mines: total } = MINE_CONFIG[level];
            return <option key={level} value={level}>{copy.levels[level]} · {number.format(columns)}×{number.format(rows)} · {number.format(total)}</option>;
          })}
        </select>
        <button type="button" className="mine-flag-mode mine-flag-desktop" aria-pressed={flagMode}
          data-mine-action="flag" onClick={() => setFlagMode(value => !value)}>
          <MineSymbol kind="flag"/>{copy.mines.flagMode}
        </button>
        <button type="button" className="mine-reset" data-mine-action="reset" onClick={event => reset(event.currentTarget)}>
          {copy.common.newGame}
        </button>
      </div>

      <div className="mine-statusbar">
        <dl className="mine-counter"><dt>{copy.mines.flags}</dt><dd>{padded.format(Math.max(0, mines - numberOfFlags))}</dd></dl>
        <button type="button" className="mine-smiley" data-mine-action="smiley" data-face={face}
          aria-label={`${copy.common.newGame} · ${status}`} onClick={event => reset(event.currentTarget)}>
          <MineSmiley face={face}/>
        </button>
        <dl className="mine-counter"><dt>{copy.common.time}</dt><dd>{elapsedLabel(elapsed, locale)}</dd></dl>
        <span className="mine-sr-only" role="status">{status}</span>
      </div>

      <MineGrid key={data.level} board={board} locale={locale} copy={copy.mines} flagMode={flagMode}
        active={playable} blocked={Boolean(panel)} view={gridView} act={act} onPress={setPressed}/>

      <div className="mine-footer">
        <button type="button" className="mine-records-button" data-mine-action="records" aria-label={copy.mines.records}
          aria-haspopup="dialog" onClick={event => openPanel("records", event.currentTarget)}>
          <MineIcon name="trophy"/><span>{copy.mines.records}</span>
        </button>
        {showZoom && <div className="mine-zoom">
          <button type="button" data-mine-action="zoom-out" aria-label={copy.mines.zoomOut} title={copy.mines.zoomOut}
            disabled={zoomPercent <= 100} onClick={() => zoom(-1)}><MineIcon name="zoomOut"/></button>
          <span className="mine-zoom-value">{percent.format(zoomPercent / 100)}</span>
          <button type="button" data-mine-action="zoom-in" aria-label={copy.mines.zoomIn} title={copy.mines.zoomIn}
            onClick={() => zoom(1)}><MineIcon name="zoomIn"/></button>
          <button type="button" data-mine-action="fit" aria-label={copy.mines.fit} title={copy.mines.fit}
            onClick={fit}><MineIcon name="fit"/></button>
        </div>}
        <div className="mine-touch-mode">
          <button type="button" data-mine-action="reveal" aria-pressed={!flagMode} onClick={() => setFlagMode(false)}>
            <MineIcon name="reveal"/>{copy.mines.revealMode}
          </button>
          <button type="button" className="mine-flag-mode" data-mine-action="flag" aria-pressed={flagMode} onClick={() => setFlagMode(true)}>
            <MineSymbol kind="flag"/>{copy.mines.flagMode}
          </button>
        </div>
        <button type="button" className="mine-help-button" data-mine-action="help" aria-label={copy.mines.help}
          aria-haspopup="dialog" onClick={event => openPanel("help", event.currentTarget)}>
          <MineIcon name="help"/>
        </button>
      </div>
    </div>
    <GameStorageNotice status={storageStatus ?? viewStorageStatus} locale={locale} onRetry={!panel && canRetry ? () => { void flush(); } : undefined}/>

    {panel && <MinePanel panel={panel} closeLabel={copy.mines.close} active={active} onClose={closePanel}
      title={panel === "records" ? copy.mines.records : panel === "help" ? copy.mines.help : confirm === "reset" ? copy.common.newGame : copy.common.level}>
      {panel === "records" && <MineRecords records={data.records} initialLevel={data.level} copy={copy} locale={locale}/>}
      {panel === "help" && <div className="mine-instructions"><p>{copy.mines.desktopHelp}</p><p>{copy.mines.touchHelp}</p></div>}
      {panel === "confirm" && <>
        <p>{confirm === "reset" ? copy.common.confirmReset : copy.mines.switchConfirm}</p>
        <div className="mine-dialog-actions">
          <button type="button" data-initial-focus onClick={closePanel}>{copy.common.cancel}</button>
          <button className="arcade-primary" type="button" onClick={confirmAction}>
            {confirm === "reset" ? copy.common.newGame : confirm ? copy.levels[confirm] : copy.common.continue}
          </button>
        </div>
      </>}
    </MinePanel>}
  </article>;
}
