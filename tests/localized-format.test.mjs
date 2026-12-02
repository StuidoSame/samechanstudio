import assert from "node:assert/strict";
import test from "node:test";
import { spawnSync } from "node:child_process";
import { formatContentLanguage, formatSourceDate } from "../app/i18n/formatters.ts";

test("store calendar dates stay on the source day across host timezones", () => {
  const program = `import { formatSourceDate } from './app/i18n/formatters.ts'; console.log(JSON.stringify(['2026-09-30T19:49:35Z','2026-11-11T02:29:01Z','2026-07-28'].map(value => formatSourceDate(value,'en'))));`;
  for (const zone of ["UTC", "America/Los_Angeles", "Asia/Tokyo"]) {
    const result = spawnSync(process.execPath, ["--experimental-strip-types", "--input-type=module", "-e", program], { cwd: new URL("..", import.meta.url), env: { ...process.env, TZ: zone }, encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(JSON.parse(result.stdout), ["Sep 30, 2026", "Nov 11, 2026", "Jul 28, 2026"], zone);
  }
});

test("all five locales format dates without changing raw invalid source values", () => {
  for (const locale of ["ko", "en", "ja", "zh-CN", "zh-TW"]) {
    assert.equal(formatSourceDate("2026-07-28", locale), new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" }).format(new Date("2026-07-28T00:00:00Z")));
    for (const value of ["2026.07.28", "2026-02-30", "unknown", ""]) assert.equal(formatSourceDate(value, locale), value);
  }
});

test("content language names describe Chinese scripts and follow the interface locale", () => {
  assert.match(formatContentLanguage("zh-CN", "en"), /Simplified/);
  assert.match(formatContentLanguage("zh-TW", "en"), /Traditional/);
  assert.match(formatContentLanguage("ko", "ja"), /韓国/);
  assert.notEqual(formatContentLanguage("ja", "en"), formatContentLanguage("ja", "ko"));
});
