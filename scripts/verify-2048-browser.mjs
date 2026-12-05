import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve, relative } from "node:path";
import { pathToFileURL } from "node:url";
import { isDeepStrictEqual } from "node:util";
import { shiftTiles, validateTileSave } from "../app/components/play/games/tileEngine.ts";
import { readBrowserGameSave } from "./fixtures/read-browser-game-save.mjs";
import { seedBrowserGameSave } from "./fixtures/seed-browser-game-save.mjs";

const args=process.argv.slice(2),option=(name,fallback)=>args.includes(name)?args[args.indexOf(name)+1]:fallback;
const base=option('--url','http://127.0.0.1:3002'),engine=option('--engine','msedge');
assert.ok(['msedge','webkit','chrome'].includes(engine));assert.ok(['localhost','127.0.0.1','[::1]'].includes(new URL(base).hostname));
const output=resolve(option('--output',`outputs/2048-cozy/${engine}`));await mkdir(output,{recursive:true});
const bundled=resolve('outputs/tools/dock-playwright');if(!process.env.PLAYWRIGHT_BROWSERS_PATH&&existsSync(resolve(bundled,'browsers')))process.env.PLAYWRIGHT_BROWSERS_PATH=resolve(bundled,'browsers');
let pw;try{pw=await import('playwright');}catch(error){if(error.code!=='ERR_MODULE_NOT_FOUND')throw error;pw=await import(pathToFileURL(resolve(bundled,'node_modules/playwright/index.mjs')).href);}
const report={status:'RUNNING',engine,videoEnabled:!args.includes('--no-video'),checks:[],errors:[],layouts:[],screenshots:[],captures:[],rapid:[]};
const check=(name,passed,details={})=>{report.checks.push({name,passed:Boolean(passed),...details});assert.ok(passed,name);};
const browser=await(engine==='webkit'?pw.webkit.launch():pw.chromium.launch({channel:engine}));report.version=browser.version();
const baseline=await browser.newContext();const blank=await baseline.newPage();report.systemReduced=await blank.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches);await baseline.close();
const context=await browser.newContext({viewport:{width:1440,height:900},locale:'en-US',reducedMotion:'no-preference',recordVideo:args.includes('--no-video')?undefined:{dir:resolve(output,'video'),size:{width:1440,height:900}}});
await context.addCookies([{name:'same-studio-locale-v1',value:'en',url:base}]);
const key='same-studio-2048-v1';
const simple={version:1,tiles:[{id:1,cell:0,value:2},{id:2,cell:3,value:2}],nextId:3,score:0,best:0,moves:0,continued:false};
await context.addInitScript(({key,simple})=>{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(simple));},{key,simple});
const page=await context.newPage();page.on('pageerror',error=>report.errors.push(error.message));page.on('response',r=>{if(new URL(r.url()).origin===new URL(base).origin&&r.status()>=400)report.errors.push(`${r.status()} ${new URL(r.url()).pathname}`);});
const game=page.locator('[data-arcade="game-2048"]'),win=page.locator('[data-window-id="game-2048"]');
const action=name=>game.locator(`[data-tile-action="${name}"]:visible`);
const canonical=state=>({...state,tiles:[...state.tiles].sort((a,b)=>a.id-b.id)});
async function saved(){await game.locator("xpath=self::*[@data-save-state='ready']").waitFor({state:'attached'});return readBrowserGameSave(page,key);}
async function ready(){await page.waitForFunction(()=>document.querySelectorAll('[data-dock-id]').length===8&&!document.documentElement.hasAttribute('data-cinematic-intro'));await page.evaluate(()=>document.fonts.ready);}
async function launch(){await page.locator('[data-dock-id="game"]').click();await page.locator('[data-game-id="game-2048"]').click();await game.waitFor();await page.waitForFunction(()=>document.querySelector('[data-window-id="game-2048"]')?.dataset.windowMotion==='idle');await saved();}
async function idle(){await page.waitForFunction(()=>{const g=document.querySelector('[data-arcade="game-2048"]');return g?.dataset.motion==='idle'&&Number(g.dataset.pending||0)===0;},undefined,{timeout:5000});}
async function shot(name){const path=resolve(output,`${name}.png`);await page.screenshot({path});report.screenshots.push(relative(process.cwd(),path).replaceAll('\\','/'));}
async function fixture(value){assert.ok(validateTileSave(value),'QA fixture respects legacy save schema');if(await game.isVisible()){await saved();await win.locator('.studio-window__controls button').first().click();await page.waitForFunction(()=>document.querySelector('[data-window-id="game-2048"]')?.dataset.state==='closed');}await seedBrowserGameSave(page,key,value);await launch();await idle();}
async function matchesSaved(label){await idle();const logical=await saved();const visual=await game.locator('.tile-piece:not([data-retired="true"])').evaluateAll(nodes=>nodes.map(el=>({id:Number(el.dataset.tileId),value:Number(el.dataset.tileValue),cell:Number(el.dataset.coordinate)})).sort((a,b)=>a.id-b.id));check(label,isDeepStrictEqual(visual,canonical(logical).tiles),{visual,logical:canonical(logical).tiles});}
async function probe(){await page.evaluate(()=>{
  const game=document.querySelector('[data-arcade="game-2048"]');let token=0;const nodes=new WeakMap();
  window.__tileQA={frames:[],animations:[],ledger:[],random:[],capture:false};const qa=window.__tileQA;
  const original=Element.prototype.animate;
  Element.prototype.animate=function(...args){const a=original.apply(this,args);if(game.contains(this)){const record={created:performance.now(),element:this,duration:a.effect.getTiming().duration,animation:a,outcome:null};qa.animations.push(record);a.finished.then(()=>{record.outcome='finished';record.finished=performance.now();},()=>{record.outcome='cancelled';record.finished=performance.now();});}return a;};
  let seed=731;Math.random=()=>{seed=(seed*1664525+1013904223)>>>0;const value=seed/2**32;qa.random.push(value);return value;};
  const logical=()=>({moves:Number(game.dataset.moves),score:Number(game.dataset.score)});
  let down;game.addEventListener('keydown',event=>{if(!/^Arrow|^[wasd]$/i.test(event.key))return;down={key:event.key,time:performance.now(),before:logical(),randomStart:qa.random.length,trusted:event.isTrusted};},true);
  game.addEventListener('keyup',()=>{if(!down)return;qa.ledger.push({...down,after:logical(),draws:qa.random.slice(down.randomStart)});down=null;});
  qa.begin=()=>{qa.frames=[];qa.start=performance.now();qa.capture=true;const sample=()=>{if(!qa.capture)return;qa.frames.push({ms:performance.now()-qa.start,phase:game.dataset.motion,pending:Number(game.dataset.pending||0),displayScore:Number((game.querySelector('.tile-counter dd > span')?.textContent??'0').replace(/[^0-9]/g,'')),bursts:[...game.querySelectorAll('.tile-burst')].map(el=>Number(el.dataset.gain)),tiles:[...game.querySelectorAll('.tile-piece[data-tile-id]')].map(el=>{if(!nodes.has(el))nodes.set(el,++token);const r=el.getBoundingClientRect(),face=el.querySelector('.tile-face')??el,css=getComputedStyle(face);return{id:Number(el.dataset.tileId),value:Number(el.dataset.tileValue),cell:Number(el.dataset.coordinate),node:nodes.get(el),x:r.x,y:r.y,width:r.width,height:r.height,opacity:Number(css.opacity)*Number(getComputedStyle(el).opacity),transform:css.transform};})});requestAnimationFrame(sample);};requestAnimationFrame(sample);};
});}
async function inputLedger(initial) {
  const observations = await page.evaluate(() => window.__tileQA.ledger);
  let state = initial;
  const ledger = observations.map(input => {
    assert.deepEqual(input.before, { moves: state.moves, score: state.score });
    const direction = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' }[input.key];
    const before = state;
    if (input.after.moves > before.moves) {
      let draw = 0;
      state = shiftTiles(before, direction, () => input.draws[draw++]).state;
      assert.equal(draw, input.draws.length);
    }
    assert.deepEqual(input.after, { moves: state.moves, score: state.score });
    return { ...input, before, after: state };
  });
  assert.deepEqual(canonical(await saved()), canonical(state));
  return ledger;
}
async function capture(name,direction){await probe();await game.locator('.tile-board').focus();await page.evaluate(()=>window.__tileQA.begin());await page.keyboard.press(direction);const immediate=await saved();await idle();await page.waitForTimeout(220);const data=await page.evaluate(()=>{const q=window.__tileQA;q.capture=false;return{frames:q.frames,animations:q.animations.map(a=>({id:a.animation.id,created:a.created,duration:a.duration,outcome:a.outcome,finished:a.finished}))};});report.captures.push({name,...data});return{...data,immediate};}
async function setting(type,value){const holder=type==='locale'?'.desktop-menu__language':`.desktop-menu__setting--${type}`;const trigger=page.locator(holder+' > button');if(!await trigger.isVisible())await page.locator('.desktop-menu__toggle').click();if(await trigger.getAttribute('aria-expanded')!=='true')await trigger.click();await page.locator(`${holder} [role="menuitemradio"]${type==='locale'?`[lang="${value}"]`:`[data-setting-value="${value}"]`}`).click();await page.keyboard.press('Escape');const toggle=page.locator('.desktop-menu__toggle');if(await toggle.isVisible()&&await toggle.getAttribute('aria-expanded')==='true')await toggle.click();await page.evaluate(()=>document.fonts.ready);}
async function layout(label,strict=true){await idle();const handle=await page.waitForFunction(strict=>{const root=document.querySelector('[data-arcade="game-2048"]'),board=root?.querySelector('.tile-board');if(!board)return false;const r=board.getBoundingClientRect();if(r.width<=0||Math.abs(r.width-r.height)>.15)return false;const rect=el=>{const b=el.getBoundingClientRect();return{x:b.x,y:b.y,width:b.width,height:b.height,right:b.right,bottom:b.bottom};};const host=root.closest('.studio-window__content');const data={viewport:[innerWidth,innerHeight],board:rect(board),host:{client:[host.clientWidth,host.clientHeight],scroll:[host.scrollWidth,host.scrollHeight]},controls:[...root.querySelectorAll('button')].filter(el=>el.getClientRects().length).map(rect),faces:[...root.querySelectorAll('.tile-face')].map(el=>({box:rect(el),text:(()=>{const range=document.createRange();range.selectNodeContents(el);return rect({getBoundingClientRect:()=>range.getBoundingClientRect()});})()})),overflow:document.documentElement.scrollWidth>innerWidth+1};const stage=root.querySelector('.tile-play').getBoundingClientRect();if(data.board.width>stage.width+1||data.board.height>stage.height+1||(strict&&(host.scrollWidth>host.clientWidth+1||host.scrollHeight>host.clientHeight+1)))return false;if(data.board.x < -1||data.board.right > innerWidth+1||data.faces.some(f=>f.text.x<f.box.x-1||f.text.right>f.box.right+1||f.text.y<f.box.y-1||f.text.bottom>f.box.bottom+1))return false;return data;},strict,{timeout:3000});const data=await handle.jsonValue();await handle.dispose();report.layouts.push({label,...data});check(`${label}: square board and no horizontal clipping`,!data.overflow&&data.board.x>=-1&&data.board.right<=data.viewport[0]+1&&data.controls.every(c=>c.x>=-1&&c.right<=data.viewport[0]+1));check(`${label}: large numerals remain inside their tiles`,data.faces.every(f=>f.text.x>=f.box.x-1&&f.text.right<=f.box.right+1&&f.text.y>=f.box.y-1&&f.text.bottom<=f.box.bottom+1));if(strict)check(`${label}: no ordinary outer scroll`,data.host.scroll[0]<=data.host.client[0]+1&&data.host.scroll[1]<=data.host.client[1]+1&&data.controls.every(c=>c.y>=-1&&c.bottom<=data.viewport[1]+1),data.host);if(data.viewport[0]<768||data.viewport[1]<600)check(`${label}: controls keep 44px touch targets`,data.controls.every(c=>c.width>=43.9&&c.height>=43.9));}

async function interruptionChecks(){
  for(const kind of ['maximize','theme','locale','font','rotate','reset','close']){
    await fixture(simple);await game.locator('.tile-board').focus();await page.keyboard.press('ArrowLeft');
    const expected=canonical(await saved());check(`${kind}: input committed before interruption`,expected.score===4&&expected.moves===1);
    if(kind==='maximize'){
      await win.locator('.studio-window__controls button').nth(2).click();await page.waitForFunction(()=>document.querySelector('[data-window-id="game-2048"]')?.dataset.windowMotion==='idle');
      await win.locator('.studio-window__controls button').nth(2).click();await page.waitForFunction(()=>document.querySelector('[data-window-id="game-2048"]')?.dataset.windowMotion==='idle');
    }else if(kind==='theme')await setting('theme','dark');
    else if(kind==='locale')await setting('locale','ja');
    else if(kind==='font')await setting('font','extra-large');
    else if(kind==='rotate'){await page.setViewportSize({width:390,height:844});await page.waitForTimeout(100);await page.setViewportSize({width:844,height:390});}
    else if(kind==='reset'){
      await action('reset').click();await game.locator('[data-tile-panel="confirm"]').waitFor();await action('confirm').click();await page.waitForTimeout(400);
      check('old animation callbacks cannot overwrite a newly reset game',(await saved()).moves===0&&(await saved()).score===0&&(await saved()).best===4);await matchesSaved('reset interruption matches new saved game');continue;
    }else{
      await win.locator('.studio-window__controls button').first().click();await page.waitForFunction(()=>document.querySelector('[data-window-id="game-2048"]')?.dataset.state==='closed');await launch();
    }
    await matchesSaved(`${kind}: scene settles to the last accepted engine state`);check(`${kind}: no duplicate score or spawn`,isDeepStrictEqual(expected,canonical(await saved())));
  }
  await page.setViewportSize({width:1440,height:900});await fixture(simple);const before=canonical(await saved());
  await page.locator('[data-dock-id="contact"]').click();const input=page.locator('[data-window-id="contact"] textarea').first();await input.waitFor();await input.fill('wasd');await input.press('ArrowLeft');await input.press('a');await input.press('ArrowUp');
  check('Contact text and shortcut input never change inactive 2048',isDeepStrictEqual(before,canonical(await saved())));
  await page.locator('[data-window-id="contact"] .studio-window__controls button').first().click();await launch();await matchesSaved('refocusing 2048 preserves its independent board');
  await fixture(simple);await game.locator('.tile-board').focus();await page.evaluate(()=>{Math.random=()=>.37;});
  for(const [key,direction]of[['KeyD','right'],['KeyS','down'],['KeyA','left'],['KeyW','up']]){const before=await saved();await page.keyboard.press(key);await idle();check(`${key}: physical WASD direction matches the exact engine`,isDeepStrictEqual(canonical(await saved()),canonical(shiftTiles(before,direction,()=>.37).state)));}
  const protectedState=canonical(await saved());await page.keyboard.press('Control+a');
  await game.locator('.tile-board').dispatchEvent('keydown',{key:'w',code:'KeyW',isComposing:true,bubbles:true});
  check('browser modifiers and synthetic IME composition never play a move',isDeepStrictEqual(protectedState,canonical(await saved())));
}

try{
  await page.goto(base);await ready();await launch();await idle();
  if(args.includes('--interruptions-only')){await interruptionChecks();check('no page or local HTTP errors',report.errors.length===0);report.status='PASS';}
  else{await shot('cozy-initial');
  check('exact sixteen fixed background cells',await game.locator('.tile-cells > *').count()===16);
  check('large metrics and permanent help removed',await game.locator('.arcade-details').count()===0&&await action('records').count()===1&&await action('help').count()===1);
  const move=await capture('isolated-2+2','ArrowLeft');
  check('logical score/save updates before presentation finishes',move.immediate.score===4&&move.immediate.moves===1);
  const moving=move.frames.filter(f=>f.phase==='sliding');
  check('real pre-contact movement retains original values and DOM identity',moving.length>=2&&moving.every(f=>f.tiles.filter(t=>[1,2].includes(t.id)).length===2&&f.tiles.filter(t=>[1,2].includes(t.id)).every(t=>t.value===2))&&new Set(moving.flatMap(f=>f.tiles.filter(t=>t.id===2).map(t=>t.node))).size===1,{samples:moving.length});
  check('source tile physically slides instead of swapping numbers',Math.abs(moving[0].tiles.find(t=>t.id===2).x-moving.at(-1).tiles.find(t=>t.id===2).x)>10);
  const firstMerged=move.frames.find(f=>f.tiles.some(t=>t.id===1&&t.value===4&&t.opacity>.1));
  check('result appears only after contact',firstMerged&&!moving.some(f=>f.tiles.some(t=>t.id===1&&t.value===4&&t.opacity>.1)),{firstMergeMs:firstMerged?.ms});
  check('spawn waits until sliding has ended',!moving.some(f=>f.tiles.some(t=>t.id===3&&t.opacity>.1))&&move.frames.some(f=>f.tiles.some(t=>t.id===3&&t.opacity>.5)));
  const ids=move.animations.map(a=>a.id);check('whole tile slide merge and spawn animations execute',ids.some(id=>id.startsWith('tile-slide:'))&&ids.some(id=>id.startsWith('tile-merge:'))&&ids.some(id=>id.startsWith('tile-spawn:')),{animations:move.animations});
  const gaps=move.frames.slice(1).map((f,i)=>f.ms-move.frames[i].ms).sort((a,b)=>a-b);report.frameTiming={samples:gaps.length,median:gaps[Math.floor(gaps.length*.5)],p95:gaps[Math.floor(gaps.length*.95)],max:gaps.at(-1)};
  check('displayed score rises monotonically to the true score',move.frames.every((f,i)=>f.displayScore<=4&&(!i||f.displayScore>=move.frames[i-1].displayScore))&&move.frames.at(-1).displayScore===4);
  await matchesSaved('settled visual board exactly matches saved engine state');await shot('cozy-merged');
  await action('records').click();await game.locator('[data-tile-panel="records"]').waitFor();await shot('cozy-records');await page.keyboard.press('Escape');
  await action('help').click();await game.locator('[data-tile-panel="help"]').waitFor();await page.keyboard.press('Escape');
  const beforeReset=canonical(await saved());await action('reset').click();await game.locator('[data-tile-panel="confirm"]').waitFor();await page.keyboard.press('Escape');check('reset cancellation preserves board and records',isDeepStrictEqual(beforeReset,canonical(await saved())));

  const pairs={version:1,tiles:[{id:1,cell:0,value:2},{id:2,cell:1,value:2},{id:3,cell:2,value:4},{id:4,cell:3,value:4}],nextId:5,score:0,best:0,moves:2,continued:false};
  await fixture(pairs);const simultaneous=await capture('simultaneous-2+2-and-4+4','ArrowLeft');
  check('simultaneous merges preserve both incoming pairs until contact',simultaneous.frames.filter(f=>f.phase==='sliding').every(f=>f.tiles.length===4&&f.tiles.find(t=>t.id===1)?.value===2&&f.tiles.find(t=>t.id===3)?.value===4)&&simultaneous.immediate.score===12);
  check('floating gains equal the real two merge results',simultaneous.frames.some(f=>f.bursts.reduce((sum,value)=>sum+value,0)===12));await matchesSaved('multiple merges settle to the exact engine board');
  await fixture(simple);await probe();await game.locator('.tile-board').focus();
  for(const direction of ['ArrowLeft','ArrowLeft','ArrowDown','ArrowRight','ArrowUp','ArrowUp','ArrowLeft','ArrowRight','ArrowDown','ArrowUp','ArrowLeft','ArrowDown'])await page.keyboard.press(direction);
  await idle();const ledger=await inputLedger(simple);let accepted=0,ignored=0,invalid=0;
  for(const input of ledger){assert.ok(input.trusted,'rapid input uses browser trusted keyboard events');const direction={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down'}[input.key];if(input.after.moves===input.before.moves+1){let index=0;const expected=shiftTiles(input.before,direction,()=>input.draws[index++]);assert.ok(isDeepStrictEqual(canonical(expected.state),canonical(input.after)),'accepted move equals engine replay');assert.equal(index,input.draws.length);accepted++;}else{assert.ok(isDeepStrictEqual(input.before,input.after));assert.equal(input.draws.length,0);if(shiftTiles(input.before,direction,()=>.5).state===input.before)invalid++;else ignored++;}}
  report.rapid={attempts:ledger.length,accepted,ignoredValid:ignored,invalid,ledger};check('rapid burst preserves accepted order and reports bounded ignored input',accepted>=3&&accepted+ignored+invalid===ledger.length,report.rapid);await matchesSaved('rapid burst leaves no ghosts or duplicate tiles');
  await fixture(simple);await probe();await game.locator('.tile-board').focus();
  for(const direction of ['ArrowLeft','ArrowDown','ArrowRight','ArrowUp','ArrowLeft','ArrowDown','ArrowRight','ArrowUp']){await page.keyboard.press(direction);await page.waitForTimeout(190);}
  await idle();const pacedLedger=await inputLedger(simple);let pacedAccepted=0,pacedIgnored=0,pacedInvalid=0;
  for(const input of pacedLedger){const direction={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down'}[input.key];if(input.after.moves===input.before.moves+1){let index=0;assert.ok(isDeepStrictEqual(canonical(shiftTiles(input.before,direction,()=>input.draws[index++]).state),canonical(input.after)));pacedAccepted++;}else if(shiftTiles(input.before,direction,()=>.5).state===input.before)pacedInvalid++;else pacedIgnored++;}
  report.paced={attempts:pacedLedger.length,accepted:pacedAccepted,ignoredValid:pacedIgnored,invalid:pacedInvalid,spacingMs:190,observedSpacing:pacedLedger.slice(1).map((entry,index)=>entry.time-pacedLedger[index].time)};
  check('natural overlapping play accepts every valid 190ms input',pacedAccepted>=6&&pacedIgnored===0&&pacedAccepted+pacedInvalid===8,report.paced);await matchesSaved('paced play settles exactly without duplicate or missing tiles');
  await page.keyboard.press('ArrowLeft');await win.locator('.studio-window__controls button').nth(1).click();await page.waitForFunction(()=>document.querySelector('[data-window-id="game-2048"]')?.dataset.state==='minimized');const minimized=canonical(await saved());await launch();await matchesSaved('minimize interruption settles to real saved board');check('restore keeps score and IDs',isDeepStrictEqual(minimized,canonical(await saved())));
  await page.emulateMedia({reducedMotion:'reduce'});await game.locator('.tile-board').focus();await page.keyboard.press('ArrowDown');await matchesSaved('reduced motion preserves exact game result');await page.emulateMedia({reducedMotion:'no-preference'});

  if(engine==='msedge') {
    await fixture(simple);await page.setViewportSize({width:390,height:844});await page.waitForTimeout(200);await probe();
    const cdp=await context.newCDPSession(page);await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});
    const touch=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
    const point=(x,y)=>({id:1,x,y,radiusX:2,radiusY:2,force:1});
    const b=await game.locator('.tile-board').boundingBox(),x=b.x+b.width/2,y=b.y+b.height/2,d=Math.min(70,b.width*.25);
    for(const [direction,dx,dy]of[['left',-d,0],['down',0,d],['right',d,0],['up',0,-d]]) {
      const before=await saved(),start=await page.evaluate(()=>window.__tileQA.random.length);
      await touch('touchStart',[point(x,y)]);await touch('touchMove',[point(x+dx/2,y+dy/2)]);await touch('touchMove',[point(x+dx,y+dy)]);await touch('touchEnd',[]);await idle();
      const after=await saved(),draws=await page.evaluate(start=>window.__tileQA.random.slice(start),start);let index=0;
      const expected=shiftTiles(before,direction,()=>draws[index++]);check(`CDP ${direction} swipe applies exactly one correct engine move`,after.moves===before.moves+1&&isDeepStrictEqual(canonical(after),canonical(expected.state)));
    }
    const before=canonical(await saved());
    for(const [dx,dy,cancel]of[[4,2,false],[50,48,false],[60,0,true]]){await touch('touchStart',[point(x,y)]);await touch('touchMove',[point(x+dx,y+dy)]);await touch(cancel?'touchCancel':'touchEnd',[]);}
    check('short diagonal and cancelled touches never move the board',isDeepStrictEqual(before,canonical(await saved())));
    await touch('touchStart',[point(x,y)]);await touch('touchMove',[point(x+d,y)]);await page.setViewportSize({width:430,height:932});await touch('touchEnd',[]);
    check('resizing during a touch cancels the stale swipe',isDeepStrictEqual(before,canonical(await saved())));
    await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:false});await cdp.detach();await page.setViewportSize({width:1440,height:900});
  }
  const winSave={version:1,tiles:[{id:1,cell:0,value:1024},{id:513,cell:3,value:1024}],nextId:1025,score:18432,best:18432,moves:1022,continued:false};await fixture(winSave);await game.locator('.tile-board').focus();await page.keyboard.press('ArrowLeft');await idle();await action('continue').waitFor();const won=await saved();check('2048 win uses actual merge and score',won.score===20480&&won.tiles.some(t=>t.value===2048));await shot('cozy-win');await action('continue').click();check('continue preserves winning board and score',(await saved()).continued&&(await saved()).score===won.score);
  const lost={version:1,tiles:Array.from({length:16},(_,i)=>({id:i+1,cell:i,value:(Math.floor(i/4)+i%4)%2?4:2})),nextId:17,score:0,best:64,moves:14,continued:false};await fixture(lost);await action('retry').waitFor();check('true no-move board shows game over',await game.getAttribute('data-state')==='lost');await shot('cozy-lost');await action('retry').click();await idle();check('retry retains best and creates a valid new game',(await saved()).best===64&&(await saved()).moves===0);

  const large={version:1,tiles:[{id:1,cell:0,value:65536},{id:32768,cell:15,value:2}],nextId:32769,score:983040,best:983040,moves:32766,continued:true};await fixture(large);await page.emulateMedia({reducedMotion:'reduce'});
  for(const locale of ['ko','en','ja','zh-CN','zh-TW']){await setting('locale',locale);for(const font of ['small','medium','large','extra-large']){await setting('font',font);for(const theme of ['light','dark','system']){await setting('theme',theme);await layout(`${locale}-${font}-${theme}`);if(font==='medium'&&theme==='dark')await shot(`warm-dark-${locale}`);
        if(locale==='en'&&font==='medium'&&theme!=='system'){
          const ratios=await game.evaluate(el=>{const css=getComputedStyle(el),lum=value=>{const h=value.trim().slice(1),c=[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return c[0]*.2126+c[1]*.7152+c[2]*.0722;};return[2,4,8,16,32,64,128,256,512,1024,2048,'high'].map(rank=>{const a=lum(css.getPropertyValue(`--tile-rank-${rank}`)),b=lum(css.getPropertyValue(`--tile-ink-${rank}`));return(Math.max(a,b)+.05)/(Math.min(a,b)+.05);});});
          check(`${theme}: all tile palette text meets 4.5:1 contrast`,ratios.every(value=>value>=4.5),{ratios});
        }}}}
  await setting('locale','en');await setting('font','medium');await setting('theme','light');
  for(const[width,height]of[[320,568],[390,844],[430,932],[844,390],[720,900],[768,1024],[1024,768],[1280,720],[1920,1080],[3440,1440]]){await page.setViewportSize({width,height});await page.waitForTimeout(200);await layout(`${width}x${height}`);await shot(`cozy-${width}x${height}`);}
  await setting('font','extra-large');for(const[width,height]of[[320,568],[390,844],[844,390]]){await page.setViewportSize({width,height});await page.waitForTimeout(200);await layout(`${width}x${height}-XL`,false);await action('help').click();await game.locator('[data-tile-panel="help"]').waitFor();await page.keyboard.press('Escape');await shot(`cozy-${width}x${height}-XL`);}
  check('no page or local HTTP errors',report.errors.length===0,{errors:report.errors});report.status='PASS';}
}catch(error){report.status='FAIL';report.error=error.stack||error.message;await shot('failed').catch(()=>{});}
finally{const video=page.video();await context.close();if(video)report.video=relative(process.cwd(),await video.path()).replaceAll('\\','/');await browser.close();await writeFile(resolve(output,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({status:report.status,checks:report.checks.length,layouts:report.layouts.length,error:report.error,output:relative(process.cwd(),output)}));if(report.status!=='PASS')process.exitCode=1;}
