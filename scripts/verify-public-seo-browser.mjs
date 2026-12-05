import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import sharp from "sharp";

const args = process.argv.slice(2);
const option = (name, fallback) => args.includes(name) ? args[args.indexOf(name) + 1] : fallback;
const base = new URL(option("--url", "http://127.0.0.1:3026/"));
assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(base.hostname), "Use a loopback production preview");
const engine = option("--engine", "msedge");
assert.ok(["msedge", "chrome", "webkit"].includes(engine));
const output = resolve(option("--output", `outputs/stabilization-phase8/public-seo-${engine}.json`));
const bundled = resolve("outputs/tools/dock-playwright");
if (existsSync(resolve(bundled, "browsers"))) process.env.PLAYWRIGHT_BROWSERS_PATH ??= resolve(bundled, "browsers");
const { chromium, webkit } = await import("playwright").catch(error => {
  if (error.code !== "ERR_MODULE_NOT_FOUND") throw error;
  return import(pathToFileURL(resolve(bundled, "node_modules/playwright/index.mjs")).href);
});

const origin = "https://samestudio.kr";
const imagePath = "/assets/social/same-studio.png";
const paths = ["/", "/about/", "/support/", "/privacy/", "/terms/", "/delete-account/"];
const languages = {
  ko: ["ko-KR", "ko_KR"], en: ["en-US", "en_US"], ja: ["ja-JP", "ja_JP"],
  "zh-CN": ["zh-CN", "zh_CN"], "zh-TW": ["zh-TW", "zh_TW"],
};
const browser = await (engine === "webkit" ? webkit.launch() : chromium.launch({ channel: engine }));
const report = { engine, version: browser.version(), base: base.origin, checks: [], errors: [] };

async function check(name, action) {
  try { report.checks.push({ name, status: "PASS", details: await action() }); }
  catch (error) { report.checks.push({ name, status: "FAIL", error: error.message }); process.exitCode = 1; }
}

try {
  for (const [locale, [browserLocale, ogLocale]] of Object.entries(languages)) {
    const context = await browser.newContext({ locale: browserLocale, javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    try {
      await check(`${locale} · all six JS-disabled routes and localized crawl metadata`, async () => {
        const titles = new Set();
        const descriptions = new Set();
        const pages = [];
        for (const path of paths) {
          const response = await page.goto(new URL(path, base).href, { waitUntil: "domcontentloaded" });
          assert.equal(response.status(), 200, path);
          const title = await page.title();
          assert.ok(title.includes("SAME STUDIO"), path);
          titles.add(title);
          assert.equal(await page.locator("html").getAttribute("lang"), locale, path);
          assert.deepEqual(await page.locator('link[rel="canonical"]').evaluateAll(links => links.map(link => link.getAttribute("href"))), [origin + path], path);
          const content = selector => page.locator(`meta[${selector}]`).getAttribute("content", { timeout: 1500 });
          const description = await content('name="description"');
          assert.ok(description?.trim(), path);
          descriptions.add(description);
          assert.equal(await content('property="og:site_name"'), "SAME STUDIO", path);
          assert.ok(["website", "article"].includes(await content('property="og:type"')), path);
          assert.equal(await content('property="og:title"'), title, path);
          assert.equal(await content('property="og:description"'), description, path);
          assert.equal(await content('property="og:url"'), origin + path, path);
          assert.equal(await content('property="og:locale"'), ogLocale, path);
          assert.equal(await content('property="og:image"'), origin + imagePath, path);
          assert.equal(await content('property="og:image:width"'), "1200", path);
          assert.equal(await content('property="og:image:height"'), "630", path);
          assert.ok((await content('property="og:image:alt"'))?.includes("SAME STUDIO"), path);
          assert.equal(await content('name="twitter:card"'), "summary_large_image", path);
          assert.equal(await content('name="twitter:image"'), origin + imagePath, path);
          assert.match(await content('name="robots"'), /\bindex, follow\b/, path);
          assert.equal(await page.locator('link[hreflang]').count(), 0, path);
          const heading = page.locator("h1:visible");
          await heading.first().waitFor({ timeout: 8000 });
          assert.equal(await heading.count(), 1, path);
          if (path === "/") {
            for (const target of paths.slice(1)) assert.ok(await page.locator(`a[href="${target}"]:visible`).count(), target);
            assert.ok(await page.getByText("Mapary", { exact: true }).filter({ visible: true }).count(), "public app name visible without JavaScript");
            assert.ok(await page.locator('a[href="mailto:contact@samestudio.kr"]:visible').count(), "contact available without JavaScript");
          }
          assert.equal(await page.locator('form:has(#contact-email) :is(input,select,textarea)[name]').count(), 0, path);
          pages.push({ path, title, description, canonical: origin + path, ogLocale });
        }
        assert.equal(titles.size, paths.length, "independent titles");
        assert.equal(descriptions.size, paths.length, "independent descriptions");
        return pages;
      });
    } finally { await context.close(); }
  }

  const context = await browser.newContext({ reducedMotion: "reduce", colorScheme: "dark", viewport: { width: 1440, height: 900 } });
  try {
    const request = context.request;
    await check("robots, sitemap, and currently declared public assets", async () => {
      const assets = [];
      for (const [path, type] of [
        ["/robots.txt", /^text\/plain/], ["/sitemap.xml", /^(text|application)\/xml/],
        ["/favicon.ico", /^image\/(x-icon|vnd\.microsoft\.icon)/],
        ["/assets/favicon/orbit-v1/favicon-96x96.png", /^image\/png/],
        ["/assets/favicon/orbit-v1/apple-touch-icon.png", /^image\/png/],
        ["/assets/branding/same-studio-orbit.webp", /^image\/webp/],
        ["/fonts/rounded/nunito/latin-ba344451eab2.woff2", /^(font\/woff2|application\/font-woff2)/],
        ["/fonts/rounded/nunito/OFL.txt", /^text\/plain/],
        ["/assets/play/drums/kick-1.mp3", /^audio\/mpeg/],
        ["/assets/play/drums/CC0-1.0.txt", /^text\/plain/],
        ["/app-ads.txt", /^text\/plain/],
        ["/site.webmanifest?v=orbit-v1", /^application\/(manifest\+json|json)/],
        [imagePath, /^image\/png/],
      ]) {
        const url = new URL(path, base).href;
        const result = await request.get(url, { maxRedirects: 0 });
        assert.equal(result.status(), 200, path);
        assert.match(result.headers()["content-type"], type, path);
        const body = await result.body();
        if (path === "/robots.txt") {
          assert.match(body.toString(), /^User-agent: \*\s+Allow: \/\s+Sitemap: https:\/\/samestudio\.kr\/sitemap\.xml\s*$/);
        } else if (path === "/sitemap.xml") {
          const xml = body.toString();
          assert.match(xml, /<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);
          assert.deepEqual([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]).sort(), paths.map(path => origin + path).sort());
        } else if (path === imagePath) {
          const { width, height, format } = await sharp(body).metadata();
          assert.deepEqual([width, height, format], [1200, 630, "png"]);
          assert.ok(body.length < 200_000);
          assert.equal((await request.head(url)).status(), 200);
        }
        assets.push({ path, contentType: result.headers()["content-type"], bytes: body.length });
      }
      return assets;
    });

    await check("slash and legacy aliases preserve full query and public 404 returns noindex", async () => {
      const query = "?app=pulto&utm_source=qa&tag=a%20b";
      for (const target of paths.slice(1)) {
        const response = await request.get(new URL(target.slice(0, -1) + query, base).href, { maxRedirects: 0 });
        assert.equal(response.status(), 308, target);
        const location = new URL(response.headers().location, base);
        assert.equal(location.pathname + location.search, target + query);
      }
      for (const path of ["support", "privacy", "terms"]) {
        const response = await request.get(new URL(`/${path}.html${query}`, base).href, { maxRedirects: 0 });
        assert.equal(response.status(), 301, path);
        const location = new URL(response.headers().location, base);
        assert.equal(location.pathname + location.search, `/${path}/${query}`);
      }
      const response = await request.get(new URL("/phase-eight-confirmed-absent/", base).href, { maxRedirects: 0 });
      assert.equal(response.status(), 404);
      assert.match(await response.text(), /noindex/);
      return { slashRedirects: 5, aliases: 3, unknownStatus: response.status() };
    });

    await check("hydrated homepage has valid document links without fetching its share image", async () => {
      const page = await context.newPage();
      const resources = [];
      page.on("request", request => resources.push(request.url()));
      page.on("pageerror", error => report.errors.push(error.message));
      await page.goto(base.href, { waitUntil: "domcontentloaded" });
      await page.waitForFunction(() => document.querySelector(".desktop-home__clock time")
        && !document.documentElement.hasAttribute("data-cinematic-intro")
        && !document.querySelector(".cinematic-layer, .cinematic-desktop[inert]"), undefined, { timeout: 20_000 });
      const links = await page.locator(".desktop-menu__items a[data-document-link]").evaluateAll(nodes => nodes.map(node => node.getAttribute("href")));
      assert.deepEqual(links, ["/support/", "/privacy/", "/terms/"]);
      await page.evaluate(() => { document.documentElement.dataset.qaSameDocument = "true"; });
      await page.locator('[data-document-link="support"]').press("Enter");
      await page.locator('[data-window-id="support"][data-state="open"]').waitFor({ timeout: 10_000 });
      assert.equal(new URL(page.url()).pathname, "/support/");
      assert.equal(await page.locator("html").getAttribute("data-qa-same-document"), "true");
      assert.equal(resources.filter(url => new URL(url).pathname === imagePath).length, 0);
      return { links, shareImageRequests: 0 };
    });
    await check("document links keep the established dark menu colors at desktop and compact widths", async () => {
      const page = await context.newPage();
      await page.goto(new URL("/about/", base).href, { waitUntil: "domcontentloaded" });
      await page.waitForFunction(() => document.querySelector('[data-desktop-enhancement="ready"]') && document.documentElement.dataset.theme === "dark");
      const support = page.locator('[data-document-link="support"]');
      const readColor = locator => locator.evaluate(node => getComputedStyle(node).color);
      const menuButton = page.locator(".desktop-menu__items > button").first();
      const desktopColor = await readColor(menuButton);
      assert.equal(await readColor(support), desktopColor);
      await support.hover();
      await page.waitForFunction(() => getComputedStyle(document.querySelector('[data-document-link="support"]')).color === "rgb(214, 187, 255)");
      await page.setViewportSize({ width: 390, height: 844 });
      const toggle = page.locator(".desktop-menu__toggle");
      await toggle.click();
      assert.ok(await support.isVisible());
      const compactColor = await readColor(support);
      assert.equal(compactColor, await readColor(menuButton));
      assert.equal(compactColor, desktopColor);
      return { desktopColor, compactColor };
    });
  } finally { await context.close(); }
} finally {
  if (report.errors.length) process.exitCode = 1;
  await browser.close();
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, JSON.stringify(report, null, 2) + "\n");
  console.log(JSON.stringify({ engine, version: report.version, passed: report.checks.filter(check => check.status === "PASS").length, checks: report.checks, errors: report.errors }));
}
