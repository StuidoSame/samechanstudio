import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const args=process.argv.slice(2);
const option=(name,fallback)=>args.includes(name)?args[args.indexOf(name)+1]:fallback;
const base=option('--url','http://127.0.0.1:3002');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(new URL(base).hostname),'Firefox QA only targets a loopback preview');
const output=resolve(option('--output','outputs/rhythm-pop/firefox'));
const candidates=[
  process.env.FIREFOX_BINARY,
  process.platform==='win32'?resolve(process.env.ProgramFiles||'C:/Program Files','Mozilla Firefox/firefox.exe'):
    process.platform==='darwin'?'/Applications/Firefox.app/Contents/MacOS/firefox':'/usr/bin/firefox',
].filter(Boolean);
const binary=candidates.find(path=>existsSync(path));
assert.ok(binary,'Use an installed Firefox through FIREFOX_BINARY; this runner never downloads a browser');
const profile=resolve(output,'qa-profile');
await mkdir(profile,{recursive:true});
await writeFile(resolve(profile,'user.js'),[
  'user_pref("browser.startup.page",0);','user_pref("app.update.enabled",false);','user_pref("toolkit.telemetry.enabled",false);',
  'user_pref("network.captive-portal-service.enabled",false);','user_pref("browser.shell.checkDefaultBrowser",false);','user_pref("ui.prefersReducedMotion",0);',
].join('\n'));

const report={status:'RUNNING',engine:'installed Firefox via WebDriver BiDi',checks:[],errors:[],inputs:[],layouts:[],audio:[]};
const check=(name,passed,details={})=>{report.checks.push({name,passed:Boolean(passed),...details});assert.ok(passed,name);};
const firefox=spawn(binary,['--headless','--no-remote','--profile',profile,'--remote-debugging-port','0'],{windowsHide:true});
let socket,command;
try{
  const url=await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(new Error('Firefox BiDi startup timed out')),12000);
    firefox.once('error',reject);
    firefox.once('exit',code=>reject(new Error(`Firefox exited ${code}`)));
    firefox.stderr.on('data',data=>{
      const address=String(data).match(/WebDriver BiDi listening on (ws:\/\/127\.0\.0\.1:\d+)/i)?.[1];
      if(address){clearTimeout(timer);resolve(address+'/session');}
    });
  });
  socket=new WebSocket(url);
  await once(socket,'open');
  let sequence=0;
  const pending=new Map();
  socket.addEventListener('message',({data})=>{
    const value=JSON.parse(data),request=pending.get(value.id);
    if(!request)return;
    pending.delete(value.id);clearTimeout(request.timer);
    if(value.type==='success')request.resolve(value.result);
    else request.reject(new Error(`${request.method}: ${value.error} ${value.message}`));
  });
  command=(method,params={})=>new Promise((resolve,reject)=>{
    const id=++sequence,timer=setTimeout(()=>{pending.delete(id);reject(new Error(`${method} timed out`));},30000);
    pending.set(id,{resolve,reject,timer,method});socket.send(JSON.stringify({id,method,params}));
  });
  const {capabilities}=await command('session.new',{capabilities:{}});
  report.version=capabilities.browserVersion;
  const {contexts}=await command('browsingContext.getTree');
  const [{context}]=contexts;
  const evaluate=async expression=>{
    const wrapped=`(() => { const value=(${expression}); return JSON.stringify(value===undefined?null:value); })()`;
    const response=await command('script.evaluate',{expression:wrapped,target:{context},awaitPromise:true});
    if(response.type!=='success')throw new Error(response.exceptionDetails?.text);
    const encoded=response.result?.value;
    if(typeof encoded!=='string')throw new Error(`BiDi JSON evaluation returned ${response.result?.type??typeof encoded}`);
    return JSON.parse(encoded);
  };
  async function wait(expression,timeout=30000){
    const end=Date.now()+timeout;
    while(Date.now()<end){const value=await evaluate(expression);if(value)return value;await delay(45);}
    throw new Error(`Firefox UI timeout: ${expression}`);
  }
  const click=async selector=>{
    const point=JSON.parse(await wait(`(()=>{const r=document.querySelector(${JSON.stringify(selector)})?.getBoundingClientRect();return r?.width&&r?.height?JSON.stringify({x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)}):''})()`));
    await command('input.performActions',{context,actions:[{type:'pointer',id:'mouse',parameters:{pointerType:'mouse'},actions:[
      {type:'pointerMove',origin:'viewport',duration:0,...point},{type:'pointerDown',button:0},{type:'pointerUp',button:0},
    ]}]});
  };
  const keyDown=value=>command('input.performActions',{context,actions:[{type:'key',id:'keyboard',actions:[{type:'keyDown',value}]}]});
  const keyUp=value=>command('input.performActions',{context,actions:[{type:'key',id:'keyboard',actions:[{type:'keyUp',value}]}]});
  const key=async value=>{await keyDown(value);await keyUp(value);};
  const waitPhase=phase=>wait(`document.querySelector('[data-arcade="rhythm"]')?.dataset.phase===${JSON.stringify(phase)}`);
  await command('browsingContext.setViewport',{context,viewport:{width:1440,height:900},devicePixelRatio:1});
  await command('script.addPreloadScript',{functionDeclaration:`() => {
    if (window.__rhythmFirefoxInstrumented) return;
    window.__rhythmFirefoxInstrumented = true;
    window.__rhythmFirefoxQA = { contexts: [], starts: [], stops: [], trusted: [], errors: [] };
    const qa = window.__rhythmFirefoxQA;
    window.addEventListener('error', event => qa.errors.push(event.message || String(event.error)));
    window.addEventListener('unhandledrejection', event => qa.errors.push(String(event.reason)));
    const Native = window.AudioContext || window.webkitAudioContext;
    if (Native) {
      const Instrumented = function(...args) { const context = new Native(...args); qa.contexts.push(context); return context; };
      Instrumented.prototype = Native.prototype;
      if (window.AudioContext) window.AudioContext = Instrumented; else window.webkitAudioContext = Instrumented;
    }
    if (window.AudioBufferSourceNode) {
      const proto = AudioBufferSourceNode.prototype, start = proto.start, stop = proto.stop;
      proto.start = function(...args) {
        if (!(window.OfflineAudioContext && this.context instanceof OfflineAudioContext)) qa.starts.push({ at: this.context.currentTime, duration: this.buffer?.duration, args });
        return start.apply(this,args);
      };
      proto.stop = function(...args) {
        if (!(window.OfflineAudioContext && this.context instanceof OfflineAudioContext)) qa.stops.push({ at: this.context.currentTime, args });
        return stop.apply(this,args);
      };
    }
  }`});
  await command('browsingContext.navigate',{context,url:base+'/support/',wait:'interactive'});
  await wait("Boolean(document.querySelector('[data-desktop-enhancement=\"ready\"]'))");
  // This profile belongs to this QA runner; make repeated runs deterministic.
  await evaluate("(() => { localStorage.removeItem('same-studio-rhythm-v2'); return true; })()");
  await evaluate(`(() => { const root=document.querySelector('[data-arcade="rhythm"]'); return Boolean(root); })()`);
  await click('[data-window-id="support"] .studio-window__controls button');
  await wait("document.querySelector('[data-window-id=\"support\"]')?.dataset.state==='closed'");
  await click('[data-dock-id="game"]');
  await click('[data-game-id="rhythm"]');
  await wait("Boolean(document.querySelector('[data-arcade=\"rhythm\"]'))&&document.querySelector('[data-window-id=\"rhythm\"]')?.dataset.windowMotion==='idle'");
  const audioAtOpen=await evaluate('window.__rhythmFirefoxQA.contexts.length + window.__rhythmFirefoxQA.starts.length');
  check('opening Rhythm creates no AudioContext or audio source',audioAtOpen===0,{audioAtOpen});
  const summary=await evaluate(`(() => {
    const root=document.querySelector('[data-arcade="rhythm"]');
    const qa=window.__rhythmFirefoxQA;
    root.addEventListener('keydown',event=>qa.trusted.push({type:'keydown',code:event.code,trusted:event.isTrusted}),true);
    root.addEventListener('keyup',event=>qa.trusted.push({type:'keyup',code:event.code,trusted:event.isTrusted}),true);
    return {song:root.dataset.song,phase:root.dataset.phase,audioContexts:qa.contexts.length,audioStarts:qa.starts.length,
      viewport:[innerWidth,innerHeight],reduced:matchMedia('(prefers-reduced-motion: reduce)').matches};
  })()`);
  report.environment=summary;
  check('Firefox QA profile uses normal motion',!summary.reduced,summary);
  check('Rhythm opens on the first registered track',summary.song==='candy-rush'&&summary.phase==='menu');
  await command('browsingContext.captureScreenshot',{context,origin:'viewport'}).then(result=>writeFile(resolve(output,'menu-desktop.png'),Buffer.from(result.data,'base64')));

  const songs=['candy-rush','neon-drive','pixel-party','hypernova'];
  for(const [index,song] of songs.entries()){
    const actual=await evaluate("document.querySelector('[data-arcade=\"rhythm\"]')?.dataset.song");
    check(`Firefox song carousel ${song}`,actual===song,{actual});
    check(`${song} keeps four difficulty charts`,await evaluate("document.querySelectorAll('[data-arcade=\"rhythm\"] .rhythm-levels button').length")===4);
    if(index<songs.length-1){await click('[data-rhythm-action="next"]');await wait(`document.querySelector('[data-arcade="rhythm"]')?.dataset.song===${JSON.stringify(songs[index+1])}`);}
  }
  for(const panel of ['records','help','settings']){
    await click(`[data-rhythm-action="${panel}"]`);
    const opened=await wait("document.querySelector('[data-arcade=\"rhythm\"] [role=\"dialog\"]')?.getAttribute('aria-modal')==='true'");
    const title=await evaluate("document.querySelector('[data-arcade=\"rhythm\"] [role=\"dialog\"]')?.getAttribute('aria-labelledby')");
    check(`${panel} opens a named modal`,opened&&Boolean(title));
    await key(String.fromCharCode(0xe00c));
    await wait(`!document.querySelector('[data-rhythm-action="${panel}"]')?.closest('[inert]')`);
    await wait(`document.activeElement===document.querySelector('[data-rhythm-action="${panel}"]')`);
    const focus=await evaluate(`document.activeElement===document.querySelector('[data-rhythm-action="${panel}"]')`);
    check(`${panel} closes with Escape and restores focus`,focus);
  }

  const audioAvailable=await evaluate('Boolean(window.AudioContext||window.webkitAudioContext)');
  report.audioAvailability=audioAvailable?'Web Audio API available':'Web Audio API unavailable';
  if(!audioAvailable){
    await click('[data-rhythm-action="preview"]');
    await wait("Boolean(document.querySelector('[data-arcade=\"rhythm\"] .rhythm-error[role=\"alert\"]'))");
    const failure=await evaluate("({phase:document.querySelector('[data-arcade=\"rhythm\"]')?.dataset.phase,starts:window.__rhythmFirefoxQA.starts.length})");
    check('missing Web Audio shows an error without fake playback',failure.phase==='menu'&&failure.starts===0,failure);
    const shot=await command('browsingContext.captureScreenshot',{context,origin:'viewport'});
    await writeFile(resolve(output,'audio-unavailable.png'),Buffer.from(shot.data,'base64'));
    report.status='PARTIAL';
  } else {
  // Verify a real native click starts a generated song buffer and can stop it.
  await click('[data-rhythm-action="preview"]');
  await wait("document.querySelector('[data-rhythm-action=\"preview\"]')?.getAttribute('aria-pressed')==='true'",90000);
  const preview=await wait('window.__rhythmFirefoxQA.starts.some(source=>source.duration>60)',90000);
  const audioStart=await evaluate('window.__rhythmFirefoxQA.starts.find(source=>source.duration>60)');
  report.audio.push({kind:'preview',source:audioStart});
  check('explicit Preview starts a 60-second song buffer',preview&&audioStart.duration>=60);
  await click('[data-rhythm-action="preview"]');
  await wait("document.querySelector('[data-rhythm-action=\"preview\"]')?.getAttribute('aria-pressed')==='false'");
  await wait('window.__rhythmFirefoxQA.stops.length>0');
  check('explicit Preview toggle stops audio',await evaluate('window.__rhythmFirefoxQA.stops.length>0'));
  await click('[data-rhythm-action="previous"]');
  await wait("document.querySelector('[data-arcade=\"rhythm\"]')?.dataset.song==='pixel-party'");
  await click('[data-rhythm-action="next"]');
  await wait("document.querySelector('[data-arcade=\"rhythm\"]')?.dataset.song==='hypernova'");
  await click('[data-rhythm-action="previous"]');
  await wait("document.querySelector('[data-arcade=\"rhythm\"]')?.dataset.song==='pixel-party'");
  await click('[data-rhythm-action="previous"]');
  await wait("document.querySelector('[data-arcade=\"rhythm\"]')?.dataset.song==='neon-drive'");
  await click('[data-rhythm-action="previous"]');
  await wait("document.querySelector('[data-arcade=\"rhythm\"]')?.dataset.song==='candy-rush'");

  // At phone and low landscape sizes, measure the actual active window content and playfield.
  for(const [width,height] of [[390,844],[844,390]]){
    await command('browsingContext.setViewport',{context,viewport:{width,height},devicePixelRatio:1});
    await delay(350);
    const layout=await evaluate(`(() => {
      const root=document.querySelector('[data-arcade="rhythm"]'),host=root.closest('.studio-window__content');
      const rect=element=>{const r=element?.getBoundingClientRect();return r?{x:r.x,y:r.y,width:r.width,height:r.height,right:r.right,bottom:r.bottom}:null;};
      const arena=root.querySelector('.rhythm-arena');
      return {viewport:[innerWidth,innerHeight],host:{box:rect(host),client:[host.clientWidth,host.clientHeight],scroll:[host.scrollWidth,host.scrollHeight]},
        pageScroll:[document.documentElement.scrollWidth,document.documentElement.scrollHeight],arena:rect(arena),
        controls:[...root.querySelectorAll('button')].filter(button=>button.getClientRects().length).map(rect)};
    })()`);
    report.layouts.push({phase:'menu',...layout});
    check(`Firefox ${width}×${height} menu has no outer/window scroll`,layout.host.scroll[0]<=layout.host.client[0]+1&&layout.host.scroll[1]<=layout.host.client[1]+1&&layout.pageScroll[0]<=width+1);
    check(`Firefox ${width}×${height} menu controls stay in the viewport`,layout.controls.every(item=>item.x>=-1&&item.right<=width+1));
    check(`Firefox ${width}×${height} menu elements stay in the window`,layout.controls.every(item=>item.y>=layout.host.box.y-1&&item.bottom<=layout.host.box.bottom+1));
    const screenshot=await command('browsingContext.captureScreenshot',{context,origin:'viewport'});
    await writeFile(resolve(output,`menu-${width}x${height}.png`),Buffer.from(screenshot.data,'base64'));
  }
  await command('browsingContext.setViewport',{context,viewport:{width:1440,height:900},devicePixelRatio:1});
  await delay(250);

  await click('.rhythm-play');
  await waitPhase('countdown');
  await waitPhase('playing');
  await evaluate("(()=>{document.querySelector('[data-arcade=\"rhythm\"] .rhythm-board').focus({preventScroll:true});return true;})()");
  const keyboard=['d','f','j','k'];
  for(const [lane,keyValue] of keyboard.entries()){
    await keyDown(keyValue);
    const held=await evaluate(`(() => { const root=document.querySelector('[data-arcade="rhythm"]'),lane=root.querySelectorAll('.rhythm-columns > div')[${lane}],pad=root.querySelectorAll('.rhythm-pads button')[${lane}];return {lane:lane.dataset.lane,pressed:lane.dataset.pressed,pad:pad.dataset.pressed,opacity:getComputedStyle(lane,'::after').opacity}; })()`);
    report.inputs.push({key:keyValue,stage:'held',...held});
    check(`native ${keyValue.toUpperCase()} keydown presses lane ${lane+1}`,held.pressed==='true'&&held.pad==='true',held);
    await delay(120);
    const sustained=await evaluate(`document.querySelectorAll('[data-arcade="rhythm"] .rhythm-columns > div')[${lane}]?.dataset.pressed`);
    check(`native ${keyValue.toUpperCase()} retains highlight while held`,sustained==='true');
    await keyUp(keyValue);
    const released=await evaluate(`document.querySelectorAll('[data-arcade="rhythm"] .rhythm-columns > div')[${lane}]?.dataset.pressed`);
    report.inputs.push({key:keyValue,stage:'released',pressed:released});
    check(`native ${keyValue.toUpperCase()} keyup releases its lane`,released==='false');
    await delay(180);
    const faded=await evaluate(`getComputedStyle(document.querySelectorAll('[data-arcade="rhythm"] .rhythm-columns > div')[${lane}],'::after').opacity`);
    check(`native ${keyValue.toUpperCase()} release fades lane feedback`,Number(faded)<.1,{opacity:faded});
  }
  await keyDown('d');await keyDown('f');await keyDown('j');
  const simultaneous=await evaluate("[...document.querySelectorAll('[data-arcade=\"rhythm\"] .rhythm-columns > div')].map(lane=>lane.dataset.pressed)");
  report.inputs.push({stage:'simultaneous',pressed:simultaneous});
  check('native D/F/J inputs remain independently held',[...simultaneous].slice(0,3).every(value=>value==='true')&&simultaneous[3]==='false',simultaneous);
  await keyUp('f');
  const independent=await evaluate("[...document.querySelectorAll('[data-arcade=\"rhythm\"] .rhythm-columns > div')].map(lane=>lane.dataset.pressed)");
  check('releasing F preserves independently held D and J',independent[0]==='true'&&independent[1]==='false'&&independent[2]==='true',independent);
  await keyUp('d');await keyUp('j');
  const trusted=await evaluate('window.__rhythmFirefoxQA.trusted');
  report.inputs.push(...trusted);
  check('Firefox delivered real trusted D/F/J/K keyboard events',keyboard.every((_,index)=>trusted.some(event=>event.type==='keydown'&&event.code===`Key${'DFJK'[index]}`&&event.trusted)&&trusted.some(event=>event.type==='keyup'&&event.code===`Key${'DFJK'[index]}`&&event.trusted)),trusted);
  const screenshot=await command('browsingContext.captureScreenshot',{context,origin:'viewport'});
  await writeFile(resolve(output,'gameplay-keyboard.png'),Buffer.from(screenshot.data,'base64'));

  await key(String.fromCharCode(0xe00c));
  await waitPhase('paused');
  const frozen=await evaluate(`(() => {const root=document.querySelector('[data-arcade="rhythm"]');return {score:root.dataset.score,progress:root.querySelector('progress')?.value};})()`);
  await delay(550);
  const afterPause=await evaluate(`(() => {const root=document.querySelector('[data-arcade="rhythm"]');return {score:root.dataset.score,progress:root.querySelector('progress')?.value};})()`);
  check('Escape pauses Firefox gameplay and freezes score and progress',frozen.score===afterPause.score&&frozen.progress===afterPause.progress,{frozen,afterPause});
  await click('[data-rhythm-action="resume"]');
  await waitPhase('countdown');
  await waitPhase('playing');
  check('explicit Resume restores the running match',await evaluate("document.querySelector('[data-arcade=\"rhythm\"]')?.dataset.phase==='playing'"));
  for(const [width,height] of [[390,844],[844,390]]){
    await command('browsingContext.setViewport',{context,viewport:{width,height},devicePixelRatio:1});
    await delay(350);
    const layout=await evaluate(`(() => {const root=document.querySelector('[data-arcade="rhythm"]'),host=root.closest('.studio-window__content'),arena=root.querySelector('.rhythm-arena'),pads=root.querySelector('.rhythm-pads');return {viewport:[innerWidth,innerHeight],client:[host.clientWidth,host.clientHeight],scroll:[host.scrollWidth,host.scrollHeight],arena:{width:arena.getBoundingClientRect().width,height:arena.getBoundingClientRect().height},pads:{width:pads.getBoundingClientRect().width,height:pads.getBoundingClientRect().height},targets:[...pads.querySelectorAll('button')].map(button=>{const r=button.getBoundingClientRect();return{width:r.width,height:r.height};})};})()`);
    report.layouts.push({phase:'playing',...layout});
    check(`Firefox ${width}×${height} gameplay has no ordinary outer scroll`,layout.scroll[0]<=layout.client[0]+1&&layout.scroll[1]<=layout.client[1]+1);
    check(`Firefox ${width}×${height} gameplay keeps all four input pads visible`,layout.targets.length===4&&layout.targets.every(target=>target.width>=43&&target.height>=43));
    check(`Firefox ${width}×${height} gameplay retains usable lane travel`,layout.arena.width>=200&&layout.arena.height>=48,layout.arena);
    const viewportShot=await command('browsingContext.captureScreenshot',{context,origin:'viewport'});
    await writeFile(resolve(output,`gameplay-${width}x${height}.png`),Buffer.from(viewportShot.data,'base64'));
  }
  await command('browsingContext.setViewport',{context,viewport:{width:1440,height:900},devicePixelRatio:1});
  await delay(200);
  report.audio=await evaluate('({contexts:window.__rhythmFirefoxQA.contexts.length,starts:window.__rhythmFirefoxQA.starts,stops:window.__rhythmFirefoxQA.stops.length})');
  report.errors=await evaluate('window.__rhythmFirefoxQA.errors');
  check('no unexpected Firefox runtime errors',report.errors.length===0,{errors:report.errors});
  check('explicit play audio reused a single AudioContext',report.audio.contexts===1,{contexts:report.audio.contexts});
  report.status='PASS';
  }
}catch(error){
  report.status='FAIL';report.error=error.stack||error.message;
  if(command)try{const {contexts}=await command('browsingContext.getTree');const context=contexts?.[0]?.context;if(context){const shot=await command('browsingContext.captureScreenshot',{context,origin:'viewport'});await writeFile(resolve(output,'failed.png'),Buffer.from(shot.data,'base64'));}}catch{}
  process.exitCode=1;
}finally{
  if(socket&&command)await command('browser.close').catch(()=>{});
  socket?.close();
  if(firefox.exitCode===null)firefox.kill();
  await writeFile(resolve(output,'report.json'),JSON.stringify(report,null,2));
  console.log(JSON.stringify({status:report.status,version:report.version,checks:report.checks.length,error:report.error,output}));
}
