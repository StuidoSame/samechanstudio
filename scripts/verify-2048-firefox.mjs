import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { browserGameSaveParameters, readGameSave } from './fixtures/read-browser-game-save.mjs';

const args=process.argv.slice(2),option=(name,fallback)=>args.includes(name)?args[args.indexOf(name)+1]:fallback;
const base=option('--url','http://127.0.0.1:3002');assert.ok(['localhost','127.0.0.1','[::1]'].includes(new URL(base).hostname));
const output=resolve(option('--output','outputs/2048-cozy/firefox'));
const candidates=[process.env.FIREFOX_BINARY,process.platform==='win32'?resolve(process.env.ProgramFiles||'C:/Program Files','Mozilla Firefox/firefox.exe'):process.platform==='darwin'?'/Applications/Firefox.app/Contents/MacOS/firefox':'/usr/bin/firefox'].filter(Boolean);
const binary=candidates.find(path=>existsSync(path));
assert.ok(binary,'Use an installed Firefox through FIREFOX_BINARY; this runner never downloads a browser');
const profile=resolve(output,'qa-profile');await mkdir(profile,{recursive:true});
await writeFile(resolve(profile,'user.js'),[
  'user_pref("browser.startup.page",0);','user_pref("app.update.enabled",false);','user_pref("toolkit.telemetry.enabled",false);',
  'user_pref("network.captive-portal-service.enabled",false);','user_pref("browser.shell.checkDefaultBrowser",false);','user_pref("ui.prefersReducedMotion",0);',
].join('\n'));
const report={status:'RUNNING',engine:'installed Firefox via WebDriver BiDi',checks:[],errors:[],frames:[]};
const check=(name,passed,details={})=>{report.checks.push({name,passed:Boolean(passed),...details});assert.ok(passed,name);};
const firefox=spawn(binary,['--headless','--no-remote','--profile',profile,'--remote-debugging-port','0'],{windowsHide:true});
let socket;
try{
  const url=await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('Firefox BiDi startup timed out')),12000);firefox.once('error',reject);firefox.once('exit',code=>reject(new Error(`Firefox exited ${code}`)));firefox.stderr.on('data',data=>{const address=String(data).match(/WebDriver BiDi listening on (ws:\/\/127\.0\.0\.1:\d+)/i)?.[1];if(address){clearTimeout(timer);resolve(address+'/session');}});});
  socket=new WebSocket(url);await once(socket,'open');let sequence=0;const pending=new Map();
  socket.addEventListener('message',({data})=>{const value=JSON.parse(data),request=pending.get(value.id);if(!request)return;pending.delete(value.id);clearTimeout(request.timer);if(value.type==='success')request.resolve(value.result);else request.reject(new Error(`${request.method}: ${value.error} ${value.message}`));});
  const command=(method,params={})=>new Promise((resolve,reject)=>{const id=++sequence,timer=setTimeout(()=>{pending.delete(id);reject(new Error(`${method} timed out`));},15000);pending.set(id,{resolve,reject,timer,method});socket.send(JSON.stringify({id,method,params}));});
  const {capabilities}=await command('session.new',{capabilities:{}});report.version=capabilities.browserVersion;
  const {contexts}=await command('browsingContext.getTree'),[{context}]=contexts;
  const evaluate=async expression=>{const response=await command('script.evaluate',{expression,target:{context},awaitPromise:true});if(response.type!=='success')throw new Error(response.exceptionDetails?.text);return response.result.value;};
  async function wait(expression){for(let i=0;i<120;i++){const value=await evaluate(expression);if(value)return value;await delay(40);}throw new Error(`Firefox UI timeout: ${expression}`);}
  const click=async selector=>{const point=JSON.parse(await wait(`(()=>{const r=document.querySelector(${JSON.stringify(selector)})?.getBoundingClientRect();return r?.width?JSON.stringify({x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)}):''})()`));await command('input.performActions',{context,actions:[{type:'pointer',id:'mouse',parameters:{pointerType:'mouse'},actions:[{type:'pointerMove',origin:'viewport',duration:0,...point},{type:'pointerDown',button:0},{type:'pointerUp',button:0}]}]});};
  const key=async value=>command('input.performActions',{context,actions:[{type:'key',id:'keyboard',actions:[{type:'keyDown',value},{type:'keyUp',value}]}]});
  await command('browsingContext.setViewport',{context,viewport:{width:1440,height:900},devicePixelRatio:1});
  await command('browsingContext.navigate',{context,url:base+'/support/',wait:'interactive'});
  await wait("Boolean(document.querySelector('[data-desktop-enhancement=\"ready\"]'))");
  await click('[data-window-id="support"] .studio-window__controls button');
  await wait("document.querySelector('[data-window-id=\"support\"]')?.dataset.state==='closed'");
  await evaluate(`localStorage.setItem('same-studio-2048-v1',JSON.stringify({version:1,tiles:[{id:1,cell:0,value:2},{id:2,cell:3,value:2}],nextId:3,score:0,best:0,moves:0,continued:false}));true`);
  await click('[data-dock-id="game"]');await click('[data-game-id="game-2048"]');
  await wait("document.querySelector('.tile-game')?.dataset.saveState==='ready'&&document.querySelector('[data-window-id=\"game-2048\"]')?.dataset.windowMotion==='idle'");
  const inspect=()=>{
    const root=document.querySelector('.tile-game');window.__firefoxTile={frames:[],trusted:[],errors:[]};const qa=window.__firefoxTile;
    window.addEventListener('error',event=>qa.errors.push(event.message));window.addEventListener('unhandledrejection',event=>qa.errors.push(String(event.reason)));
    root.addEventListener('keydown',event=>qa.trusted.push({key:event.key,trusted:event.isTrusted}),true);
    qa.start=()=>{const start=performance.now();const frame=()=>{qa.frames.push({ms:performance.now()-start,phase:root.dataset.motion,tiles:[...root.querySelectorAll('.tile-piece[data-tile-id]')].map(el=>({id:Number(el.dataset.tileId),value:Number(el.dataset.tileValue),cell:Number(el.dataset.coordinate),x:el.getBoundingClientRect().x})),animations:root.getAnimations({subtree:true}).map(a=>({id:a.id,duration:a.effect.getTiming().duration}))});if(performance.now()-start<650)requestAnimationFrame(frame);};requestAnimationFrame(frame);};
    return JSON.stringify({width:innerWidth,height:innerHeight,dpr:devicePixelRatio,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches});
  };
  report.environment=JSON.parse(await evaluate('('+inspect.toString()+')()'));check('isolated Firefox explicitly exercises normal motion',!report.environment.reduced);
  await click('.tile-board');await evaluate('window.__firefoxTile.start();true');await key('\uE012');
  await wait("(()=>{const data=document.querySelector('.tile-game')?.dataset;return data?.motion==='idle'&&data?.moves==='1'&&data?.saveState==='ready';})()");await delay(400);
  report.frames=JSON.parse(await evaluate('JSON.stringify(window.__firefoxTile.frames)'));
  const moving=report.frames.filter(f=>f.phase==='sliding');
  check('Firefox source values survive real trusted slide',moving.length>=2&&moving.every(f=>f.tiles.length===2&&f.tiles.every(t=>t.value===2)));
  check('Firefox has physical in-between tile positions',Math.abs(moving[0].tiles.find(t=>t.id===2).x-moving.at(-1).tiles.find(t=>t.id===2).x)>10);
  check('Firefox executes slide merge spawn WAAPI',report.frames.some(f=>f.animations.some(a=>a.id.startsWith('tile-slide:')))&&report.frames.some(f=>f.animations.some(a=>a.id.startsWith('tile-merge:')))&&report.frames.some(f=>f.animations.some(a=>a.id.startsWith('tile-spawn:'))));
  const saveParameters=JSON.stringify(browserGameSaveParameters('same-studio-2048-v1'));
  const state=JSON.parse(await evaluate(`(${readGameSave})(${saveParameters}).then(value=>JSON.stringify(value))`));check('Firefox real engine score is four and DOM settles',state.score===4&&state.moves===1&&JSON.parse(await evaluate("JSON.stringify([...document.querySelectorAll('.tile-piece[data-tile-id]')].map(el=>Number(el.dataset.tileValue)).sort((a,b)=>a-b))")).join(',')==='2,4');
  await click('[data-tile-action="records"]');await wait("Boolean(document.querySelector('[data-tile-panel=\"records\"]'))");await key('\uE00C');
  await wait("!document.querySelector('[data-tile-panel=\"records\"]')");check('Firefox records dialog supports trusted Escape',true);
  for(const [width,height]of[[390,844],[844,390]]){await command('browsingContext.setViewport',{context,viewport:{width,height},devicePixelRatio:1});await delay(240);const layout=JSON.parse(await evaluate(`(()=>{const el=document.querySelector('.tile-game'),b=el.querySelector('.tile-board').getBoundingClientRect(),host=el.closest('.studio-window__content');return JSON.stringify({width:innerWidth,height:innerHeight,board:[b.width,b.height],client:[host.clientWidth,host.clientHeight],scroll:[host.scrollWidth,host.scrollHeight]});})()`));check(`Firefox ${width}x${height} keeps square board and no ordinary scroll`,Math.abs(layout.board[0]-layout.board[1])<.2&&layout.scroll[0]<=layout.client[0]+1&&layout.scroll[1]<=layout.client[1]+1,layout);}
  await command('browsingContext.setViewport',{context,viewport:{width:1440,height:900},devicePixelRatio:1});await delay(240);
  const screenshot=await command('browsingContext.captureScreenshot',{context,origin:'viewport'});await writeFile(resolve(output,'firefox.png'),Buffer.from(screenshot.data,'base64'));
  report.inputs=JSON.parse(await evaluate('JSON.stringify(window.__firefoxTile.trusted)'));check('all Firefox keyboard input events are trusted',report.inputs.every(e=>e.trusted));report.errors=JSON.parse(await evaluate('JSON.stringify(window.__firefoxTile.errors)'));check('no Firefox runtime errors',report.errors.length===0);
  report.status='PASS';await command('browser.close');
}catch(error){report.status='FAIL';report.error=error.stack||error.message;process.exitCode=1;}
finally{socket?.close();if(firefox.exitCode===null)firefox.kill();await writeFile(resolve(output,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({status:report.status,version:report.version,checks:report.checks.length,error:report.error}));}
