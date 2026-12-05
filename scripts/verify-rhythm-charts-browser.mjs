import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import { readBrowserGameSave } from './fixtures/read-browser-game-save.mjs';
import {RHYTHM_SONGS,getRhythmChart} from '../app/components/play/games/rhythmSongs.ts';
const args=process.argv.slice(2),opt=(k,f)=>args.includes(k)?args[args.indexOf(k)+1]:f;
const base=opt('--url','http://127.0.0.1:3002'),output=resolve(opt('--output','outputs/rhythm-pop/all-charts'));
const rhythmKey='same-studio-rhythm-v2';
assert.ok(['localhost','127.0.0.1','[::1]'].includes(new URL(base).hostname));await mkdir(output,{recursive:true});
process.env.PLAYWRIGHT_BROWSERS_PATH??=resolve('outputs/tools/dock-playwright/browsers');
let pw;try{pw=await import('playwright');}catch(e){if(e.code!=='ERR_MODULE_NOT_FOUND')throw e;pw=await import(pathToFileURL(resolve('outputs/tools/dock-playwright/node_modules/playwright/index.mjs')).href);}
const browser=await pw.chromium.launch({channel:'msedge'}),context=await browser.newContext({viewport:{width:1440,height:900},reducedMotion:'no-preference',locale:'en-US',recordVideo:args.includes('--no-video')?undefined:{dir:resolve(output,'video'),size:{width:1440,height:900}}});
await context.addCookies([{name:'same-studio-locale-v1',value:'en',url:base}]);
await context.addInitScript(()=>{window.__songSources=[];const original=AudioBufferSourceNode.prototype.start;AudioBufferSourceNode.prototype.start=function(...args){if(this.buffer?.duration>60&&!(this.context instanceof OfflineAudioContext))window.__songSources.push({node:this,args});return original.apply(this,args);};});
const page=await context.newPage(),report={status:'RUNNING',version:browser.version(),input:'synthetic DOM keyboard events at actual audio-clock times; isolated QA storage',charts:[],errors:[]};page.on('pageerror',e=>report.errors.push(e.message));
const root=page.locator('[data-arcade="rhythm"]');
const requestedSong=opt('--song',null),requestedLevel=opt('--level',null);
assert.ok(!requestedSong||RHYTHM_SONGS.some(s=>s.id===requestedSong));assert.ok(!requestedLevel||['easy','normal','hard','expert'].includes(requestedLevel));
async function phase(p){await page.waitForFunction(p=>document.querySelector('[data-arcade="rhythm"]')?.dataset.phase===p,p,{timeout:45000});}
try{
 await page.goto(base);await page.waitForFunction(()=>document.querySelectorAll('[data-dock-id]').length===8&&!document.documentElement.hasAttribute('data-cinematic-intro'));await page.locator('[data-dock-id="game"]').click();await page.locator('[data-game-id="rhythm"]').click();await root.waitFor();
 for(const song of RHYTHM_SONGS){
  if(requestedSong&&song.id!==requestedSong)continue;
  while(await root.getAttribute('data-song')!==song.id)await root.locator('[data-rhythm-action="next"]').click();
  for(const [index,level] of ['easy','normal','hard','expert'].entries()){
   if(requestedLevel&&level!==requestedLevel)continue;
   if(args.includes('--smoke')&&index>0)continue;
   const chart=getRhythmChart(song.id,level);await root.locator('.rhythm-levels button').nth(index).click();await root.locator('.rhythm-play').click();await phase('playing');await root.locator('.rhythm-board').focus();
   const started=Date.now();const data=await page.evaluate(({notes,duration})=>new Promise(resolve=>{
    const source=window.__songSources.at(-1),context=source.node.context,anchor=source.args[0],keys=['KeyD','KeyF','KeyJ','KeyK'],processed=new Set(),holds=new Map(),timing=[],frames=[],geometry=[];let last=performance.now();const start=last;
    const dispatch=(kind,lane)=>{const code=keys[lane];document.querySelector('.rhythm-board')?.dispatchEvent(new KeyboardEvent(kind,{code,key:code.slice(3).toLowerCase(),bubbles:true,cancelable:true}));};
    function clock(){const now=performance.now(),stamp=context.getOutputTimestamp?.();return Math.min(context.currentTime,stamp?.contextTime>0&&Math.abs(now-stamp.performanceTime)<1000?stamp.contextTime+(now-stamp.performanceTime)/1000:context.currentTime)-anchor;}
    function frame(){const now=performance.now(),time=clock(),root=document.querySelector('[data-arcade="rhythm"]');frames.push(now-last);last=now;
     if(root?.dataset.phase==='results'){resolve({inputs:processed.size,timing,geometry,frames,elapsed:now-start,score:Number(root.dataset.score),total:Number(root.querySelector('.rhythm-results').dataset.resultTotal),counts:[...root.querySelectorAll('.rhythm-breakdown dd')].slice(-4).map(e=>Number(e.textContent.replace(/[^\d]/g,'')))});return;}
     if(root?.dataset.phase!=='playing'){resolve({error:'Game interrupted',phase:root?.dataset.phase});return;}
     for(const [lane,end] of holds)if(time>=end){dispatch('keyup',lane);holds.delete(lane);}
     for(const n of notes){if(processed.has(n.id)||time<n.time)continue;processed.add(n.id);timing.push((time-n.time)*1000);
      if(n.id===0||Math.abs(n.time-duration/2)<.2||n.id===notes.length-1){const node=root.querySelector(`[data-note="${n.id}"]`),line=root.querySelector('.rhythm-line');if(node&&line){const r=node.getBoundingClientRect();geometry.push({note:n.id,time,target:n.time,errorPx:r.top+r.height/2-line.getBoundingClientRect().top});}}
      dispatch('keydown',n.lane);if(n.endTime!==undefined)holds.set(n.lane,n.endTime);else dispatch('keyup',n.lane);
     }
     if(now-start>(duration+8)*1000){resolve({error:'Full-song timeout',time,inputs:processed.size});return;}
     requestAnimationFrame(frame);
    }requestAnimationFrame(frame);
   }),{notes:chart.notes,duration:song.duration});
   assert.ok(!data.error,JSON.stringify(data));assert.equal(data.inputs,chart.notes.length);assert.equal(data.total,chart.notes.length);assert.equal(data.counts.reduce((a,b)=>a+b,0),chart.notes.length);assert.ok(data.score>0);assert.equal(data.counts[3],0,'All audio-clock test inputs must be judged; no missing hold completion');
   const sorted=data.frames.slice(1).sort((a,b)=>a-b);const record={song:song.id,level,noteCount:chart.notes.length,holds:chart.notes.filter(n=>n.endTime!==undefined).length,...data,wallMs:Date.now()-started,frameStats:{median:sorted[Math.floor(sorted.length/2)],p95:sorted[Math.floor(sorted.length*.95)],max:sorted.at(-1)}};report.charts.push(record);
   await page.locator('[data-arcade="rhythm"][data-save-status="ready"]').waitFor();
   const saved=await readBrowserGameSave(page,rhythmKey),stored=saved.records[`${song.id}:${level}:chart${chart.version}:score1`];assert.equal(stored.points,data.score);assert.equal(stored.plays,1);assert.equal(stored.grade,'S');record.stored=stored;await page.waitForTimeout(260);
   await page.screenshot({path:resolve(output,`${song.id}-${level}-results.png`)});await writeFile(resolve(output,'progress.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({song:song.id,level,score:data.score,counts:data.counts,wallMs:record.wallMs}));
   await root.locator('[data-rhythm-action="menu"]').click();await phase('menu');
  }
 }
 assert.equal(report.errors.length,0);report.saved=await readBrowserGameSave(page,rhythmKey);await page.reload();await page.waitForFunction(()=>document.querySelectorAll('[data-dock-id]').length===8&&!document.documentElement.hasAttribute('data-cinematic-intro'));assert.deepEqual(await readBrowserGameSave(page,rhythmKey),report.saved);report.reloadPreserved=true;report.status='PASS';
}catch(e){report.status='FAIL';report.error=String(e);await page.screenshot({path:resolve(output,'failed.png')}).catch(()=>{});process.exitCode=1;}
finally{await context.close();await browser.close();await writeFile(resolve(output,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({status:report.status,charts:report.charts.length,error:report.error}));}
