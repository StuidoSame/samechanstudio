"use client";

import { memo, useEffect, useId, useMemo, useState, type ReactNode } from "react";
import type { DesktopMessages } from "../../i18n/desktopMessages";
import type { Locale } from "../../i18n/types";
import { STUDIO_INFORMATION } from "../../lib/studioInformation";
import { desktopCalendarMonth, desktopDateId, nextDesktopMinute } from "./desktopHomeDate";
import "./desktop-home.css";

type LocalTime = { date: Date; timeZone: string };
type WidgetCopy = DesktopMessages["home"];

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

function DesktopWidgets({ locale, copy, children }: { locale: Locale; copy: WidgetCopy; children: ReactNode }) {
  const now = useDesktopTime();
  const year = now?.date.getFullYear();
  const month = now?.date.getMonth();
  const day = now?.date.getDate();
  const dateId = year === undefined || month === undefined || day === undefined ? undefined : desktopDateId(year, month, day);
  return (
    <>
      <DesktopClock now={now} dateId={dateId} locale={locale} label={copy.clock} />
      {children}
      <DesktopCalendar locale={locale} label={copy.calendar} year={year} month={month} today={day} />
    </>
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

export const DesktopHome = memo(function DesktopHome({ locale, copy, motto, covered }: {
  locale: Locale; copy: WidgetCopy; motto: string; covered: boolean;
}) {
  return (
    <section className="desktop-home" aria-label={copy.label} tabIndex={0} inert={covered}>
      <div className="desktop-home__layout">
        <DesktopWidgets locale={locale} copy={copy}>
          <div className="desktop-home__brand">
            <div className="desktop-home__logo-wrap">
              {/* A local, lossless WebP made from assets/branding/same-studio-orbit-master.png. */}
              <img className="desktop-home__logo" src="/assets/branding/same-studio-orbit.webp" width={720} height={687} alt="" decoding="async" fetchPriority="low" />
            </div>
            <div className="desktop-home__identity">
              <p className="desktop-home__wordmark" lang="en">{STUDIO_INFORMATION.studioName}</p>
              <p className="desktop-home__slogan">{motto}</p>
            </div>
          </div>
        </DesktopWidgets>
      </div>
    </section>
  );
});
