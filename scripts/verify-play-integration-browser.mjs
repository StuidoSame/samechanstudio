import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve, relative } from "node:path";
import { pathToFileURL } from "node:url";
import { isCompactDesktop } from "../app/components/desktop/desktopState.ts";

const args=process.argv.slice(2), option=(key,fallback)=>args.includes(key)?args[args.indexOf(key)+1]:fallback;
const base=option("--url","http://127.0.0.1:3002"), engine=option("--engine","msedge");
assert.ok(["msedge","webkit"].includes(engine)); assert.ok(["localhost","127.0.0.1","[::1]"].includes(new URL(base).hostname));
const output=resolve(option("--output",`outputs/drum-arcade/integration-${engine}`)); await mkdir(output,{recursive:true});
const bundled=resolve("outputs/tools/dock-playwright"); if(!process.env.PLAYWRIGHT_BROWSERS_PATH&&existsSync(resolve(bundled,"browsers")))process.env.PLAYWRIGHT_BROWSERS_PATH=resolve(bundled,"browsers");
let pw;try{pw=await import("playwright");}catch(error){if(error.code!=="ERR_MODULE_NOT_FOUND")throw error;pw=await import(pathToFileURL(resolve(bundled,"node_modules/playwright/index.mjs")).href);}
const report={status:"RUNNING",engine,checks:[],errors:[],requests:[],screenshots:[],layouts:[],motions:[],motionWarnings:[]};
const check=(name,passed,details={})=>{report.checks.push({name,passed:Boolean(passed),...details});assert.ok(passed,name);};
const browser=await(engine==="webkit"?pw.webkit.launch():pw.chromium.launch({channel:"msedge"}));report.version=browser.version();
const context=await browser.newContext({locale:"en-US",viewport:{width:1440,height:900},reducedMotion:"no-preference",recordVideo:{dir:resolve(output,"video"),size:{width:1440,height:900}}});
await context.addCookies([{name:"same-studio-locale-v1",value:"en",url:base}]);
await context.addInitScript(()=>{
  window.__playIntegration={starts:0,motions:[]};
  const Audio=window.AudioContext||window.webkitAudioContext;
  if(Audio){window.AudioContext=new Proxy(Audio,{construct(target,args){const ctx=Reflect.construct(target,args);const create=ctx.createBufferSource.bind(ctx);ctx.createBufferSource=()=>{const source=create();const start=source.start.bind(source);source.start=(...values)=>{window.__playIntegration.starts++;return start(...values);};return source;};return ctx;}});}
  const animate=Element.prototype.animate;
  Element.prototype.animate=function(...values){const animation=animate.apply(this,values);if(this.matches?.('.studio-window')){const record={id:this.dataset.windowId,animation};window.__playIntegration.motions.push(record);const cancel=animation.cancel.bind(animation);animation.cancel=(...args)=>{if(animation.id.endsWith(':minimizing')){const target=this.dataset.windowId==='drum'?'drum':'game',box=el=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height};};record.terminal={playState:animation.playState,window:box(this),icon:box(document.querySelector(`[data-dock-id="${target}"] .studio-desktop__dock-icon`)),opacity:getComputedStyle(this).opacity};}return cancel(...args);};}return animation;};
});
const page=await context.newPage();page.on("pageerror",e=>report.errors.push(e.message));page.on("request",r=>report.requests.push(new URL(r.url()).pathname));page.on("response",r=>{if(new URL(r.url()).origin===new URL(base).origin&&r.status()>=400)report.errors.push(`${r.status()} ${new URL(r.url()).pathname}`);});
const games=["minesweeper","game-2048","rhythm"], all=["drum",...games], dockIds=["mapary","pulto","zestoc","drum","game","apps","about","contact"];
const win=id=>page.locator(`[data-window-id="${id}"]`);
async function ready(){await page.waitForFunction(()=>document.querySelector('.studio-desktop')&&!document.documentElement.hasAttribute('data-cinematic-intro')&&!document.querySelector('.cinematic-intro'));await page.evaluate(()=>document.fonts.ready);}
async function shot(name){const path=resolve(output,name+'.png');await page.screenshot({path});report.screenshots.push(relative(process.cwd(),path).replaceAll('\\','/'));}
async function open(id){if(games.includes(id)){await page.locator('[data-dock-id="game"]').click();await page.locator(`.game-launcher [data-game-id="${id}"]`).click();}else await page.locator(`[data-dock-id="${id}"]`).click();await win(id).waitFor({state:'visible'});await page.waitForFunction(id=>document.querySelector(`[data-window-id="${id}"]`)?.dataset.windowMotion==='idle',id);await win(id).locator(id==='drum'?'[data-drum-studio]':`[data-arcade="${id}"]`).waitFor();}
async function hide(id,minimize=false){await open(id);await win(id).locator('.studio-window__controls button').nth(minimize?1:0).click();await page.waitForFunction(([id,state])=>document.querySelector(`[data-window-id="${id}"]`)?.dataset.state===state,[id,minimize?'minimized':'closed']);}
async function setting(type,value){const holder=type==='locale'?'.desktop-menu__language':`.desktop-menu__setting--${type}`;const trigger=page.locator(holder+' > button');if(!await trigger.isVisible())await page.locator('.desktop-menu__toggle').click();await trigger.waitFor({state:'visible'});if(await trigger.getAttribute('aria-expanded')!=='true')await trigger.click();await page.locator(holder+` [role="menuitemradio"]${type==='locale'?`[lang="${value}"]`:`[data-setting-value="${value}"]`}`).click();const toggle=page.locator('.desktop-menu__toggle');if(await toggle.isVisible()&&await toggle.getAttribute('aria-expanded')==='true')await toggle.click();await page.evaluate(()=>document.fonts.ready);}
async function popupGeometry(label){
  const result=await page.waitForFunction(()=>{const el=document.querySelector('.game-launcher'),icon=document.querySelector('[data-dock-id="game"] .studio-desktop__dock-icon');if(!el||!icon)return false;const r=el.getBoundingClientRect(),a=icon.getBoundingClientRect();const data={left:r.left,right:r.right,top:r.top,bottom:r.bottom,anchorTop:a.top,width:innerWidth,height:innerHeight,items:el.querySelectorAll('[role=menuitem]').length};return r.bottom<=a.top+1?data:false;},undefined,{timeout:3000});
  const data=await result.jsonValue();await result.dispose();
  check(label+': three choices stay above actual Game icon and within viewport',data.items===3&&data.left>=-1&&data.right<=data.width+1&&data.top>=-1&&data.bottom<=data.anchorTop+1,data);
}
async function layout(label){
  const data=await page.evaluate(()=>{const rect=el=>{const r=el.getBoundingClientRect();return{left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height};};return{viewport:[innerWidth,innerHeight],overflow:document.documentElement.scrollWidth>innerWidth+1,dock:[...document.querySelectorAll('[data-dock-id]')].map(el=>({id:el.dataset.dockId,...rect(el)}))};});
  report.layouts.push({label,...data});check(label+': eight reachable Dock targets',!data.overflow&&data.dock.length===8&&data.dock.every(r=>r.left>=-1&&r.right<=data.viewport[0]+1&&r.top>=-1&&r.bottom<=data.viewport[1]+1&&r.width>=44&&r.height>=44),data);
}
try{
  await page.goto(base,{waitUntil:'networkidle'});await ready();
  check('exact eight Dock IDs in required order',JSON.stringify(await page.locator('[data-dock-id]').evaluateAll(es=>es.map(e=>e.dataset.dockId)))===JSON.stringify(dockIds));
  check('thirteen independent windows without Game window',await page.locator('[data-window-id]').count()===13&&await win('game').count()===0);
  check('home has no new audio downloads or gameplay code',!report.requests.some(p=>/\/assets\/play\/|\/(?:DrumStudio|Minesweeper|TileGame|Rhythm)-/.test(p)),{initial:report.requests.filter(p=>/play|Drum|Rhythm|Mine|Tile/.test(p))});
  await shot('eight-dock-home');
  const trigger=page.locator('[data-dock-id="game"]');await trigger.focus();await page.keyboard.press('ArrowUp');await page.locator('.game-launcher').waitFor();await popupGeometry('desktop popover');await shot('game-popover');
  await page.waitForFunction(()=>document.activeElement?.getAttribute('data-game-id')==='minesweeper');await page.keyboard.press('ArrowDown');check('menu arrow navigation',await page.evaluate(()=>document.activeElement?.getAttribute('data-game-id'))==='game-2048');await page.keyboard.press('End');check('menu End navigation',await page.evaluate(()=>document.activeElement?.getAttribute('data-game-id'))==='rhythm');await page.keyboard.press('Escape');check('Escape returns focus to Game',await trigger.evaluate(el=>el===document.activeElement));
  await trigger.click();await page.locator('.game-launcher').waitFor();await page.mouse.click(1400,100);check('outside click closes launcher',await page.locator('.game-launcher').count()===0);
  for(const id of all)await open(id);
  check('all four playable windows coexist',(await Promise.all(all.map(id=>win(id).getAttribute('data-state')))).every(s=>s==='open'));
  check('opening all menus and apps never starts audio',await page.evaluate(()=>window.__playIntegration.starts)===0);
  await shot('four-independent-apps');
  for(const id of all){
    await open(id);await win(id).evaluate(el=>{el.__qaIdentity=true;});
    const original=await win(id).boundingBox();
    await win(id).locator('.studio-window__controls button').nth(2).click();
    await page.waitForFunction(id=>document.querySelector(`[data-window-id="${id}"]`)?.classList.contains('is-maximized'),id);
    await page.waitForFunction(id=>document.querySelector(`[data-window-id="${id}"]`)?.dataset.windowMotion==='idle',id);
    await win(id).locator('.studio-window__controls button').nth(2).click();
    await page.waitForFunction(id=>!document.querySelector(`[data-window-id="${id}"]`)?.classList.contains('is-maximized')&&document.querySelector(`[data-window-id="${id}"]`)?.dataset.windowMotion==='idle',id);
    const restored=await win(id).boundingBox();check(id+': maximize restores original bounds',Math.abs(original.width-restored.width)<1&&Math.abs(original.height-restored.height)<1);
    await win(id).locator('.studio-window__resize').focus();await page.keyboard.press('ArrowRight');await page.keyboard.press('ArrowDown');
    check(id+': accessible resize keeps window finite',await win(id).evaluate(el=>{const r=el.getBoundingClientRect();return r.width>0&&r.height>0&&r.left>=-1&&r.right<=innerWidth+1;}));
    await hide(id,true);
    const target=id==='drum'?'drum':'game';
    const motion=await page.evaluate(({id,target})=>{const record=window.__playIntegration.motions.findLast(r=>r.id===id&&r.animation.id.endsWith(':minimizing'));if(!record?.terminal)return null;const a=record.terminal.window,b=record.terminal.icon;return{id,target,phase:record.animation.id,terminal:record.terminal,centerDelta:[Math.abs(a.x+a.width/2-b.x-b.width/2),Math.abs(a.y+a.height/2-b.y-b.height/2)],extentDelta:Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y),Math.abs(a.width-b.width),Math.abs(a.height-b.height)),frames:record.animation.effect.getKeyframes().length};},{id,target});
    report.motions.push(motion);
    const lands=motion&&motion.centerDelta.every(d=>d<3)&&motion.extentDelta<=4&&motion.frames>4&&motion.terminal.playState==='finished';
    const name=id+': Genie reaches its actual shared launcher in the terminal frame';
    // Keep a measured engine failure visible while exercising the remaining UI matrix.
    if(engine==='webkit'&&!lands){report.motionWarnings.push({name,...motion});report.checks.push({name,passed:false,...motion});}
    else check(name,lands,motion??{});
    await open(id);check(id+': restore reuses same instance',await win(id).evaluate(el=>el.__qaIdentity===true)&&await win(id).count()===1);
  }
  for(const id of all)await hide(id);
  await page.emulateMedia({reducedMotion:'reduce'});
  for(const locale of ['ko','en','ja','zh-CN','zh-TW']){
    await setting('locale',locale);
    for(const font of ['small','medium','large','extra-large']){await setting('font',font);for(const theme of ['light','dark','system']){await setting('theme',theme);await layout(`${locale}-${font}-${theme}`);await trigger.click();await popupGeometry(`${locale}-${font}-${theme}`);await page.keyboard.press('Escape');}}
    for(const id of all){await open(id);check(`${locale}-${id}: localized app remains rendered`,Boolean((await win(id).innerText()).trim()));await hide(id);}
  }
  for(const [width,height,locale]of[[320,568,'en'],[390,844,'ja'],[430,932,'zh-TW'],[844,390,'zh-CN'],[720,900,'ko'],[768,1024,'zh-TW'],[800,680,'en'],[1024,768,'ja'],[1280,720,'ko'],[1920,1080,'ko'],[3440,1440,'zh-CN']]){
    await page.setViewportSize({width,height});await page.waitForFunction(layout=>document.querySelector('.studio-desktop')?.dataset.desktopLayout===layout,isCompactDesktop(width,height)?'single':'floating');await page.waitForTimeout(100);await setting('locale',locale);await setting('font','extra-large');await setting('theme','dark');await layout(`${width}x${height}-XL`);
    await trigger.click();await popupGeometry(`${width}x${height}-XL`);await shot(`popover-${width}x${height}`);await page.keyboard.press('Escape');await page.locator('.game-launcher').waitFor({state:'detached'});
    for(const id of all){await open(id);const controls=await win(id).evaluate(el=>{const r=el.getBoundingClientRect();return[...el.querySelectorAll('button,input,select')].filter(b=>!b.closest('.mine-grid')&&!b.closest('.mine-board')&&!b.closest('.drum-kit')&&b.getClientRects().length).filter(b=>{const a=b.getBoundingClientRect();return a.left<r.left-2||a.right>r.right+2;}).map(b=>b.className);});check(`${width}x${height}-${id}: controls do not overflow window horizontally`,controls.length===0,{controls});if([320,390,768].includes(width))await shot(`${id}-${width}x${height}`);await hide(id);}
  }
  check('no page or local HTTP errors',report.errors.length===0,{errors:report.errors});report.status=report.motionWarnings.length?'PARTIAL':'PASS';
}catch(error){report.status='FAIL';report.error=error.message;await shot('failed').catch(()=>{});}
finally{const video=page.video();await context.close();if(video)report.video=relative(process.cwd(),await video.path()).replaceAll('\\','/');await browser.close();await writeFile(resolve(output,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({status:report.status,checks:report.checks.length,error:report.error,layouts:report.layouts.length,screenshots:report.screenshots.length,output:relative(process.cwd(),output)}));if(report.status!=='PASS')process.exitCode=1;}
