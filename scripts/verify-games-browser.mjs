import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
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
async function launch(id){ await page.locator('[data-dock-id="game"]').click();await page.locator(`[data-game-id="${id}"]`).click();await game(id).waitFor(); }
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
  const savedMines=await page.evaluate(()=>JSON.parse(localStorage.getItem('same-studio-minesweeper-v1')));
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
  const data=await page.evaluate(()=>localStorage.getItem('same-studio-2048-v1'));
  await page.locator('[data-window-id="game-2048"] .studio-window__controls button').nth(1).click();
  await winState('game-2048','minimized'); await launch('game-2048');
  check('number game restores same saved board',data===await page.evaluate(()=>localStorage.getItem('same-studio-2048-v1')));
  await launch('rhythm');
  const rhythm=game('rhythm'); await shot('rhythm-menu');
  result.audioAvailable=await page.evaluate(()=>Boolean(window.AudioContext||window.webkitAudioContext));
  if(!result.audioAvailable){
    await rhythm.locator('.rhythm-play').click();
    await rhythm.locator('.rhythm-error').waitFor();
    check('missing audio capability is reported without fake gameplay',await rhythm.getAttribute('data-phase')==='menu');
    await shot('rhythm-audio-unavailable');
  }else{
  await rhythm.locator('.rhythm-play').click();
  await rhythm.locator('.rhythm-countdown').waitFor();
  check('launch countdown',await rhythm.getAttribute('data-phase')==='countdown');
  await page.waitForFunction(()=>document.querySelector('[data-arcade="rhythm"]')?.getAttribute('data-phase')==='playing');
  const input=await page.evaluate(()=>new Promise(resolve=>{
    const start=performance.now(); let minimum=Infinity;
    function next(){
      const note=document.querySelector('.rhythm-note[data-note="0"]'); const line=document.querySelector('.rhythm-line');
      if(note&&line){ const n=note.getBoundingClientRect(); const l=line.getBoundingClientRect(); const error=n.top+n.height/2-l.top;
        minimum=Math.min(minimum,Math.abs(error));
        if(error>=-2&&error<8){
          const board=document.querySelector('.rhythm-board');
          board.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyD',key:'d',bubbles:true,cancelable:true}));
          board.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyD',key:'d',bubbles:true,cancelable:true}));
          resolve({screenError:error}); return;
        }
      }
      if(performance.now()-start>6500){resolve({screenError:null,minimum});return;}
      requestAnimationFrame(next);
    }
    next();
  }));
  await page.waitForFunction(()=>Number(document.querySelector('[data-arcade="rhythm"]')?.getAttribute('data-score'))>0,{},{timeout:3000});
  check('visually timed input scores through actual AudioContext',Number(await rhythm.getAttribute('data-score'))>0,input);
  await shot('rhythm-gameplay');
  await page.keyboard.press('Escape');
  await rhythm.locator('.rhythm-pause').waitFor();
  check('Escape pauses song and match',await rhythm.getAttribute('data-phase')==='paused');
  const score=Number(await rhythm.getAttribute('data-score'));
  await page.waitForTimeout(600);
  await rhythm.getByRole('button',{name:'Resume',exact:true}).click();
  await rhythm.locator('.rhythm-countdown').waitFor();
  check('explicit resume preserves score',Number(await rhythm.getAttribute('data-score'))===score);
  await page.waitForFunction(()=>document.querySelector('[data-arcade="rhythm"]')?.getAttribute('data-phase')==='playing');
  await page.locator('[data-window-id="rhythm"] .studio-window__controls button').nth(1).click();
  await winState('rhythm','minimized'); await launch('rhythm');
  check('Rhythm restore stays paused',await rhythm.getAttribute('data-phase')==='paused');
  await rhythm.getByRole('button',{name:'Resume',exact:true}).click();
  await rhythm.locator('.rhythm-results').waitFor({timeout:45000});
  const counts=await rhythm.locator('.rhythm-breakdown dd').allTextContents();
  check('all note outcomes are counted exactly once',counts.map(Number).reduce((a,b)=>a+b,0)===52,{counts});
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('same-studio-rhythm-v1')));
  check('difficulty record uses true score',saved.records.easy.plays===1&&saved.records.easy.points===score,saved.records.easy);
  await shot('rhythm-results');
  if(args.includes('--all-charts')) for(const [index,level,total] of [[1,'normal',141],[2,'hard',241],[3,'expert',450]]) {
    await rhythm.locator('.rhythm-results .arcade-actions button').last().click();
    await rhythm.locator('.rhythm-levels button').nth(index).click();
    await rhythm.locator('.rhythm-play').click();
    await page.waitForFunction(()=>document.querySelector('[data-arcade="rhythm"]')?.dataset.phase==='playing');
    const timed=await page.evaluate(()=>new Promise(resolve=>{
      const processed=new Set(),errors=[];const started=performance.now();
      const keys=['KeyD','KeyF','KeyJ','KeyK'];
      function frame(){
        const root=document.querySelector('[data-arcade="rhythm"]');
        if(root?.dataset.phase==='results'){resolve({inputs:processed.size,maxScreenError:Math.max(0,...errors)});return;}
        const line=document.querySelector('.rhythm-line')?.getBoundingClientRect();
        const board=document.querySelector('.rhythm-board');
        if(line&&board)for(const note of document.querySelectorAll('.rhythm-note')){
          if(processed.has(note.dataset.note))continue;
          const rect=note.getBoundingClientRect(),delta=rect.top+rect.height/2-line.top;
          if(delta>=-2&&delta<10){processed.add(note.dataset.note);errors.push(Math.abs(delta));const code=keys[Number(note.dataset.lane)];
            board.dispatchEvent(new KeyboardEvent('keydown',{code,key:code.slice(3).toLowerCase(),bubbles:true,cancelable:true}));
            board.dispatchEvent(new KeyboardEvent('keyup',{code,key:code.slice(3).toLowerCase(),bubbles:true,cancelable:true}));}
        }
        if(performance.now()-started>42000){resolve({timeout:true,inputs:processed.size});return;}
        requestAnimationFrame(frame);
      }frame();
    }));
    await rhythm.locator('.rhythm-results').waitFor({timeout:3000});
    const counts=(await rhythm.locator('.rhythm-breakdown dd').allTextContents()).map(Number);
    check(`${level}: full authored chart reaches true result`,!timed.timeout&&counts.reduce((a,b)=>a+b,0)===total&&Number(await rhythm.getAttribute('data-score'))>0,{total,counts,...timed});
    await shot(`rhythm-results-${level}`);
  }
  }
  check('no runtime errors',result.errors.length===0,{errors:result.errors});
  const beforeReload=await page.evaluate(()=>({mines:JSON.parse(localStorage.getItem('same-studio-minesweeper-v1')),tiles:localStorage.getItem('same-studio-2048-v1'),rhythm:JSON.parse(localStorage.getItem('same-studio-rhythm-v1'))}));
  await page.reload();await ready();await launch('minesweeper');
  const afterMine=await page.evaluate(()=>JSON.parse(localStorage.getItem('same-studio-minesweeper-v1')));
  check('reload restores exact mine positions and flags',JSON.stringify(afterMine.boards.expert.mines)===JSON.stringify(beforeReload.mines.boards.expert.mines)&&JSON.stringify(afterMine.boards.expert.cells)===JSON.stringify(beforeReload.mines.boards.expert.cells));
  await launch('game-2048');
  const restoredTiles=await page.evaluate(()=>JSON.parse(localStorage.getItem('same-studio-2048-v1')));
  check('reload restores exact number board and score',isDeepStrictEqual(JSON.parse(beforeReload.tiles),restoredTiles),{before:JSON.parse(beforeReload.tiles),after:restoredTiles});
  await launch('rhythm');
  if(beforeReload.rhythm){const value=await game('rhythm').locator('.rhythm-records dd').first().innerText();check('reload exposes true validated rhythm best',Number(value.replace(/[^\d]/g,''))===beforeReload.rhythm.records[beforeReload.rhythm.level].points);}
  result.status='PASS';
} catch(error) {
  result.status='FAIL'; result.error=String(error);
  await shot('failed');
} finally {
  await browser.close(); await writeFile(resolve(output,'report.json'),JSON.stringify(result,null,2));
  console.log(JSON.stringify(result)); if(result.status!=='PASS')process.exitCode=1;
}
