import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { getDesktopMessages } from "../app/i18n/desktopMessages.ts";
import { STUDIO_INFORMATION as studio } from "../app/lib/studioInformation.ts";

const option = (name, defaultValue) => {
  const index = process.argv.indexOf(name);
  return index === -1 ? defaultValue : process.argv[index + 1];
};
const url = new URL(option("--url", "http://127.0.0.1:3013"));
assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(url.hostname));
const engine = option("--engine", "msedge");
assert.ok(["msedge", "webkit"].includes(engine));
const output = resolve(option("--output", "outputs/about-window/" + engine));
await mkdir(output, { recursive: true });
const bundledBrowsers = resolve("outputs/tools/dock-playwright/browsers");
if (!process.env.PLAYWRIGHT_BROWSERS_PATH && existsSync(bundledBrowsers)) process.env.PLAYWRIGHT_BROWSERS_PATH = bundledBrowsers;
const playwright = await import("playwright").catch(error => {
  if (error.code !== "ERR_MODULE_NOT_FOUND") throw error;
  return import(pathToFileURL(resolve("outputs/tools/dock-playwright/node_modules/playwright/index.mjs")).href);
});
const browser = engine === "msedge" ? await playwright.chromium.launch({ channel: "msedge" }) : await playwright.webkit.launch();
const report = { engine, browserVersion: browser.version(), url: url.origin, checks: [], viewports: [], pageErrors: [], status: "FAIL" };
const contextOptions = { viewport: { width: 1440, height: 900 }, locale: "en-US", reducedMotion: "no-preference" };
const publicRows = [
  studio.legalBusinessName, [studio.representative, studio.representativeRomanization].filter(Boolean).join(" "),
  studio.registrationNumber, studio.businessType, studio.establishedDate, studio.businessAddress,
  studio.mailOrderRegistrationNumber, studio.email, studio.website,
].filter(Boolean);

try {
  const context = await browser.newContext(contextOptions);
  const page = await context.newPage();
  page.on("pageerror", error => report.pageErrors.push(error.name + ": " + error.message));
  await page.addInitScript(() => {
    window.aboutSawIntro = false;
    new MutationObserver(() => {
      window.aboutSawIntro ||= document.documentElement?.hasAttribute("data-cinematic-intro");
    }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-cinematic-intro"] });
  });
  const response = await page.goto(new URL("/about", url).href);
  assert.equal(response.status(), 200);
  const about = page.locator('[data-window-id="about"]');
  const panel = about.locator(".desktop-about");
  const dock = page.locator('[data-dock-id="about"]');
  const control = index => about.locator(".studio-window__controls button").nth(index);
  const waitPhase = phase => page.waitForFunction(expected => {
    const about = document.querySelector('[data-window-id="about"]');
    return about?.dataset.windowMotion === expected;
  }, phase);
  const waitState = (state, maximized = false) => page.waitForFunction(([expected, max]) => {
    const about = document.querySelector('[data-window-id="about"]');
    return about?.dataset.state === expected && about.dataset.windowMotion === "idle" && about.classList.contains("is-maximized") === max;
  }, [state, maximized]);
  await about.waitFor({ state: "visible" });
  await waitState("open");
  assert.equal(new URL(page.url()).pathname, "/about/");
  assert.equal(await page.evaluate(() => window.aboutSawIntro), false);
  assert.equal(await about.count(), 1);
  assert.deepEqual(await page.locator("[data-dock-id]").evaluateAll(items => items.map(item => item.dataset.dockId)), ["mapary", "pulto", "zestoc", "drum", "game", "apps", "about", "contact"]);
  assert.equal(await panel.locator("img").getAttribute("src"), studio.logoPath);
  assert.ok(await panel.locator("img").evaluate(img => {
    const image = img.getBoundingClientRect(), header = img.parentElement.getBoundingClientRect();
    return Math.abs(image.left + image.width / 2 - header.left - header.width / 2) < 1;
  }), "official logo is horizontally centered");
  assert.equal(await panel.locator('a[href="' + studio.githubUrl + '"]').count(), 1);
  assert.deepEqual(await panel.locator(".desktop-about__row dd > span").allTextContents(), publicRows);
  report.checks.push("canonical direct route skips intro, reuses unique Dock/window and shows only published values");

  await control(0).click();
  await waitPhase("closing");
  await waitState("closed");
  await page.waitForURL(url.origin + "/");
  await dock.click();
  await waitPhase("opening");
  await waitState("open");
  assert.equal(await page.evaluate(() => window.aboutSawIntro), false);
  const bounds = await about.boundingBox();
  await control(1).click();
  await waitPhase("minimizing");
  const motion = await about.evaluate(element => {
    const entry = element.getAnimations().find(animation => animation.id === "native-window:about:minimizing");
    return { hidden: element.hidden, inert: element.inert, duration: entry?.effect?.getTiming().duration, curve: entry?.effect?.getKeyframes().some(frame => frame.clipPath?.startsWith("polygon")) };
  });
  assert.deepEqual(motion, { hidden: false, inert: true, duration: 560, curve: true });
  await waitState("minimized");
  await dock.click();
  await waitPhase("restoring");
  await waitState("open");
  assert.deepEqual(await about.boundingBox(), bounds);
  await control(2).click();
  await waitState("open", true);
  await control(2).click();
  await waitState("open");
  assert.deepEqual(await about.boundingBox(), bounds);
  report.checks.push("close, Dock open, Genie minimize, restore bounds, and maximize/restore");

  const officialLinks = panel.locator(".desktop-about__links");
  const contact = page.locator('[data-window-id="contact"]');
  await officialLinks.getByRole("button").click();
  await contact.waitFor({ state: "visible" });
  await contact.locator('textarea[name="message"]').fill("Local About QA draft");
  await dock.click();
  await officialLinks.getByRole("button").click();
  assert.equal(await contact.locator('textarea[name="message"]').inputValue(), "Local About QA draft");
  await contact.locator(".studio-window__controls button").first().click();
  await contact.waitFor({ state: "hidden" });
  await dock.click();
  report.checks.push("Contact focuses the existing window and retains its draft");

  if (engine === "msedge") {
    await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: url.origin });
    const buttons = panel.locator(".desktop-about__row button");
    for (const [index, value] of [studio.registrationNumber, studio.email, studio.website].filter(Boolean).entries()) {
      await buttons.nth(index).click();
      await page.waitForFunction(expected => document.querySelector('[data-window-id="about"] [role="status"]')?.textContent === expected, getDesktopMessages("en").about.copied);
      assert.equal(await page.evaluate(() => navigator.clipboard.readText()), value);
    }
    report.checks.push("real clipboard copies registration number, email, and website");
  }
  await page.evaluate(() => {
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: () => Promise.reject(new DOMException("Denied", "NotAllowedError")) } });
  });
  await panel.locator(".desktop-about__row button").first().click();
  await page.waitForFunction(expected => document.querySelector('[data-window-id="about"] [role="status"]')?.textContent === expected, getDesktopMessages("en").about.copyFailed);
  report.checks.push("clipboard rejection announces a visible failure");

  const selectSetting = async (setting, value) => {
    const root = page.locator(".desktop-menu__setting--" + setting);
    await root.locator(":scope > button").click();
    await root.locator('[data-setting-value="' + value + '"]').click();
  };
  const languageOptions = page.locator(".desktop-menu__languages[role='menu']");
  for (const locale of ["ko", "en", "ja", "zh-CN", "zh-TW"]) {
    await page.locator(".desktop-menu__language > button").click();
    await languageOptions.locator('button[lang="' + locale + '"]').click();
    await panel.getByRole("heading", { name: getDesktopMessages(locale).about.business }).waitFor();
    assert.equal(await page.locator("html").getAttribute("lang"), locale);
  }
  const fonts = [];
  for (const size of ["small", "medium", "large", "extra-large"]) {
    await selectSetting("font", size);
    fonts.push(await panel.locator(".desktop-about__row").first().evaluate(el => parseFloat(getComputedStyle(el).fontSize)));
  }
  assert.ok(fonts.every((font, index) => index === 0 || font > fonts[index - 1]));
  const themes = [];
  for (const theme of ["light", "dark", "system"]) {
    await selectSetting("theme", theme);
    assert.equal(await page.locator("html").getAttribute("data-theme-preference"), theme);
    themes.push(await panel.locator(".desktop-about__card").evaluate(el => getComputedStyle(el).backgroundColor));
  }
  assert.notEqual(themes[0], themes[1]);
  report.checks.push("five live locales, four increasing font sizes, and Light/Dark/System");

  for (const [width, height] of [[320, 568], [390, 844], [720, 900], [768, 1024], [844, 390], [1280, 720], [3440, 1440]]) {
    await page.setViewportSize({ width, height });
    await waitState("open");
    await page.waitForFunction(() => {
      const section = document.querySelector('[data-window-id="about"]');
      const bounds = section.getBoundingClientRect();
      return bounds.right <= innerWidth + 1 && bounds.bottom <= innerHeight + 1;
    });
    const layout = await about.evaluate(el => {
      const content = el.querySelector(".studio-window__content");
      const row = content.querySelector(".desktop-about__row");
      return { scrollWidth: content.scrollWidth, clientWidth: content.clientWidth, columns: getComputedStyle(row).gridTemplateColumns, dockFits: [...document.querySelectorAll("[data-dock-id]")].every(item => { const b = item.getBoundingClientRect(); return b.left >= -1 && b.right <= innerWidth + 1; }) };
    });
    assert.ok(layout.scrollWidth <= layout.clientWidth + 1);
    assert.ok(layout.dockFits);
    if (width <= 390) assert.equal(layout.columns.split(" ").length, 1);
    report.viewports.push({ width, height, ...layout });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await about.locator(".studio-window__content").evaluate(el => { el.scrollTop = 0; });
  await page.screenshot({ path: resolve(output, "about-mobile.png") });
  await page.setViewportSize(contextOptions.viewport);
  await page.screenshot({ path: resolve(output, "about-desktop.png") });
  await context.close();
  report.checks.push("seven CSS viewport samples keep rows and all eight Dock icons reachable");

  const fallbackContext = await browser.newContext({ ...contextOptions, javaScriptEnabled: false });
  const fallbackPage = await fallbackContext.newPage();
  const fallback = await fallbackPage.goto(new URL("/about/", url).href);
  assert.equal(fallback.status(), 200);
  const fallbackPanel = fallbackPage.locator(".desktop-about").filter({ visible: true });
  assert.equal(await fallbackPanel.count(), 1);
  assert.deepEqual(await fallbackPanel.locator(".desktop-about__row dd > span").allTextContents(), publicRows);
  assert.equal(await fallbackPanel.locator(".desktop-about__row button").count(), 0);
  assert.equal(await fallbackPanel.locator('a[href="' + studio.githubUrl + '"]').count(), 1);
  await fallbackContext.close();
  report.checks.push("no-JavaScript HTML retains public business data and links");

  const touchContext = await browser.newContext({ ...contextOptions, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const touchPage = await touchContext.newPage();
  await touchPage.goto(new URL("/about/", url).href);
  const touchWindow = touchPage.locator('[data-window-id="about"]');
  await touchWindow.locator(".studio-window__minimize").tap();
  await touchPage.locator('[data-window-id="about"][data-state="minimized"]').waitFor({ state: "attached" });
  await touchPage.locator('[data-dock-id="about"]').tap();
  await touchPage.locator('[data-window-id="about"][data-state="open"][data-window-motion="idle"]').waitFor({ state: "visible" });
  assert.ok(await touchPage.evaluate(() => matchMedia("(any-pointer: coarse)").matches));
  const copyHeight = await touchWindow.locator(".desktop-about__row button").first().evaluate(button => button.getBoundingClientRect().height);
  assert.ok(copyHeight >= 44);
  await touchContext.close();
  report.checks.push("compact touch emulation toggles About and keeps a 44px copy target");
  assert.deepEqual(report.pageErrors, []);
  report.status = "PASS";
} catch (error) {
  report.error = String(error.stack ?? error);
  throw error;
} finally {
  await browser.close();
  await writeFile(resolve(output, "report.json"), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ status: report.status, engine, checks: report.checks.length, viewports: report.viewports.length, pageErrors: report.pageErrors.length }));
}
