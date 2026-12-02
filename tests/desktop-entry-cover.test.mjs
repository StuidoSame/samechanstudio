import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import { bootstrapDesktopEntryCover, createDesktopEntryCoverScript } from '../app/components/documents/desktopEntryCover.ts';

function fixture(failure=false){
 const handlers=new Map(),timers=new Map();let sequence=0;
 const host={ document:{documentElement:{dataset:{}}, fallback:{hidden:false,inert:false}},
 addEventListener(type,fn){if(!handlers.has(type))handlers.set(type,new Set());handlers.get(type).add(fn);},
 removeEventListener(type,fn){handlers.get(type)?.delete(fn);},
 setTimeout(fn,ms){if(failure)throw new Error('timer unavailable');timers.set(++sequence,{fn,ms});return sequence;},clearTimeout(id){timers.delete(id);},
 emit(type){for(const fn of [...(handlers.get(type)??[])])fn({type});},
 get listeners(){return [...handlers.values()].reduce((sum,set)=>sum+set.size,0);}
 };
 return{host,timers,clean(){assert.equal(timers.size,0);assert.equal(host.listeners,0);assert.equal(host.document.fallback.hidden,false);assert.equal(host.document.fallback.inert,false);}};
}

test('serialized cosmetic bootstrap has a bounded deadline and never locks the actual fallback',()=>{
 const f=fixture();vm.runInNewContext(createDesktopEntryCoverScript(),{window:f.host});
 assert.equal(f.host.document.documentElement.dataset.desktopEntryCover,'pending');
 const [timer]=f.timers.values();assert.ok(timer.ms>0&&timer.ms<=1200);timer.fn();
 assert.equal(f.host.document.documentElement.dataset.desktopEntryCover,'complete');f.clean();
});
for(const type of ['pointerdown','keydown','error','unhandledrejection','same-studio:desktop-ready'])test(`${type} immediately releases the cover and all timers/listeners`,()=>{
 const f=fixture();bootstrapDesktopEntryCover(f.host);f.host.emit(type);
 assert.equal(f.host.document.documentElement.dataset.desktopEntryCover,'complete');f.clean();
});
test('an initialization failure cleans installed listeners and leaves the document accessible',()=>{
 const f=fixture(true);bootstrapDesktopEntryCover(f.host);
 assert.equal(f.host.document.documentElement.dataset.desktopEntryCover,'complete');f.clean();
});
test('CSS independently releases the cosmetic cover when JavaScript stops after bootstrap',async()=>{
 const css=await readFile(new URL('../app/components/documents/document-entry.css',import.meta.url),'utf8');
 assert.match(css,/\.document-desktop-cover\s*\{[^}]*visibility:\s*hidden;[^}]*opacity:\s*0;[^}]*pointer-events:\s*none;/);
 const pending=css.match(/html\[data-desktop-entry-cover="pending"\] \.document-desktop-cover\s*\{([^}]*)\}/)?.[1];
 assert.match(pending,/animation:\s*document-desktop-cover 1200ms linear;/);
 assert.doesNotMatch(pending,/forwards|infinite|visibility:|opacity:/);
 assert.match(css,/@keyframes document-desktop-cover\s*\{[^}]+\} 100%\s*\{\s*visibility:\s*hidden;\s*opacity:\s*0;/);
});
