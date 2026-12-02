import type { Locale } from "../../i18n/types";

const FIRST_WEEKDAY: Record<Locale, number> = { ko: 0, en: 0, ja: 0, "zh-CN": 1, "zh-TW": 0 };
const MINUTE_MS = 60_000;

export function nextDesktopMinute(timestamp: number) {
  return MINUTE_MS - timestamp % MINUTE_MS;
}

export function desktopFirstWeekday(locale: Locale) {
  const region = new Intl.Locale(locale) as Intl.Locale & {
    getWeekInfo?: () => { firstDay: number };
    weekInfo?: { firstDay: number };
  };
  const firstDay = region.getWeekInfo?.().firstDay ?? region.weekInfo?.firstDay;
  return firstDay === undefined ? FIRST_WEEKDAY[locale] : firstDay % 7;
}

function civilDate(year: number, month: number, day: number) {
  const date = new Date(0);
  date.setUTCFullYear(year, month, day);
  return date;
}

export function desktopDateId(year: number, month: number, day: number) {
  return `${String(year).padStart(4, "0")}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function desktopCalendarMonth(year: number, month: number, locale: Locale) {
  const firstDate = civilDate(year, month, 1);
  const firstWeekday = desktopFirstWeekday(locale);
  const offset = (firstDate.getUTCDay() - firstWeekday + 7) % 7;
  const days = civilDate(year, month + 1, 0).getUTCDate();
  const number = new Intl.NumberFormat(locale);
  // Both Chinese locales use single-character calendar headers. Keep the
  // full weekday separately for speech and accessible names.
  const weekday = new Intl.DateTimeFormat(locale, { weekday: locale.startsWith("zh") ? "narrow" : "short", timeZone: "UTC" });
  const fullWeekday = new Intl.DateTimeFormat(locale, { weekday: "long", timeZone: "UTC" });
  const monthName = new Intl.DateTimeFormat(locale, { year: "numeric", month: "long", calendar: "gregory", timeZone: "UTC" });
  const fullDate = new Intl.DateTimeFormat(locale, { dateStyle: "full", calendar: "gregory", timeZone: "UTC" });
  return {
    monthName: monthName.format(firstDate),
    weekdays: Array.from({ length: 7 }, (_, index) => {
      // January 7, 2024 was a Sunday. UTC keeps civil-day math independent of DST.
      const date = civilDate(2024, 0, 7 + (firstWeekday + index) % 7);
      return { weekday: date.getUTCDay(), short: weekday.format(date), full: fullWeekday.format(date) };
    }),
    weeks: Array.from({ length: Math.ceil((offset + days) / 7) }, (_, week) =>
      Array.from({ length: 7 }, (_, index) => {
        const day = week * 7 + index - offset + 1;
        if (day < 1 || day > days) return null;
        return {
          day,
          label: number.format(day),
          dateId: desktopDateId(year, month, day),
          fullDate: fullDate.format(civilDate(year, month, day)),
        };
      })
    ),
  };
}
