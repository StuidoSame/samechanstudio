import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { readBrowserGameSave } from './fixtures/read-browser-game-save.mjs';
const args=process.argv.slice(2);
const option=(key,fallback)=>args.includes(key)?args[args.indexOf(key)+1]:fallback;
const engine=option('--engine','msedge');
const base=option('--url','http://127.0.0.1:3002');
assert.ok(['msedge','webkit'].includes(engine));
assert.ok(['127.0.0.1','localhost','[::1]'].includes(new URL(base).hostname));
process.env.PLAYWRIGHT_BROWSERS_PATH??=resolve('outputs/tools/dock-playwright/browsers');
let playwright;
try { playwright=await import('playwright'); } catch(error) { if(error.code!=='ERR_MODULE_NOT_FOUND')throw error; playwright=await import(pathToFileURL(resolve('outputs/tools/dock-playwright/node_modules/playwright/index.mjs')).href); }
const {chromium,webkit}=playwright;
const browser=await (engine==='webkit'?webkit.launch():chromium.launch({channel:'msedge'}));
const output=resolve(option('--output',`outputs/drum-arcade/games-${engine}`));
await mkdir(output,{recursive:true});
const result={version:browser.version(),engine,checks:[],errors:[]};
const check=(name,condition,details={})=>{result.checks.push({name,passed:Boolean(condition),...details}); assert.ok(condition,name);};
const context=await browser.newContext({viewport:{width:1440,height:900},locale:'en-US',reducedMotion:'reduce'});
await context.addCookies([{name:'same-studio-locale-v1',value:'en',url:base}]);
const page=await context.newPage();
page.on('pageerror',error=>result.errors.push(error.message));
const game = id=>page.locator(`[data-arcade="${id}"]`);
async function launch(id){ await page.locator('[data-dock-id="game"]').click();await page.locator(`[data-game-id="${id}"]`).click();await game(id).waitFor(); await saved(id); }
const keys = { minesweeper: 'same-studio-minesweeper-v1', 'game-2048': 'same-studio-2048-v1', rhythm: 'same-studio-rhythm-v2' };
async function saved(id) {
  const status = id === 'rhythm' ? 'data-save-status' : 'data-save-state';
  await game(id).locator(`xpath=self::*[@${status}='ready']`).waitFor({ state: 'attached' });
  return readBrowserGameSave(page, keys[id]);
}
async function ready(){await page.waitForFunction(()=>!document.documentElement.hasAttribute('data-cinematic-intro')&&document.querySelectorAll('[data-dock-id]').length===8);}
async function shot(name){await page.screenshot({path:resolve(output,`${name}.png`)});}
async function winState(id,state){await page.locator(`[data-window-id="${id}"][data-state="${state}"]`).waitFor({state:'attached'});}
try {
  await page.goto(base); await ready();
  await launch('minesweeper');
  const mine=game('minesweeper');
  for (const [level,count] of [['easy',81],['normal',256],['hard',480],['expert',864]]) {
    await mine.locator('select').selectOption(level);
    await mine.filter({has:page.locator('.mine-cell')}).waitFor();
    check(`${level} board count`,await mine.locator('.mine-cell').count()===count);
    await shot(`mine-${level}`);
  }
  const c=mine.locator('.mine-cell').first(); await c.click();
  check('first revealed cell shows zero adjacent mines',await c.getAttribute('data-count')==='0');
  const hidden=mine.locator('.mine-cell[data-state="hidden"]').first();
  await hidden.focus(); await page.keyboard.press('f');
  check('focused keyboard flag',await hidden.count()>0&&(await page.locator('.mine-cell[data-state="flag"]').count())===1);
  const savedMines=await saved('minesweeper');
  check('expert live storage mine count',savedMines.boards.expert.mines.length===180);
  await launch('game-2048');
  const tiles=game('game-2048');
  await page.emulateMedia({reducedMotion:'no-preference'});
  await tiles.locator('.tile-board').focus();
  let transitions=0;
  for(const key of ['ArrowLeft','ArrowDown','ArrowRight','ArrowUp','KeyW','KeyA']) {
    await page.keyboard.press(key); await page.waitForTimeout(30);
    transitions+=await tiles.evaluate(el=>el.getAnimations({subtree:true}).filter(a=>a.transitionProperty==='transform'||a.id.startsWith('tile-slide:')).length);
  }
  check('actual number tiles animate their movement',transitions>0,{transitions});
  await page.emulateMedia({reducedMotion:'reduce'});
  check('number game moves from board keyboard',Number(await tiles.getAttribute('data-moves'))>0);
  await shot('tiles-play');
  const data=await saved('game-2048');
  await page.locator('[data-window-id="game-2048"] .studio-window__controls button').nth(1).click();
  await winState('game-2048','minimized'); await launch('game-2048');
  check('number game restores same saved board',isDeepStrictEqual(data,await saved('game-2048')));
  await launch('rhythm');
  const rhythm=game('rhythm'); await shot('rhythm-menu');
  check('Rhythm Pop exposes the four actual song charts',await rhythm.getAttribute('data-song')==='candy-rush'&&await rhythm.locator('.rhythm-levels button').count()===4);
  await rhythm.locator('[data-rhythm-action="next"]').click();
  check('song carousel changes actual registry selection',await rhythm.getAttribute('data-song')==='neon-drive');
  await rhythm.locator('[data-rhythm-action="previous"]').click();
  await rhythm.locator('[data-rhythm-action="records"]').click();
  await rhythm.getByRole('dialog').waitFor();await page.keyboard.press('Escape');
  check('record overlay closes without affecting other games',await rhythm.getByRole('dialog').count()===0);
  check('no runtime errors',result.errors.length===0,{errors:result.errors});
  const beforeReload={mines:await saved('minesweeper'),tiles:await saved('game-2048'),rhythm:await saved('rhythm')};
  await page.reload();await ready();await launch('minesweeper');
  const afterMine=await saved('minesweeper');
  check('reload restores exact mine positions and flags',JSON.stringify(afterMine.boards.expert.mines)===JSON.stringify(beforeReload.mines.boards.expert.mines)&&JSON.stringify(afterMine.boards.expert.cells)===JSON.stringify(beforeReload.mines.boards.expert.cells));
  await launch('game-2048');
  const restoredTiles=await saved('game-2048');
  check('reload restores exact number board and score',isDeepStrictEqual(beforeReload.tiles,restoredTiles),{before:beforeReload.tiles,after:restoredTiles});
  await launch('rhythm');
  if(beforeReload.rhythm){const restored=await saved('rhythm');check('reload preserves song selection and versioned Rhythm records',restored.songId===beforeReload.rhythm.songId&&isDeepStrictEqual(restored.records,beforeReload.rhythm.records));}
  result.status='PASS';
} catch(error) {
  result.status='FAIL'; result.error=String(error);
  await shot('failed');
} finally {
  await browser.close(); await writeFile(resolve(output,'report.json'),JSON.stringify(result,null,2));
  console.log(JSON.stringify(result)); if(result.status!=='PASS')process.exitCode=1;
}
