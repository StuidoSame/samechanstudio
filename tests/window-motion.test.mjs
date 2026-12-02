import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import ts from 'typescript';
import { captureMotionSource, windowMotionFrames, createWindowMotionController, WINDOW_MOTION_DURATION } from '../app/components/desktop/windowMotion.ts';

const layout={left:210,top:100,width:940,height:650};
const base={x:200,y:50};
const dock={left:1000,top:740,width:110,height:110};
const menu={left:560,top:8,width:72,height:30};
function mapped(frame){
 const match=frame.transform.match(/translate3d\(([-\d.]+)px, ([-\d.]+)px, 0\) scale\(([-\d.]+), ([-\d.]+)\)/);
 assert.ok(match,frame.transform);
 return{left:layout.left-base.x+Number(match[1]),top:layout.top-base.y+Number(match[2]),width:layout.width*Number(match[3]),height:layout.height*Number(match[4])};
}
function sameRect(actual,expected){for(const key of ['left','top','width','height'])assert.ok(Math.abs(actual[key]-expected[key])<1e-6,`${key}: ${actual[key]} vs ${expected[key]}`);}

for(const [name,source] of [['dock',dock],['menu',menu]])test(`${name} opening maps actual source geometry to the unchanged window bounds`,()=>{
 const frames=windowMotionFrames('opening',source,layout,layout,base);
 sameRect(mapped(frames[0]),source);sameRect(mapped(frames.at(-1)),layout);
 assert.equal(frames[0].opacity,0);assert.equal(frames.at(-1).opacity,1);
 assert.ok(name==='dock'?source.top>layout.top:source.top<layout.top);
});
test('minimize ends on its actual icon/menu rectangle, including magnified aspect ratios',()=>{
 for(const destination of [dock,menu]){
 const frames=windowMotionFrames('minimizing',layout,destination,layout,base);
 sameRect(mapped(frames[0]),layout);sameRect(mapped(frames.at(-1)),destination);
 assert.equal(frames.at(-1).opacity,0);
 }
});
test('Genie narrows the edge by the launcher before the opposite edge', () => {
 const edges = (frame) => {
  const points = [...frame.clipPath.matchAll(/([\d.]+)% ([\d.]+)%/g)].map(match => [Number(match[1]), Number(match[2])]);
  const widthAt = y => { const x = points.filter(point => point[1] === y).map(point => point[0]); return Math.max(...x) - Math.min(...x); };
  return { top: widthAt(0), bottom: widthAt(100) };
 };
 const dockFrames = windowMotionFrames('minimizing', layout, dock, layout, base);
 const menuFrames = windowMotionFrames('minimizing', layout, menu, layout, base);
 const dockEdges = edges(dockFrames.find(frame => frame.offset === .5));
 const menuEdges = edges(menuFrames.find(frame => frame.offset === .5));
 assert.ok(dockEdges.bottom < dockEdges.top * .7);
 assert.ok(menuEdges.top < menuEdges.bottom * .7);
 assert.deepEqual(edges(dockFrames[0]), { top: 100, bottom: 100 });
 assert.deepEqual(edges(menuFrames.at(-1)), { top: 100, bottom: 100 });
 assert.ok(dockFrames.filter(frame => frame.offset <= .97).every(frame => frame.opacity === 1));
});
test('an interrupted close starts at the visible in-flight rectangle and retains the 180ms centered fade',()=>{
 const from={left:800,top:560,width:310,height:200};
 const frames=windowMotionFrames('closing',from,layout,layout,base);
 sameRect(mapped(frames[0]),from);
 sameRect(mapped(frames.at(-1)),{left:806.2,top:564,width:297.6,height:192});
 assert.equal(WINDOW_MOTION_DURATION.closing,180);
});
test('source capture copies the painted visual rectangle before magnification/menu geometry changes',()=>{
 let rect={...dock};const node={getBoundingClientRect:()=>rect};
 const snapshot=captureMotionSource(node,'dock',{width:1440,height:1000});rect.left=20;rect.width=30;
 sameRect(snapshot.rect,dock);
 assert.equal(captureMotionSource({getBoundingClientRect:()=>({...menu,width:0})},'menu',{width:1440,height:1000}),undefined);
 assert.equal(captureMotionSource({getBoundingClientRect:()=>({...dock,top:1400})},'dock',{width:1440,height:1000}),undefined);
});

function deferred(){let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});return{promise,resolve,reject};}
function fakeElement(rect=layout,{throwAnimate=false}={}){
 const animations=[];
 return{dataset:{},animations,rect:{...rect},getBoundingClientRect(){return this.rect;},
 animate(frames,options){
 if(throwAnimate)throw new Error('fixture animation API failure');
 const finished=deferred(),ready=deferred();
 const animation={frames,options,finished:finished.promise,ready:ready.promise,currentTime:0,onfinish:null,oncancel:null,canceled:false,
 cancel(){this.canceled=true;this.oncancel?.();finished.reject(new Error('fixture canceled'));ready.reject(new Error('fixture canceled'));},
 complete(){this.onfinish?.();finished.resolve();},becomeReady(time=0){this.currentTime=time;ready.resolve();},rejectReady(){ready.reject(new Error('fixture ready failed'));}};
 animations.push(animation);return animation;
 }};
}
function fixture(){
 let sequence=0;const timers=new Map(),activity=[];
 const clock={setTimeout(fn,ms){timers.set(++sequence,{fn,ms});return sequence;},clearTimeout(id){timers.delete(id);}};
 const controller=createWindowMotionController(clock,value=>activity.push(value));
 const element=fakeElement(),content=fakeElement();let commits=0;
 const request={id:'mapary',element,content,phase:'opening',layout,from:dock,to:layout,base,source:{kind:'dock',rect:dock},onComplete:()=>commits++};
 return{controller,element,content,request,timers,activity,get commits(){return commits;},clean(){assert.equal(controller.activeCount,0);assert.equal(timers.size,0);assert.equal(element.dataset.windowMotion,'idle');}};
}
const flush=async()=>{await Promise.resolve();await Promise.resolve();};

test('actual finish and finished promise commit once and remove all animations/timers',async()=>{
 const f=fixture();f.controller.run(f.request);
 assert.equal(f.element.animations[0].id,'native-window:mapary:opening');
 assert.equal(f.content.animations[0].id,'native-window-content:mapary:opening');
 assert.equal(f.element.dataset.windowMotion,'opening');
 assert.equal(f.content.animations[0].frames[0].opacity,0);
 f.element.animations[0].complete();await flush();
 assert.equal(f.commits,1);assert.ok(f.element.animations.every(animation=>animation.canceled));assert.ok(f.content.animations.every(animation=>animation.canceled));
 f.clean();assert.deepEqual(f.activity,[true,false]);
});
test('superseding minimize with restore cancels the stale commit and uses captured visual geometry',async()=>{
 const f=fixture();f.controller.run({...f.request,phase:'minimizing',from:layout,to:dock});
 const old=f.element.animations[0];f.element.rect={left:750,top:510,width:330,height:230};
 const visible=f.controller.cancel('mapary',false);sameRect(visible,f.element.rect);
 f.controller.run({...f.request,phase:'restoring',from:visible});
 old.complete();await flush();assert.equal(f.commits,0);
 f.element.animations[1].complete();await flush();assert.equal(f.commits,1);f.clean();
});
test('external cancel, ready rejection and absent completion all fail open at the intended state',async()=>{
 for(const kind of ['cancel','ready-reject','deadline']){
 const f=fixture();f.controller.run({...f.request,phase:'minimizing',from:layout,to:dock});
 if(kind==='cancel')f.element.animations[0].cancel();
 if(kind==='ready-reject')f.element.animations[0].rejectReady();
 if(kind==='deadline')[...f.timers.values()][0].fn();
 await flush();assert.equal(f.commits,1,kind);f.clean();
 }
});
test('late WAAPI readiness re-arms only the remaining actual duration with one deadline',async()=>{
 const f=fixture();f.controller.run(f.request);const initial=[...f.timers.keys()][0];
 f.element.animations[0].becomeReady(230);await flush();
 assert.equal(f.timers.has(initial),false);assert.equal(f.timers.size,1);
 assert.equal([...f.timers.values()][0].ms,550-230+200);
 f.controller.cancelAll();await flush();assert.equal(f.commits,1);f.clean();
});
test('Dock geometry changes retarget only unplayed Genie keyframes and clean up on interruption', async () => {
 const f = fixture();
 const magnified = { left: dock.left - 20, top: dock.top - 44, width: dock.width + 40, height: dock.height + 40 };
 let destinationReads = 0, settled = 0, updated;
 f.controller.run({ ...f.request, phase: 'minimizing', from: layout, to: dock,
  readDestination: () => { destinationReads++; return magnified; }, onSettled: () => settled++ });
 const animation = f.element.animations[0];
 animation.effect = { getComputedTiming: () => ({ progress: .51 }), setKeyframes: frames => { updated = frames; } };
 animation.becomeReady();
 await flush();
 assert.equal(animation.options.duration, 560);
 assert.equal(f.commits, 0);
 assert.equal(f.content.animations[0].frames.find(frame => frame.offset === .46).opacity, 1);
 const [firstSample, secondSample] = [...f.timers.values()].filter(timer => timer.ms < animation.options.duration);
 firstSample.fn();
 for (const frame of updated.filter(frame => frame.offset <= .5625)) assert.deepEqual(frame, animation.frames.find(original => frame.offset === original.offset));
 sameRect(mapped(updated.at(-1)), magnified);
 f.controller.cancel('mapary', false);
 secondSample.fn();
 await flush();
 assert.equal(destinationReads, 1);
 assert.equal(f.commits, 0);
 assert.equal(settled, 1);
 f.clean();
});
test('reduced minimization is a short opacity-only change with normal completion', async () => {
 const f = fixture();
 f.controller.run({ ...f.request, phase: 'minimizing', from: layout, to: dock, reducedMotion: true });
 const [animation] = f.element.animations;
 assert.equal(animation.options.duration, 100);
 assert.deepEqual(animation.frames, [{ opacity: 1 }, { opacity: 0 }]);
 assert.equal(f.content.animations.length, 0);
 animation.complete();
 await flush();
 assert.equal(f.commits, 1);
 f.clean();
});
test('history/unmount discard all old intents without committing them',async()=>{
 const f=fixture();f.controller.run({...f.request,phase:'closing'});
 const another=fakeElement();f.controller.run({...f.request,id:'contact',element:another,phase:'minimizing',from:layout,to:dock});
 assert.equal(f.controller.activeCount,2);f.controller.cancelAll(false);await flush();
 assert.equal(f.commits,0);f.clean();assert.equal(another.dataset.windowMotion,'idle');
});
test('reduced motion, unsupported APIs and partial animation failure remain usable without timers',async()=>{
 for(const mode of ['reduce','unsupported','primary-throw','content-throw']){
 const f=fixture();
 if(mode==='unsupported')f.element.animate=undefined;
 if(mode==='primary-throw')f.element.animate=()=>{throw new Error('fixture primary failure');};
 const content=mode==='content-throw'?fakeElement(layout,{throwAnimate:true}):f.content;
 f.controller.run({...f.request,reducedMotion:mode==='reduce',content});await flush();
 assert.equal(f.commits,1,mode);f.clean();
 }
});
test('invalid target geometry cannot leave an invisible animated window behind',()=>{
 const f=fixture();f.controller.run({...f.request,to:{...layout,width:NaN}});
 assert.equal(f.commits,1);f.clean();
});

// Execute the production lifecycle effect with browser events. Controller-only
// fixtures cannot catch harmless blur/font events cancelling a fresh opening.
const desktopSource = ts.createSourceFile('DesktopExperience.tsx', readFileSync(new URL('../app/components/desktop/DesktopExperience.tsx', import.meta.url), 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
let lifecycleEffect;
function findLifecycle(node) {
 if (ts.isCallExpression(node) && node.expression.getText(desktopSource) === 'useEffect' && node.arguments[0]?.getText(desktopSource).includes('attributeFilter:')) lifecycleEffect = node.arguments[0];
 ts.forEachChild(node, findLifecycle);
}
findLifecycle(desktopSource);
assert.ok(lifecycleEffect && ts.isBlock(lifecycleEffect.body));
const lifecycleScript = ts.transpileModule(lifecycleEffect.body.getText(desktopSource).slice(1, -1), { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
function lifecycleFixture() {
 const events = () => {
  const listeners = new Map();
  return { addEventListener(type, fn) { if (!listeners.has(type)) listeners.set(type, new Set()); listeners.get(type).add(fn); }, removeEventListener(type, fn) { listeners.get(type)?.delete(fn); }, emit(type) { for (const fn of [...(listeners.get(type) ?? [])]) fn(); }, get count() { return [...listeners.values()].reduce((sum, list) => sum + list.size, 0); } };
 };
 const frames = new Map(), fonts = events(), media = Object.assign(events(), { matches: false });
 const document = Object.assign(events(), { hidden: false, focused: true, hasFocus() { return this.focused; }, documentElement: {}, fonts });
 const window = Object.assign(events(), { matchMedia: () => media });
 let sequence = 0, motions = 0, gestures = 0, observer;
 const context = { window, document, cancelGesture() { gestures++; }, cancelMotions() { motions++; }, requestAnimationFrame(fn) { frames.set(++sequence, fn); return sequence; }, cancelAnimationFrame(id) { frames.delete(id); }, MutationObserver: function MockObserver(callback) { observer = { callback, observe() {}, disconnect() { this.disconnected = true; } }; return observer; } };
 const cleanup = new Function(...Object.keys(context), lifecycleScript)(...Object.values(context));
 return { window, document, fonts, media, frames, get motions() { return motions; }, get gestures() { return gestures; }, get observer() { return observer; }, flush() { const callbacks = [...frames.values()]; frames.clear(); callbacks.forEach(fn => fn()); }, cleanup() { cleanup(); assert.equal(frames.size, 0); assert.equal(window.count + document.count + fonts.count + media.count, 0); assert.equal(observer.disconnected, true); } };
}
test('transient blur/focus preserves opening while sustained blur and hidden pages settle', () => {
 const f = lifecycleFixture();
 try {
  f.document.focused = false; f.window.emit('blur');
  assert.equal(f.gestures, 1, 'pointer capture is released immediately');
  assert.equal(f.motions, 0);
  f.document.focused = true; f.window.emit('focus'); f.flush();
  assert.equal(f.motions, 0, 'same-frame focus recovery preserves source motion');
  f.document.focused = false; f.window.emit('blur'); f.flush();
  assert.equal(f.motions, 1);
  f.window.emit('blur'); f.document.hidden = true; f.document.emit('visibilitychange');
  assert.equal(f.motions, 2, 'hidden pages settle immediately');
  assert.equal(f.frames.size, 0, 'visibility handling removes the pending blur check');
 } finally { f.cleanup(); }
});
test('font resource completion preserves motion, explicit appearance and reduced motion changes settle', () => {
 const f = lifecycleFixture();
 try {
  f.fonts.emit('loading'); f.fonts.emit('loadingdone');
  assert.equal(f.motions, 0, 'font delivery alone does not change fixed outer window geometry');
  f.observer.callback(); assert.equal(f.motions, 1);
  f.media.emit('change'); assert.equal(f.motions, 1);
  f.media.matches = true; f.media.emit('change'); assert.equal(f.motions, 2);
 } finally { f.cleanup(); }
});
test('unmount cancels a deferred blur check without committing old motions', () => {
 const f = lifecycleFixture();
 f.document.focused = false; f.window.emit('blur');
 assert.equal(f.frames.size, 1); f.cleanup(); f.flush();
 assert.equal(f.motions, 0);
});

let rememberScrollCallback, contentVisibilityEffect;
function findScrollRuntime(node) {
 if (ts.isVariableDeclaration(node) && node.name.getText(desktopSource) === 'rememberContentScroll') rememberScrollCallback = node.initializer.arguments[0];
 if (ts.isCallExpression(node) && node.expression.getText(desktopSource) === 'useLayoutEffect' && node.arguments[0]?.getText(desktopSource).includes('visibleContents.current = nextVisible')) contentVisibilityEffect = node.arguments[0];
 ts.forEachChild(node, findScrollRuntime);
}
findScrollRuntime(desktopSource);
assert.ok(rememberScrollCallback && contentVisibilityEffect);
function scrollFixture() {
 const ids = ['mapary', 'apps', 'contact', 'privacy'];
 const nodes = Object.fromEntries(ids.map(id => {
  const section = { hidden: false };
  return [id, { scrollTop: 0, scrollLeft: 0, clientHeight: 300, section, closest: () => section }];
 }));
 const context = {
  contents: { current: nodes }, contentScroll: { current: new Map() }, visibleContents: { current: new Set() },
  DESKTOP_WINDOWS: ids.map(id => ({ id })), isDocumentWindowType: id => id === 'privacy',
  state: { windows: Object.fromEntries(ids.map(id => [id, { open: true, minimized: false }])) }, mobile: false, active: 'mapary',
 };
 const compile = callback => ts.transpileModule(`return (${callback.getText(desktopSource)});`, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
 const remember = new Function(...Object.keys(context), compile(rememberScrollCallback))(...Object.values(context));
 const commitVisibility = () => new Function(...Object.keys(context), compile(contentVisibilityEffect))(...Object.values(context))();
 commitVisibility();
 return { context, nodes, remember, commitVisibility };
}
test('generic window restoration retains independent scroll positions despite hidden WebKit zero events', () => {
 const f = scrollFixture();
 for (const [id, top] of [['mapary', 140], ['apps', 260], ['contact', 85]]) {
  f.nodes[id].scrollTop = top; f.nodes[id].scrollLeft = 12; f.remember(id);
  f.context.state.windows[id].minimized = true; f.nodes[id].section.hidden = true;
 }
 f.commitVisibility();
 for (const id of ['mapary', 'apps', 'contact']) {
  f.nodes[id].clientHeight = 0; f.nodes[id].scrollTop = 0; f.remember(id);
  f.nodes[id].clientHeight = 300; f.nodes[id].section.hidden = false;
  f.remember(id); // prepareOpening may unhide before the committed visibility effect.
  f.context.state.windows[id].minimized = false;
 }
 f.commitVisibility();
 assert.equal(f.nodes.mapary.scrollTop, 140);
 assert.equal(f.nodes.apps.scrollTop, 260);
 assert.equal(f.nodes.contact.scrollTop, 85);
 assert.equal(f.nodes.mapary.scrollLeft, 12);
 f.nodes.mapary.scrollTop = 0; f.commitVisibility();
 assert.equal(f.nodes.mapary.scrollTop, 0, 'visible app tab/detail navigation must remain in control');
 f.nodes.privacy.scrollTop = 320; f.remember('privacy');
 assert.equal(f.context.contentScroll.current.has('privacy'), false, 'document reading state remains exclusively owned by DocumentWindow');
});
test('single-window active switches restore generic content before the next visible paint', () => {
 const f = scrollFixture();
 f.context.mobile = true; f.commitVisibility();
 f.nodes.mapary.scrollTop = 140; f.remember('mapary');
 f.context.active = 'contact'; f.commitVisibility();
 f.nodes.mapary.scrollTop = 0; f.remember('mapary');
 f.nodes.contact.scrollTop = 90; f.remember('contact');
 f.context.active = 'mapary'; f.commitVisibility();
 assert.equal(f.nodes.mapary.scrollTop, 140);
 f.nodes.contact.scrollTop = 0; f.remember('contact');
 f.context.active = 'contact'; f.commitVisibility();
 assert.equal(f.nodes.contact.scrollTop, 90);
});
