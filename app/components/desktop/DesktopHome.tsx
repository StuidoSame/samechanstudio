"use client";

import { memo, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { DesktopMessages } from "../../i18n/desktopMessages";
import type { Locale } from "../../i18n/types";
import { STUDIO_INFORMATION } from "../../lib/studioInformation";
import { desktopCalendarMonth, desktopDateId, nextDesktopMinute } from "./desktopHomeDate";
import { useDesktopWidgetDrag, type WidgetOutcome } from "./useDesktopWidgetDrag";
import "./desktop-home.css";

type LocalTime = { date: Date; timeZone: string };
type WidgetCopy = DesktopMessages["home"];
type WidgetDrag = ReturnType<typeof useDesktopWidgetDrag>;
const outcomeMessage = {
  saved: "widgetSaved",
  notSaved: "widgetNotSaved",
  cancelled: "widgetCancelled",
  reset: "widgetResetDone",
  resetAll: "widgetsResetDone",
} as const;

function useDesktopTime() {
  const [now, setNow] = useState<LocalTime | null>(null);
  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      clearTimeout(timer);
      if (stopped || document.hidden) return;
      const date = new Date();
      const timeZone = new Intl.DateTimeFormat().resolvedOptions().timeZone;
      setNow(previous => previous?.timeZone === timeZone
        && Math.floor(previous.date.getTime() / 60_000) === Math.floor(date.getTime() / 60_000)
        ? previous : { date, timeZone });
      timer = setTimeout(refresh, nextDesktopMinute(Date.now()));
    };
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    window.addEventListener("pageshow", refresh);
    queueMicrotask(refresh);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("pageshow", refresh);
    };
  }, []);
  return now;
}

function DesktopClock({ now, dateId, locale, label }: { now: LocalTime | null; dateId?: string; locale: Locale; label: string }) {
  const timeZone = now?.timeZone;
  const formatters = useMemo(() => ({
    date: new Intl.DateTimeFormat(locale, { weekday: "long", month: "long", day: "numeric", calendar: "gregory", timeZone }),
    time: new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone }),
  }), [locale, timeZone]);
  return (
    <section className="desktop-home__widget desktop-home__clock" aria-label={label}>
      <time className="desktop-home__clock-date" dateTime={dateId}>{now && formatters.date.format(now.date)}</time>
      <time className="desktop-home__clock-time" dateTime={now?.date.toISOString()}>{now && formatters.time.format(now.date)}</time>
    </section>
  );
}

const DesktopCalendar = memo(function DesktopCalendar({ locale, label, year, month, today }: {
  locale: Locale; label: string; year?: number; month?: number; today?: number;
}) {
  const monthId = useId();
  const calendar = useMemo(() => year === undefined || month === undefined ? null : desktopCalendarMonth(year, month, locale), [locale, year, month]);
  return (
    <section className="desktop-home__widget desktop-home__calendar" aria-label={label} data-ready={Boolean(calendar)}>
      {calendar && (
        <table aria-labelledby={monthId}>
          <caption id={monthId} className="desktop-home__calendar-title">{calendar.monthName}</caption>
          <thead>
            <tr>{calendar.weekdays.map(weekday => <th key={weekday.weekday} scope="col" aria-label={weekday.full}>{weekday.short}</th>)}</tr>
          </thead>
          <tbody>
            {calendar.weeks.map((week, index) => <tr key={index}>
              {week.map((date, weekday) => date
                ? <td key={weekday} aria-current={date.day === today ? "date" : undefined}><time dateTime={date.dateId} aria-label={date.fullDate}>{date.label}</time></td>
                : <td key={weekday} aria-hidden="true" />)}
            </tr>)}
          </tbody>
        </table>
      )}
    </section>
  );
});

function DesktopWidgets({ locale, copy, setClockAnchor, setCalendarAnchor, setClockWidget, setCalendarWidget, clockBindings, calendarBindings, instructions, children }: {
  locale: Locale; copy: WidgetCopy; instructions: string; children: ReactNode;
} & Pick<WidgetDrag, "setClockAnchor" | "setCalendarAnchor" | "setClockWidget" | "setCalendarWidget" | "clockBindings" | "calendarBindings">) {
  const now = useDesktopTime();
  const year = now?.date.getFullYear();
  const month = now?.date.getMonth();
  const day = now?.date.getDate();
  const dateId = year === undefined || month === undefined || day === undefined ? undefined : desktopDateId(year, month, day);
  return (
    <>
      <div className="desktop-home__widget-anchor desktop-home__clock-anchor" ref={setClockAnchor}>
        <div className="desktop-home__widget-position" data-widget="clock" ref={setClockWidget}
          role="group" aria-label={copy.clock} aria-describedby={instructions} aria-keyshortcuts="Enter Space Shift+F10" {...clockBindings}>
          <div className="desktop-home__widget-lift"><DesktopClock now={now} dateId={dateId} locale={locale} label={copy.clock} /></div>
        </div>
      </div>
      {children}
      <div className="desktop-home__widget-anchor desktop-home__calendar-anchor" ref={setCalendarAnchor}>
        <div className="desktop-home__widget-position" data-widget="calendar" ref={setCalendarWidget}
          role="group" aria-label={copy.calendar} aria-describedby={instructions} aria-keyshortcuts="Enter Space Shift+F10" {...calendarBindings}>
          <div className="desktop-home__widget-lift"><DesktopCalendar locale={locale} label={copy.calendar} year={year} month={month} today={day} /></div>
        </div>
      </div>
    </>
  );
}

function WidgetActions({ menu, copy, onMove, onReset, onResetAll, onClose }: {
  menu: NonNullable<WidgetDrag["menu"]>;
  copy: WidgetCopy;
  onMove: () => void;
  onReset: () => void;
  onResetAll: () => void;
  onClose: () => void;
}) {
  const panel = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = panel.current;
    const home = element?.closest(".desktop-home");
    if (!element || !home) return;
    const place = () => {
      const area = home.getBoundingClientRect();
      element.style.maxWidth = `${Math.max(0, area.width - 12)}px`;
      element.style.maxHeight = `${Math.max(0, area.height - 12)}px`;
      const box = element.getBoundingClientRect();
      element.style.left = `${Math.max(area.left + 6, Math.min(menu.x, area.right - box.width - 6))}px`;
      element.style.top = `${Math.max(area.top + 6, Math.min(menu.y, area.bottom - box.height - 6))}px`;
    };
    place();
    // A touch release can still update native focus after the menu mounts.
    const focusFrame = requestAnimationFrame(() => element.querySelector("button")?.focus({ preventScroll: true }));
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(place) : null;
    observer?.observe(element);
    return () => { cancelAnimationFrame(focusFrame); observer?.disconnect(); };
  }, [menu]);
  return (
    <div className="desktop-home__widget-actions" data-widget-actions ref={panel} role="dialog" aria-label={copy.widgetActions}
      onKeyDown={event => {
        if (event.key === "Tab") {
          const buttons = event.currentTarget.querySelectorAll("button");
          const first = buttons[0];
          const last = buttons[buttons.length - 1];
          if (event.shiftKey && event.target === first) {
            event.preventDefault();
            last?.focus();
          } else if (!event.shiftKey && event.target === last) {
            event.preventDefault();
            first?.focus();
          }
          return;
        }
        if (event.key !== "Escape") return;
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }}>
      <button type="button" data-widget-action="move" onClick={onMove}>{copy.widgetMove}</button>
      <button type="button" data-widget-action="reset" onClick={onReset}>{copy.widgetReset}</button>
      <button type="button" data-widget-action="reset-all" onClick={onResetAll}>{copy.widgetResetAll}</button>
    </div>
  );
}

export function DesktopWallpaper() {
  const waveId = useId();
  const frontId = useId();
  return (
    <div className="studio-desktop__wallpaper desktop-home__wallpaper" aria-hidden="true">
      <svg className="desktop-home__wave" viewBox="0 0 1600 900" preserveAspectRatio="none" focusable="false">
        <defs>
          <linearGradient id={waveId} x1="0%" x2="95%" y1="5%" y2="82%">
            <stop className="desktop-home__wave-far-start" />
            <stop className="desktop-home__wave-far-end" offset="1" />
          </linearGradient>
          <linearGradient id={frontId} x1="4%" x2="92%" y1="55%" y2="32%">
            <stop className="desktop-home__wave-front-start" />
            <stop className="desktop-home__wave-front-end" offset="1" />
          </linearGradient>
        </defs>
        <path fill={`url(#${waveId})`} d="M0 508 C230 558 338 784 581 752 C944 704 1131 440 1600 485 V900 H0Z" />
        <path className="desktop-home__wave-ribbon" d="M0 780 C356 865 617 698 884 608 C1121 527 1357 580 1600 486 V569 C1352 631 1166 580 894 678 C547 803 282 929 0 835Z" />
        <path fill={`url(#${frontId})`} d="M0 817 C325 950 640 775 918 724 C1173 677 1368 743 1600 617 V900 H0Z" />
      </svg>
    </div>
  );
}

export const DesktopHome = memo(function DesktopHome({ locale, copy, motto, covered, activeWindow }: {
  locale: Locale; copy: WidgetCopy; motto: string; covered: boolean; activeWindow: string | null;
}) {
  const instructions = useId();
  const [outcome, setOutcome] = useState<{ kind: WidgetOutcome } | null>(null);
  const announce = useCallback((kind: WidgetOutcome) => setOutcome({ kind }), []);
  const { setHome, phase, menu, closeMenu, startKeyboardMove, resetWidget, resetAll, focusWidget,
    setClockAnchor, setCalendarAnchor, setClockWidget, setCalendarWidget, clockBindings, calendarBindings } = useDesktopWidgetDrag(covered, announce, activeWindow);
  return (
    <section className="desktop-home" ref={setHome} aria-label={copy.label} tabIndex={0} inert={covered}>
      <div className="desktop-home__layout">
        <DesktopWidgets locale={locale} copy={copy} instructions={instructions}
          setClockAnchor={setClockAnchor} setCalendarAnchor={setCalendarAnchor} setClockWidget={setClockWidget} setCalendarWidget={setCalendarWidget}
          clockBindings={clockBindings} calendarBindings={calendarBindings}>
          <div className="desktop-home__brand">
            <div className="desktop-home__logo-wrap">
              <img className="desktop-home__logo" src="/assets/branding/same-studio-orbit.webp"
                srcSet="/assets/display/v1/studio-orbit-240.webp 240w, /assets/display/v1/studio-orbit-480.webp 480w, /assets/branding/same-studio-orbit.webp 720w"
                sizes="(min-width: 900px) 232px, 156px" width={720} height={687} alt="" decoding="async" fetchPriority="low" />
            </div>
            <div className="desktop-home__identity">
              <p className="desktop-home__wordmark" lang="en">{STUDIO_INFORMATION.studioName}</p>
              <p className="desktop-home__slogan">{motto}</p>
            </div>
          </div>
        </DesktopWidgets>
      </div>
      <span className="desktop-sr-only" id={instructions}>{copy.widgetInstructions}</span>
      <span className="desktop-sr-only" role="status" aria-atomic="true">
        {phase?.kind === "dragging" ? (phase.keyboard ? copy.widgetMoving : null) : outcome && copy[outcomeMessage[outcome.kind]]}
      </span>
      {menu && !covered && <WidgetActions menu={menu} copy={copy}
        onMove={() => { setOutcome(null); startKeyboardMove(menu.id); }}
        onReset={() => { resetWidget(menu.id); focusWidget(menu.id); }}
        onResetAll={() => { resetAll(); focusWidget(menu.id); }}
        onClose={() => {
          closeMenu();
          if (document.activeElement?.closest("[data-widget-actions]")) focusWidget(menu.id);
        }} />}
    </section>
  );
});
