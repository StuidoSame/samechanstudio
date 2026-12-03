import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {build} from 'esbuild';
const args=process.argv.slice(2),option=(k,f)=>args.includes(k)?args[args.indexOf(k)+1]:f;
const output=resolve(option('--output','outputs/rhythm-pop/music'));await mkdir(output,{recursive:true});
let pw;try{pw=await import('playwright');}catch(e){if(e.code!=='ERR_MODULE_NOT_FOUND')throw e;pw=await import(pathToFileURL(resolve('outputs/tools/dock-playwright/node_modules/playwright/index.mjs')).href);}
const bundle=await build({stdin:{contents:"import {renderRhythmAudio} from './app/components/play/games/rhythmAudio.ts';import {RHYTHM_SONGS,composeRhythmSong} from './app/components/play/games/rhythmSongs.ts';globalThis.rhythmMusicQA={renderRhythmAudio,RHYTHM_SONGS,composeRhythmSong};",resolveDir:process.cwd()},bundle:true,write:false,format:'iife',platform:'browser',logLevel:'silent'});
const browser=await pw.chromium.launch({channel:'msedge'}),page=await browser.newPage();
const report={status:'RUNNING',browser:browser.version(),tracks:[],listeningReview:'UNKNOWN: signal inspection is not a listening review'};
try{
 await page.goto('about:blank');await page.addScriptTag({content:bundle.outputFiles[0].text});
 const ids=await page.evaluate(()=>rhythmMusicQA.RHYTHM_SONGS.map(s=>s.id));
 for(const id of ids){
  const data=await page.evaluate(async id=>{const {renderRhythmAudio,RHYTHM_SONGS,composeRhythmSong}=rhythmMusicQA,song=RHYTHM_SONGS.find(s=>s.id===id),start=performance.now(),b=await renderRhythmAudio(song),renderMs=performance.now()-start;
   const channels=Array.from({length:b.numberOfChannels},(_,i)=>b.getChannelData(i));let peak=0,sum=0,clipped=0,nonfinite=0;const seconds=[];let hash=2166136261;
   for(let i=0;i<b.length;i++){const v=channels[0][i];hash=Math.imul(hash^Math.round(v*32767),16777619)>>>0;for(const ch of channels){const a=Math.abs(ch[i]);peak=Math.max(peak,a);sum+=a*a;if(a>=1)clipped++;if(!Number.isFinite(a))nonfinite++;}}
   for(let s=0;s<b.duration;s++){let energy=0,n=0;for(let i=s*b.sampleRate;i<Math.min(b.length,(s+1)*b.sampleRate);i++){energy+=channels[0][i]**2;n++;}seconds.push(Math.sqrt(energy/n));}
   const samples=Math.min(Math.floor(song.previewDuration*b.sampleRate),b.length-Math.floor(song.previewStart*b.sampleRate)),bytes=new ArrayBuffer(44+samples*2*b.numberOfChannels),view=new DataView(bytes);const ascii=(at,s)=>[...s].forEach((c,i)=>view.setUint8(at+i,c.charCodeAt(0)));
   ascii(0,'RIFF');view.setUint32(4,bytes.byteLength-8,true);ascii(8,'WAVE');ascii(12,'fmt ');view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,b.numberOfChannels,true);view.setUint32(24,b.sampleRate,true);view.setUint32(28,b.sampleRate*b.numberOfChannels*2,true);view.setUint16(32,b.numberOfChannels*2,true);view.setUint16(34,16,true);ascii(36,'data');view.setUint32(40,bytes.byteLength-44,true);
   for(let i=0;i<samples;i++)for(let c=0;c<b.numberOfChannels;c++)view.setInt16(44+(i*b.numberOfChannels+c)*2,Math.round(Math.max(-1,Math.min(1,channels[c][Math.floor(song.previewStart*b.sampleRate)+i]))*32767),true);
   let binary='';const u=new Uint8Array(bytes);for(let i=0;i<u.length;i+=8192)binary+=String.fromCharCode(...u.subarray(i,i+8192));
   return{song,renderMs,duration:b.duration,sampleRate:b.sampleRate,channels:b.numberOfChannels,pcmBytes:b.length*b.numberOfChannels*4,peak,rms:Math.sqrt(sum/b.length/b.numberOfChannels),clipped,nonfinite,hash,seconds,voices:[...new Set(composeRhythmSong(id).map(e=>e.voice))],events:composeRhythmSong(id).length,wav:btoa(binary)};
  },id);
  await writeFile(resolve(output,`${id}-preview.wav`),Buffer.from(data.wav,'base64'));delete data.wav;report.tracks.push(data);
  assert.ok(data.duration>=60&&data.duration<=120&&Math.abs(data.duration-data.song.duration)<1/data.sampleRate);
  assert.ok(data.peak>.1&&data.peak<1&&data.clipped===0&&data.nonfinite===0&&data.rms>.005);
  assert.ok(data.voices.includes('lead')&&data.voices.includes('bass')&&data.voices.includes('kick')&&data.voices.includes('snare')&&data.voices.includes('chord'));
  console.log(JSON.stringify({id,duration:data.duration,peak:data.peak,rms:data.rms,renderMs:data.renderMs}));
 }
 assert.equal(new Set(report.tracks.map(t=>t.hash)).size,4);report.status='PASS';
}catch(error){report.status='FAIL';report.error=String(error);process.exitCode=1;}
finally{await browser.close();await writeFile(resolve(output,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({status:report.status,error:report.error}));}
