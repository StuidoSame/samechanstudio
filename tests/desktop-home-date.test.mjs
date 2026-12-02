import assert from "node:assert/strict";
import test from "node:test";
import { desktopCalendarMonth, desktopDateId, desktopFirstWeekday, nextDesktopMinute } from "../app/components/desktop/desktopHomeDate.ts";

const days = model => model.weeks.flat().filter(Boolean);

test("clock scheduling realigns to the next wall-clock minute after delayed ticks", () => {
  const midnight = Date.UTC(2028, 2, 1);
  assert.equal(nextDesktopMinute(midnight - 30_000), 30_000);
  assert.equal(nextDesktopMinute(midnight - 1), 1);
  assert.equal(nextDesktopMinute(midnight), 60_000);
  assert.equal(nextDesktopMinute(midnight + 1250), 58_750);
});

test("the calendar handles leap centuries and December and January rollovers", () => {
  for (const [year, count] of [[2027, 28], [2028, 29], [2100, 28], [2000, 29]]) {
    const february = days(desktopCalendarMonth(year, 1, "en"));
    assert.equal(february.length, count);
    assert.equal(february.at(-1).dateId, desktopDateId(year, 1, count));
  }
  assert.equal(days(desktopCalendarMonth(2026, 11, "ko")).at(-1).dateId, "2026-12-31");
  assert.equal(days(desktopCalendarMonth(2027, 0, "ko"))[0].dateId, "2027-01-01");
});

test("the same civil month respects each locale's first weekday", () => {
  for (const [locale, firstDay] of [["en", 0], ["ko", 0], ["ja", 0], ["zh-CN", 1], ["zh-TW", 0]]) {
    const month = desktopCalendarMonth(2026, 11, locale);
    assert.equal(desktopFirstWeekday(locale), firstDay);
    assert.equal(month.weekdays[0].weekday, firstDay);
    assert.equal(month.weeks[0].findIndex(Boolean), 2 - firstDay);
    assert.equal(days(month).length, 31);
  }
  assert.equal(desktopCalendarMonth(2026, 7, "ko").weeks.length, 6);
});
