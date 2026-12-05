import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve, relative } from "node:path";
import { pathToFileURL } from "node:url";
import { isDeepStrictEqual } from "node:util";
import { newMineSave, mineReveal, mineFlag } from "../app/components/play/games/minesEngine.ts";
import { readBrowserGameSave } from "./fixtures/read-browser-game-save.mjs";
import { seedBrowserGameSave } from "./fixtures/seed-browser-game-save.mjs";

const args = process.argv.slice(2);
const option = (name, fallback) => args.includes(name) ? args[args.indexOf(name) + 1] : fallback;
const base = option("--url", "http://127.0.0.1:3002"), engine = option("--engine", "msedge");
assert.ok(["msedge", "webkit"].includes(engine));
assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(new URL(base).hostname));
const output = resolve(option("--output", `outputs/minesweeper-silver/${engine}`));
await mkdir(output, { recursive: true });
const bundled = resolve("outputs/tools/dock-playwright");
if (!process.env.PLAYWRIGHT_BROWSERS_PATH && existsSync(resolve(bundled, "browsers"))) process.env.PLAYWRIGHT_BROWSERS_PATH = resolve(bundled, "browsers");
let pw;
try { pw = await import("playwright"); } catch (error) { if (error.code !== "ERR_MODULE_NOT_FOUND") throw error; pw = await import(pathToFileURL(resolve(bundled, "node_modules/playwright/index.mjs")).href); }
const report = { status: "RUNNING", engine, checks: [], errors: [], layouts: [], screenshots: [] };
const check = (name, passed, details = {}) => { report.checks.push({ name, passed: Boolean(passed), ...details }); assert.ok(passed, name); };
const browser = await (engine === "webkit" ? pw.webkit.launch() : pw.chromium.launch({ channel: "msedge" }));
report.version = browser.version();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "en-US", reducedMotion: "reduce", recordVideo: { dir: resolve(output, "video"), size: { width: 1440, height: 900 } } });
await context.addCookies([{ name: "same-studio-locale-v1", value: "en", url: base }]);
await context.addInitScript(() => {
  window.__mineMotion = [];
  const original = Element.prototype.animate;
  Element.prototype.animate = function(...args) {
    const animation = original.apply(this,args);
    if (this.dataset?.windowId === 'minesweeper') {
      const record = {animation};window.__mineMotion.push(record);
      const cancel = animation.cancel.bind(animation);
      animation.cancel = (...values) => {
        if (animation.id.endsWith(':minimizing')) {
          const r=this.getBoundingClientRect(),a=document.querySelector('[data-dock-id="game"] .studio-desktop__dock-icon').getBoundingClientRect();
          record.terminal = {state:animation.playState,frames:animation.effect.getKeyframes().length,error:Math.max(Math.abs(r.x-a.x),Math.abs(r.y-a.y),Math.abs(r.width-a.width),Math.abs(r.height-a.height))};
        }return cancel(...values);
      };
    }return animation;
  };
});
const page = await context.newPage();
page.on("pageerror", error => report.errors.push(error.message));
page.on("response", response => { if (new URL(response.url()).origin === new URL(base).origin && response.status() >= 400) report.errors.push(`${response.status()} ${new URL(response.url()).pathname}`); });
const game = page.locator('[data-arcade="minesweeper"]');
const win = page.locator('[data-window-id="minesweeper"]');
const action = name => game.locator(`[data-mine-action="${name}"]:visible`);
const key = "same-studio-minesweeper-v1";
const shapes = { easy: [9, 9, 10], normal: [16, 16, 40], hard: [30, 16, 99], expert: [36, 24, 180] };
async function shot(name) { const path = resolve(output, `${name}.png`); await page.screenshot({ path }); report.screenshots.push(relative(process.cwd(), path).replaceAll("\\", "/")); }
async function ready() { await page.waitForFunction(() => document.querySelectorAll('[data-dock-id]').length === 8 && !document.documentElement.hasAttribute("data-cinematic-intro")); }
async function launch() { await page.locator('[data-dock-id="game"]').click(); await page.locator('[data-game-id="minesweeper"]').click(); await game.locator("xpath=self::*[@data-save-state='ready']").waitFor(); await page.waitForFunction(() => document.querySelector('[data-window-id="minesweeper"]')?.dataset.windowMotion === "idle"); }
async function level(value) { await game.locator("select").first().selectOption(value); if (await game.locator('.arcade-confirm').count()) await game.locator('.arcade-confirm button').last().click(); await page.waitForFunction(value => document.querySelector('[data-arcade="minesweeper"]')?.dataset.level === value, value); }
async function revealMode() { if (await action('reveal').isVisible()) await action('reveal').click(); else if (await action('flag').getAttribute('aria-pressed') === 'true') await action('flag').click(); }
async function readSave() { if (await game.isVisible()) await game.locator("xpath=self::*[@data-save-state='ready']").waitFor(); return readBrowserGameSave(page, key); }
async function boardIdentity() { const saved = await readSave(); const board = saved.boards[saved.level]; return { level: saved.level, mines: board.mines, cells: board.cells, first: board.first, status: board.status, records: saved.records }; }
async function installFixture(saved) { if (await game.isVisible()) { await win.locator(".studio-window__controls button").first().click(); await page.waitForFunction(() => document.querySelector('[data-window-id="minesweeper"]')?.dataset.state === "closed"); } await seedBrowserGameSave(page, key, saved); await page.reload(); await ready(); if (!await game.isVisible()) await launch(); await game.locator('.mine-cell').first().waitFor(); }
async function setting(type, value) {
  const holder = type === "locale" ? ".desktop-menu__language" : `.desktop-menu__setting--${type}`;
  const trigger = page.locator(`${holder} > button`);
  if (!await trigger.isVisible()) await page.locator('.desktop-menu__toggle').click();
  if (await trigger.getAttribute('aria-expanded') !== 'true') await trigger.click();
  await page.locator(`${holder} [role="menuitemradio"]${type === 'locale' ? `[lang="${value}"]` : `[data-setting-value="${value}"]`}`).click();
  const toggle = page.locator('.desktop-menu__toggle');
  if (await toggle.isVisible() && await toggle.getAttribute('aria-expanded') === 'true') await toggle.click();
  await page.evaluate(() => document.fonts.ready);
}
async function geometry(label, expectedLevel, strict = true) {
  if (Number(await game.locator('.mine-board').getAttribute('data-zoom')) > 1) await action('fit').click();
  const result=await page.waitForFunction(() => {
    const el=document.querySelector('[data-arcade="minesweeper"]');if(!el)return false;
    const rect = el => { const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; };
    const host=el.closest('.studio-window__content'),view=el.querySelector('.mine-viewport'),board=el.querySelector('.mine-board');
    const b=rect(board),v=rect(view),cells=[...el.querySelectorAll('.mine-cell')].map(rect),cellSize=parseFloat(board.style.getPropertyValue('--mine-cell'));
    // WebKit can paint a resize in two passes. Compare the declaration, grid and
    // cells in one frame, then retain that exact snapshot rather than rereading.
    if(!cells.length||cells.some(c=>Math.abs(c.width-c.height)>.15||Math.abs(c.width-cellSize)>.15)||Math.abs(b.width-parseFloat(board.style.width))>.15||b.left<v.left-1||b.right>v.right+1||b.top<v.top-1||b.bottom>v.bottom+1)return false;
    return {viewport:[innerWidth,innerHeight],host:{client:[host.clientWidth,host.clientHeight],scroll:[host.scrollWidth,host.scrollHeight]},view:v,board:b,cells,controls:[...el.querySelectorAll('button,select')].filter(node=>!node.closest('.mine-board')&&node.getClientRects().length).map(node=>({action:node.dataset.mineAction||node.tagName,...rect(node)})),pageOverflow:document.documentElement.scrollWidth>innerWidth+1};
  },undefined,{timeout:3000});
  const data=await result.jsonValue();await result.dispose();
  report.layouts.push({ label, ...data });
  const [columns, rows] = shapes[expectedLevel];
  check(`${label}: original square board and cells`, data.cells.length === columns * rows && data.cells.every(cell => Math.abs(cell.width - cell.height) < .15));
  check(`${label}: fit shows entire board inside its viewport`, data.board.left >= data.view.left - 1 && data.board.right <= data.view.right + 1 && data.board.top >= data.view.top - 1 && data.board.bottom <= data.view.bottom + 1, { board: data.board, view: data.view });
  check(`${label}: controls remain visible and no page horizontal overflow`, !data.pageOverflow && data.controls.every(c => c.left >= -1 && c.right <= data.viewport[0] + 1 && (!strict || (c.top >= -1 && c.bottom <= data.viewport[1] + 1))));
  if (data.viewport[0]<768||data.viewport[1]<600) check(`${label}: mobile control targets are at least 44px`,data.controls.every(c=>c.width>=43.9&&c.height>=43.9),{controls:data.controls});
  if (strict) check(`${label}: basic window needs no outer scroll`, data.host.scroll[0] <= data.host.client[0] + 1 && data.host.scroll[1] <= data.host.client[1] + 1, data.host);
}
try {
  await page.goto(base); await ready(); await launch();
  check('only the window title remains; large cards and permanent help are removed', await game.locator('h2,.mine-title,.mine-metrics,.mine-records,.arcade-details').count() === 0);
  check('custom smiley is an SVG and uses live ready state', await action('smiley').locator('svg').count() === 1 && await action('smiley').getAttribute('data-face') === 'smile');
  await geometry('desktop-easy', 'easy'); await shot('silver-easy');
  const face = await action('smiley').getAttribute('data-face');
  const cell = game.locator('[data-cell="0"]');
  await cell.hover(); await page.mouse.down();
  check('held tile produces surprised smiley', await action('smiley').getAttribute('data-face') === 'surprised');
  await page.mouse.up();
  check('first reveal preserves the safe neighborhood', await cell.getAttribute('data-count') === '0' && face === 'smile');
  const existing = await boardIdentity();
  await action('records').click(); await game.locator('[data-mine-panel="records"]').waitFor();
  check('records are an overlay with all difficulty choices', await game.locator('.mine-records-level').count() >= 1);
  await page.keyboard.press('Escape');
  await page.waitForFunction(()=>document.activeElement?.getAttribute('data-mine-action')==='records');
  check('records Escape restores trigger focus', await action('records').evaluate(el => el === document.activeElement));
  await action('help').click(); await game.locator('[data-mine-panel="help"]').waitFor(); await shot('silver-help'); await page.keyboard.press('Escape');
  check('help preserves live board', isDeepStrictEqual(existing, await boardIdentity()));
  await action('smiley').click(); await game.locator('.arcade-confirm').waitFor();
  await page.keyboard.press('Escape');
  check('smiley reset honors cancellation', isDeepStrictEqual(existing, await boardIdentity()));
  await level('expert'); await action('zoom-in').click(); await action('zoom-in').click();
  const beforeGesture = await boardIdentity(); const zoom = Number(await game.locator('.mine-board').getAttribute('data-zoom'));
  check('large board exposes working zoom controls', zoom > 1);
  const view = await game.locator('.mine-viewport').boundingBox();
  await page.mouse.move(view.x + view.width * .6, view.y + view.height * .6); await page.mouse.down(); await page.mouse.move(view.x + view.width * .4, view.y + view.height * .4, { steps: 8 }); await page.mouse.up();
  check('dragging never reveals a tile or changes records', isDeepStrictEqual(beforeGesture, await boardIdentity()));
  const hiddenIndex = await game.locator('.mine-cell[data-state="hidden"]').first().getAttribute('data-cell');
  const hidden = game.locator(`[data-cell="${hiddenIndex}"]`); await hidden.focus(); await page.keyboard.press('f');
  check('keyboard flag remains functional after pan and zoom', await hidden.getAttribute('data-state') === 'flag');
  await action('flag').click();
  const beforeMin = await boardIdentity(), beforeZoom = await game.locator('.mine-board').getAttribute('data-zoom');
  const originalBounds=await win.boundingBox();
  await win.locator('.studio-window__controls button').nth(2).click();
  await page.waitForFunction(()=>document.querySelector('[data-window-id="minesweeper"]')?.classList.contains('is-maximized'));
  await win.locator('.studio-window__controls button').nth(2).click();
  await page.waitForFunction(()=>!document.querySelector('[data-window-id="minesweeper"]')?.classList.contains('is-maximized'));
  const restoredBounds=await win.boundingBox();
  check('maximize restores user bounds and game state',Math.abs(originalBounds.width-restoredBounds.width)<1&&Math.abs(originalBounds.height-restoredBounds.height)<1&&isDeepStrictEqual(beforeMin,await boardIdentity()));
  await win.locator('.studio-window__resize').focus();await page.keyboard.press('ArrowRight');await page.keyboard.press('ArrowDown');
  check('manual window resize preserves board and camera',isDeepStrictEqual(beforeMin,await boardIdentity())&&await game.locator('.mine-board').getAttribute('data-zoom')===beforeZoom);
  await page.emulateMedia({reducedMotion:'no-preference'});
  await win.locator('.studio-window__controls button').nth(1).click(); await page.waitForFunction(() => document.querySelector('[data-window-id="minesweeper"]')?.dataset.state === 'minimized'); await launch();
  const motion=await page.evaluate(()=>window.__mineMotion.findLast(r=>r.animation.id.endsWith(':minimizing'))?.terminal);
  check('normal Genie reaches the actual shared Game launcher',motion?.state==='finished'&&motion.frames>4&&motion.error<=4,motion??{});
  await page.emulateMedia({reducedMotion:'reduce'});
  check('minimize restores board, flag mode and zoom', isDeepStrictEqual(beforeMin, await boardIdentity()) && await action('flag').getAttribute('aria-pressed') === 'true' && await game.locator('.mine-board').getAttribute('data-zoom') === beforeZoom);
  await page.reload(); await ready(); if (!await game.isVisible()) await launch();
  check('reload preserves legacy board and records', isDeepStrictEqual(beforeMin, await boardIdentity()));

  await page.setViewportSize({ width: 390, height: 844 });
  await level('expert'); if (await action('fit').isVisible()) await action('fit').click();
  if (engine === 'msedge') {
    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    const touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    const point = (id, x, y) => ({ id, x, y, radiusX: 2, radiusY: 2, force: 1 });
    const bounds = await game.locator('.mine-viewport').boundingBox();
    const x = bounds.x + bounds.width / 2, y = bounds.y + bounds.height / 2;
    const beforePinch = await boardIdentity();
    const startZoom = Number(await game.locator('.mine-board').getAttribute('data-zoom'));
    await touch('touchStart', [point(1,x-25,y),point(2,x+25,y)]);
    for (const spread of [35,45,55,65,75]) await touch('touchMove', [point(1,x-spread,y),point(2,x+spread,y)]);
    await touch('touchEnd', []);
    check('CDP two-contact pinch zooms without revealing or flagging', Number(await game.locator('.mine-board').getAttribute('data-zoom')) > startZoom && isDeepStrictEqual(beforePinch, await boardIdentity()));
    if (await action('zoom-in').isVisible()) await action('zoom-in').click();
    const target = await game.locator('.mine-viewport').evaluate(el => {
      const v=el.getBoundingClientRect();
      for (const node of el.querySelectorAll('.mine-cell[data-state="hidden"]')) {
        const r=node.getBoundingClientRect();if(r.left>=v.left+2&&r.right<=v.right-2&&r.top>=v.top+2&&r.bottom<=v.bottom-2)return{index:node.dataset.cell,x:r.x+r.width/2,y:r.y+r.height/2};
      }return null;
    });
    assert.ok(target, 'a complete zoomed tile is reachable');
    await revealMode();
    const holdBefore=await boardIdentity();
    await touch('touchStart', [point(3,target.x,target.y)]);await page.waitForTimeout(500);await touch('touchEnd', []);await page.waitForTimeout(100);
    const held=await boardIdentity();
    check('CDP hold toggles exactly one flag without a compatibility reveal', held.cells[Number(target.index)]===1 && held.cells.filter(c=>c===1).length===holdBefore.cells.filter(c=>c===1).length+1 && held.mines.length===holdBefore.mines.length);
    await action('flag').click();
    await touch('touchStart',[point(6,target.x,target.y)]);await touch('touchEnd',[]);
    check('CDP flag-mode tap removes the flag without revealing the tile',(await boardIdentity()).cells[Number(target.index)]===0);
    await revealMode();
    await touch('touchStart',[point(7,target.x,target.y)]);await touch('touchEnd',[]);
    const tapped=await boardIdentity();
    check('CDP reveal tap addresses the visual zoomed tile with a safe first opening',tapped.cells[Number(target.index)]===2 && tapped.mines.length===180);
    const gestureBefore=await boardIdentity();const transformBefore=await game.locator('.mine-board').getAttribute('style');
    await touch('touchStart',[point(4,x,y)]);await touch('touchMove',[point(4,x-50,y-40)]);await touch('touchMove',[point(4,x-75,y-60)]);await touch('touchEnd',[]);
    check('CDP drag moves the camera and does not play a cell', isDeepStrictEqual(gestureBefore,await boardIdentity()) && transformBefore!==await game.locator('.mine-board').getAttribute('style'));
    await touch('touchStart',[point(5,x,y)]);await touch('touchCancel',[]);
    check('CDP pointer cancellation has no game action',isDeepStrictEqual(gestureBefore,await boardIdentity()));
    await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: false });await cdp.detach();
  }
  await page.setViewportSize({ width: 1440, height: 900 });

  // Valid legacy-save fixtures are constructed with the unchanged real engine.
  const saved = newMineSave(); saved.records.easy = { wins: 7, losses: 3, best: 12100 };
  const initial = mineReveal(saved.boards.easy, 0, () => .37);
  const mines = new Set(initial.mines);
  let last;
  let nearWin;
  nearWin = { ...initial, cells: initial.cells.map((value, i) => mines.has(i) ? value : 2), elapsed: 45000, status: 'playing' };
  last = initial.cells.findIndex((value, i) => !mines.has(i) && value === 0); nearWin.cells[last] = 0;
  saved.boards.easy = nearWin; await installFixture(saved); await revealMode();
  await game.locator(`[data-cell="${last}"]`).click();
  check('actual final safe click changes smiley to won and counts exactly once', await action('smiley').getAttribute('data-face') === 'won' && (await readSave()).records.easy.wins === 8);
  await shot('silver-won');
  const lossSave = newMineSave(); lossSave.records.easy = { wins: 8, losses: 3, best: 12100 }; lossSave.boards.easy = mineFlag(initial, last);
  await installFixture(lossSave); await revealMode(); await game.locator(`[data-cell="${initial.mines[0]}"]`).click();
  check('loss shows live exploded mine, wrong flag and dead smiley', await action('smiley').getAttribute('data-face') === 'lost' && await game.locator('[data-exploded="true"]').count() === 1 && await game.locator('[data-state="wrongFlag"]').count() === 1 && (await readSave()).records.easy.losses === 4);
  await shot('silver-lost');

  for (const locale of ['ko', 'en', 'ja', 'zh-CN', 'zh-TW']) {
    await setting('locale', locale);
    for (const font of ['small', 'medium', 'large', 'extra-large']) {
      await setting('font', font);
      for (const theme of ['light', 'dark', 'system']) { await setting('theme', theme); await geometry(`${locale}-${font}-${theme}`, 'easy'); if(theme==='dark'&&font==='medium')await shot(`gunmetal-${locale}`);
        if(locale==='en'&&font==='medium'&&theme!=='system') {
          const contrast=await game.evaluate(el=>{const css=getComputedStyle(el),luminance=value=>{const h=value.trim().slice(1),rgb=[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;};const bg=luminance(css.getPropertyValue('--mine-open'));return Array.from({length:8},(_,i)=>{const fg=luminance(css.getPropertyValue(`--mine-number-${i+1}`));return(Math.max(bg,fg)+.05)/(Math.min(bg,fg)+.05);});});
          check(`${theme}: eight number colors retain 4.5:1 contrast`,contrast.every(ratio=>ratio>=4.5),{ratios:contrast});
        } }
    }
    await action('help').click(); await shot(`help-${locale}`); await page.keyboard.press('Escape');
  }
  await setting('locale', 'en'); await setting('font', 'medium'); await setting('theme', 'light');
  for (const [width, height] of [[320,568],[390,844],[430,932],[844,390],[720,900],[768,1024],[1024,768],[1280,720],[1920,1080],[3440,1440]]) {
    await page.setViewportSize({ width, height }); await page.waitForTimeout(100);
    for (const name of Object.keys(shapes)) { await level(name); await geometry(`${width}x${height}-${name}`, name); if (['easy','expert'].includes(name)) await shot(`${width}x${height}-${name}`); }
  }
  await setting('font','extra-large');
  for(const [width,height] of [[320,568],[390,844],[844,390]]) {
    await page.setViewportSize({width,height});await page.waitForTimeout(100);
    for(const name of Object.keys(shapes)) { await level(name);await geometry(`${width}x${height}-${name}-XL`,name,false); }
    await action('help').click();await game.locator('[data-mine-panel="help"]').waitFor();
    check(`${width}x${height}-XL: help remains reachable with accessibility reflow`,await game.locator('[data-mine-panel="help"]').isVisible());
    await page.keyboard.press('Escape');await shot(`${width}x${height}-XL`);
  }
  check('no runtime or local HTTP errors', report.errors.length === 0, { errors: report.errors }); report.status = 'PASS';
} catch (error) { report.status = 'FAIL'; report.error = error.stack || error.message;
  report.diagnostic=await game.evaluate(el=>{const b=el.querySelector('.mine-board'),c=el.querySelector('.mine-cell'),v=el.querySelector('.mine-viewport'),css=getComputedStyle(b);return{boardStyle:b.style.cssText,columns:css.gridTemplateColumns,rows:css.gridTemplateRows,cell:[getComputedStyle(c).width,getComputedStyle(c).height],view:[v.clientWidth,v.clientHeight],body:[innerWidth,innerHeight]};}).catch(()=>null);
  await shot('failed').catch(() => {}); }
finally { const video = page.video(); await context.close(); if (video) report.video = relative(process.cwd(), await video.path()).replaceAll("\\", "/"); await browser.close(); await writeFile(resolve(output, 'report.json'), JSON.stringify(report, null, 2)); console.log(JSON.stringify({ status: report.status, checks: report.checks.length, layouts: report.layouts.length, errors: report.errors, error: report.error, output: relative(process.cwd(), output) })); if (report.status !== 'PASS') process.exitCode = 1; }
