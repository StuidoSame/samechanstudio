import assert from 'node:assert/strict';
import test from 'node:test';
import { parseDesktopLocation, createDesktopEntryState, documentHref, createDesktopHistoryController, restoreDesktopSnapshot } from '../app/components/desktop/desktopRouting.ts';
import { createDesktopState, desktopReducer, DESKTOP_WINDOW_IDS } from '../app/components/desktop/desktopState.ts';
import { shouldPlayCinematicIntro } from '../app/components/cinematic-intro/introPolicy.ts';
import { resolveDocument } from '../app/lib/documentContentData.ts';

function browser(path = '/') {
  const entries = [{ href: new URL(path, 'https://samestudio.kr').href, state: { router: { tree: ['root'] } } }];
  let index = 0;
  const handlers = new Map();
  const host = {
    location: new URL(entries[0].href), notifications: [], calls: [],
    addEventListener(type, fn, capture) { if (!handlers.has(type)) handlers.set(type, []); handlers.get(type).push({ fn, capture: capture === true }); },
    removeEventListener(type, fn) { handlers.set(type, (handlers.get(type) ?? []).filter(item => item.fn !== fn)); },
    dispatchEvent(event) { this.notifications.push(event.type); return true; },
    history: {
      get state() { return entries[index].state; },
      replaceState(state, title, href) { host.calls.push({ method: 'replace', state, href }); entries[index] = { state, href: new URL(href, host.location).href }; host.location = new URL(entries[index].href); },
      pushState(state, title, href) { host.calls.push({ method: 'push', state, href }); entries.splice(index + 1); entries.push({ state, href: new URL(href, host.location).href }); index++; host.location = new URL(entries[index].href); },
    },
    entries,
    traverse(nextIndex, override) {
      index = nextIndex; host.location = new URL(entries[index].href);
      const event = { state: override ?? entries[index].state, stopped: false, stopImmediatePropagation() { this.stopped = true; } };
      for (const item of [...(handlers.get('popstate') ?? [])].sort((a,b) => Number(b.capture) - Number(a.capture))) { if (event.stopped) break; item.fn(event); }
      return event;
    },
    get listeners() { return [...handlers.values()].reduce((sum, items) => sum + items.length, 0); },
  };
  return host;
}

for (const type of ['support', 'privacy', 'terms']) test(`${type} plain entry is its existing landing; explicit scope/hash selects the reader`, () => {
  assert.deepEqual(parseDesktopLocation(`/${type}/`), { kind: 'document', type, appId: 'studio', view: 'home', sectionId: undefined });
  const app = parseDesktopLocation(`/${type}?app=pulto#pulto`);
  assert.equal(app.appId, 'runtronome'); assert.equal(app.view, 'reader'); assert.equal(app.sectionId, 'pulto');
  assert.equal(parseDesktopLocation(`/${type}/#rights`).view, 'reader');
  const hostile = parseDesktopLocation(`/${type}/?app=${encodeURIComponent('<script>alert(1)</script>')}`);
  assert.equal(resolveDocument(type, hostile.appId, 'en').status, 'missing');
  assert.equal(parseDesktopLocation(`/${type}/?app=${'x'.repeat(500)}`).appId.length, 100);
  for (const query of ['app=', 'app=zestoc&app=mapary', 'app=studio&app=studio']) {
    const ambiguous = parseDesktopLocation(`/${type}/?${query}`);
    assert.equal(ambiguous.appId, 'unknown');
    assert.equal(ambiguous.view, 'reader');
    assert.equal(resolveDocument(type, ambiguous.appId, 'en').status, 'missing');
  }
});

test('unsupported routes/protocols are excluded and malformed hashes do not execute or select nodes', () => {
  for (const value of ['/delete-account/', '/apps/', 'javascript:alert(1)', 'data:text/html,test', 'http://[']) assert.equal(parseDesktopLocation(value), null);
  assert.deepEqual(parseDesktopLocation('/'), { kind: 'home' });
  assert.equal(parseDesktopLocation('/privacy/#%E0%A4%A').sectionId, undefined);
});

test('direct About starts one existing Dock window without enabling the home intro', () => {
  assert.deepEqual(parseDesktopLocation('/about'), { kind: 'about', type: 'about' });
  assert.deepEqual(parseDesktopLocation('/about/?app=mapary#details'), { kind: 'about', type: 'about' });
  assert.equal(shouldPlayCinematicIntro(browser('/about/'), false), false);
  for (const [width, height] of [[320, 568], [768, 1024], [1280, 720], [3440, 1440]]) {
    const viewport = { type: 'initialize', width, height };
    const direct = desktopReducer(createDesktopEntryState(parseDesktopLocation('/about/')), viewport);
    const root = desktopReducer(createDesktopEntryState(), viewport);
    const opened = desktopReducer(root, { type: 'open', id: 'about' });
    assert.deepEqual(DESKTOP_WINDOW_IDS.filter(id => direct.windows[id].open), ['about']);
    assert.deepEqual(direct.windows.about.bounds, opened.windows.about.bounds);
  }
});

test('direct entry and root-menu opening share freshly measured centered geometry on every target', () => {
  for (const [width,height] of [[320,568],[390,844],[844,390],[768,1024],[1280,720],[1440,900],[3440,1440]]) {
    const workspace = { width: Math.max(1,width-16), height: Math.max(1,height-190) };
    for (const type of ['support','privacy','terms']) {
      const target = parseDesktopLocation(`/${type}/`);
      const direct = desktopReducer(createDesktopEntryState(target), { type:'initialize',width,height,workspace });
      let internal = desktopReducer(createDesktopState(1440,900),{ type:'initialize',width,height,workspace });
      internal = desktopReducer(internal,{ type:'open-document',id:type });
      assert.deepEqual(direct.windows[type].bounds, internal.windows[type].bounds);
      assert.deepEqual(direct.windows[type].preferredBounds, internal.windows[type].preferredBounds);
      assert.deepEqual(DESKTOP_WINDOW_IDS.filter(id=>direct.windows[id].open),[type]);
      assert.equal(direct.documents[type].reading.studio.view,'home');
    }
  }
});

test('reader URLs preserve actual app URLs and make Studio full-reader reloads explicit', () => {
  let state = createDesktopEntryState(parseDesktopLocation('/privacy/'));
  assert.equal(documentHref(state,'privacy'),'/privacy/');
  state = desktopReducer(state,{type:'document-reading',id:'privacy',appId:'studio',reading:{view:'reader'}});
  assert.equal(documentHref(state,'privacy'),'/privacy/?app=studio');
  state = desktopReducer(state,{type:'document-reading',id:'privacy',appId:'studio',reading:{sectionId:'rights'}});
  assert.equal(documentHref(state,'privacy'),'/privacy/?app=studio#rights');
  state = createDesktopEntryState(parseDesktopLocation('/privacy/?app=pulto'));
  assert.equal(documentHref(state,'privacy'),'/privacy/?app=runtronome#pulto');
});

test('the same document retains other query bytes on reopen and scope change', () => {
  const href = '/privacy/?source=a+b&%61pp=studio&x=%2f&x=2&?app=literal';
  const studio = createDesktopEntryState(parseDesktopLocation(href));
  assert.equal(documentHref(studio, 'privacy', href), href);
  const mapary = desktopReducer(studio, { type: 'document-select', id: 'privacy', appId: 'mapary' });
  assert.equal(documentHref(mapary, 'privacy', href), '/privacy/?app=mapary&source=a+b&x=%2f&x=2&?app=literal');
  assert.equal(documentHref(createDesktopEntryState(parseDesktopLocation('/support/')), 'support', href), '/support/');
});

test('owned history keeps the desktop mounted, restores reading state, and never serializes support drafts', () => {
  const host = browser(); let state = createDesktopEntryState(); const restored = [];
  const controller = createDesktopHistoryController(host,()=>state,(next,route)=>{state=next;restored.push(route);});
  const tree = host.history.state.router.tree;
  let next = createDesktopEntryState(parseDesktopLocation('/privacy/'));
  controller.navigate('/privacy/',next); state=next;
  const length=host.entries.length;
  controller.navigate('/privacy/',state);
  assert.equal(host.entries.length,length,'same menu has no duplicate history entry');
  state=desktopReducer(state,{type:'open',id:'contact'});
  state=desktopReducer(state,{type:'document-reading',id:'privacy',appId:'studio',reading:{view:'reader',scrollTop:660,query:'private support draft'}});
  controller.capture(state);
  next=desktopReducer(state,{type:'open-document',id:'terms'});
  controller.navigate('/terms/',next); state=next;
  assert.strictEqual(host.history.state.router.tree,tree);
  assert.doesNotMatch(JSON.stringify(host.history.state),/private support draft|scrollTop|windows/);
  assert.equal(host.traverse(1).stopped,true);
  assert.equal(state.documents.privacy.reading.studio.scrollTop,660);
  assert.equal(state.windows.contact.open,true);
  assert.equal(state.windows.terms.open,false);
  assert.equal(restored.at(-1).type,'privacy');
  assert.equal(shouldPlayCinematicIntro(host,false),false);
  assert.equal(host.traverse(0).stopped,true);
  assert.equal(shouldPlayCinematicIntro(host,false),false,'internal root back does not replay the intro');
  const fresh=browser('/');
  fresh.entries[0].state=host.entries[0].state;
  assert.equal(shouldPlayCinematicIntro(fresh,false),true,'a new root document ignores old history markers');
  controller.dispose(); assert.equal(host.listeners,0);
});

test('closing the route owner replaces the URL without new entries or clearing unrelated windows', () => {
  const host=browser('/privacy/'); let state=createDesktopEntryState(parseDesktopLocation('/privacy/'));
  const controller=createDesktopHistoryController(host,()=>state,next=>{state=next;});
  state=desktopReducer(state,{type:'open',id:'contact'}); controller.capture(state);
  const next=desktopReducer(state,{type:'close',id:'privacy'});
  controller.navigate('/',next,true);state=next;
  assert.equal(host.location.pathname,'/'); assert.equal(host.entries.length,1);
  assert.equal(state.windows.contact.open,true);assert.equal(state.windows.privacy.open,false);
  assert.equal(shouldPlayCinematicIntro(host,false),false);
  controller.dispose();
});

test('history can return to direct About and closing it leaves Contact on the same desktop', () => {
  const host = browser('/about/');
  let state = createDesktopEntryState(parseDesktopLocation('/about/'));
  let restoredRoute;
  const controller = createDesktopHistoryController(host, () => state, (next, route) => {
    state = next;
    restoredRoute = route;
  });
  try {
    state = desktopReducer(state, { type: 'open', id: 'contact' });
    controller.capture(state);
    const withSupport = desktopReducer(state, { type: 'open-document', id: 'support' });
    controller.navigate('/support/', withSupport);
    state = withSupport;
    assert.equal(host.traverse(0).stopped, true);
    assert.deepEqual(restoredRoute, { kind: 'about', type: 'about' });
    assert.equal(state.windows.about.open, true);
    assert.equal(state.windows.contact.open, true);
    assert.equal(state.windows.support.open, false);
    const closed = desktopReducer(state, { type: 'close', id: 'about' });
    controller.navigate('/', closed, true);
    assert.equal(host.location.pathname, '/');
    assert.equal(host.entries.length, 2);
    assert.equal(closed.windows.contact.open, true);
    assert.equal(shouldPlayCinematicIntro(host, false), false);
  } finally {
    controller.dispose();
  }
});

test('snapshots clamp to current viewport while retaining preferred window restore bounds', () => {
  let saved=desktopReducer(createDesktopState(1920,1080),{type:'open',id:'privacy'});
  saved=desktopReducer(saved,{type:'resize',id:'privacy',width:1100,height:700});
  const preferred=saved.windows.privacy.preferredBounds;
  const current=createDesktopState(320,568,{width:304,height:360});
  const restored=restoreDesktopSnapshot(saved,current);
  for(const win of Object.values(restored.windows)){assert.ok(win.bounds.x>=0&&win.bounds.y>=0);assert.ok(win.bounds.x+win.bounds.width<=304);assert.ok(win.bounds.y+win.bounds.height<=360);}
  assert.deepEqual(restored.windows.privacy.preferredBounds,preferred);
});

test('foreign destinations, malformed/foreign entries and evicted entries fall through safely', () => {
  const host=browser();let state=createDesktopEntryState();let restores=0;
  const controller=createDesktopHistoryController(host,()=>state,()=>restores++);
  const callCount=host.calls.length;
  for(const href of ['https://example.com/privacy/','javascript:alert(1)','http://[']) controller.navigate(href,state);
  assert.equal(host.calls.length,callCount);
  for(const bad of [null,[],{__sameStudioDesktopV1:{version:2,id:'x'}},{__sameStudioDesktopV1:{version:1,id:'foreign'}}]) assert.equal(host.traverse(0,bad??{}).stopped,false);
  for(let index=0;index<140;index++) controller.navigate(`/privacy/?app=mapary&entry=${index}`,state);
  assert.equal(host.__sameStudioDesktopRouting.entries.size,128);
  assert.equal(host.traverse(0).stopped,false,'evicted history is left to the existing framework route');
  assert.equal(restores,0);
  controller.dispose();assert.equal(host.listeners,0);
});
