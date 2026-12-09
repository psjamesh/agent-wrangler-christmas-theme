import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { fakeDom, flush } from './fake-dom.js';

const ID = 'christmas-theme';
const MODULE = new URL('../public/index.js', import.meta.url).href;
const STYLES = new URL('../public/styles.css', import.meta.url).href;
let run = 0;

function miniLoader(doc, importer = (url) => import(url)) {
  const themeListeners = new Map();
  const loaded = new Map();
  return {
    themeChanged: () => { for (const set of themeListeners.values()) for (const fn of set) fn({ id: 'christmas', base: 'dark' }); },
    async load(list) {
      for (const { id, client, styles } of list) {
        if (loaded.has(id)) continue;
        const link = doc.createElement('link');
        link.rel = 'stylesheet';
        link.href = styles;
        link.dataset.ext = id;
        doc.head.appendChild(link);
        loaded.set(id, link);
        const mod = await importer(client);
        mod.default.register({
          api: {
            onThemeChange(fn) {
              if (!themeListeners.has(id)) themeListeners.set(id, new Set());
              themeListeners.get(id).add(fn);
              return () => themeListeners.get(id)?.delete(fn);
            },
          },
        });
      }
    },
    unload(id) {
      const link = loaded.get(id);
      if (!link) return false;
      loaded.delete(id);
      themeListeners.delete(id);
      link.remove();
      return true;
    },
  };
}

async function coreLoader(doc, dir, importer = (url) => import(url)) {
  const { createSlots } = await import(pathToFileURL(path.join(dir, 'public/slots.js')).href);
  const { createClientExtensionLoader } = await import(pathToFileURL(path.join(dir, 'public/extensions.js')).href);
  const slots = createSlots({ document: doc, storage: null, onError: (...a) => { throw new Error(a.join(' ')); } });
  const loader = createClientExtensionLoader(slots, {
    importer,
    onError: (...a) => { throw a[1] ?? new Error(a.join(' ')); },
    document: doc,
  });
  return { load: loader.load, unload: loader.unload, themeChanged: () => slots.themeChanged?.({ id: 'christmas', base: 'dark' }) };
}

const loaders = [['mini loader', miniLoader]];
if (process.env.AW_CORE_DIR) loaders.push(['core loader', (doc, importer) => coreLoader(doc, process.env.AW_CORE_DIR, importer)]);

beforeEach(() => { delete globalThis[Symbol.for('agent-wrangler.christmas-theme')]; });

function setup() {
  const dom = fakeDom();
  globalThis.document = dom.doc;
  globalThis.window = dom.win;
  return dom;
}

const entry = (rev) => ({ id: ID, client: `${MODULE}?v=${rev}`, styles: `${STYLES}?v=${rev}` });
const selectTheme = (dom, loader) => { dom.doc.body.style.setProperty('--christmas-scene', 'on'); loader.themeChanged(); };
const clearTheme = (dom, loader) => { dom.doc.body.style.removeProperty('--christmas-scene'); loader.themeChanged(); };

for (const [name, make] of loaders) {
  test(`${name}: unload then an updated module leaves one live scene and no leaked observers`, async () => {
    const dom = setup();
    const loader = await make(dom.doc);
    const tag = ++run;

    await loader.load([entry(`${tag}-1`)]);
    selectTheme(dom, loader);
    await flush();
    const live = dom.counts();
    assert.equal(live.scenes, 1);
    assert.equal(live.lights, 1);
    assert.equal(live.timers, 1);

    clearTheme(dom, loader);
    assert.equal(loader.unload(ID), true);
    await flush();
    assert.deepEqual(dom.counts(), { observers: 0, scenes: 0, lights: 0, timers: 0, visibilityListeners: 0, resizeListeners: 0 });

    await loader.load([entry(`${tag}-2`)]);
    selectTheme(dom, loader);
    await flush();
    assert.deepEqual(dom.counts(), live);

    loader.unload(ID);
    await flush();
    assert.deepEqual(dom.counts(), { observers: 0, scenes: 0, lights: 0, timers: 0, visibilityListeners: 0, resizeListeners: 0 });
  });

  test(`${name}: unloading while the theme is still selected removes the scene`, async () => {
    const dom = setup();
    const loader = await make(dom.doc);
    await loader.load([entry(`${++run}-1`)]);
    selectTheme(dom, loader);
    await flush();
    assert.equal(dom.counts().scenes, 1);

    loader.unload(ID);
    await flush();
    assert.deepEqual(dom.counts(), { observers: 0, scenes: 0, lights: 0, timers: 0, visibilityListeners: 0, resizeListeners: 0 });

    dom.doc.body.style.setProperty('--christmas-scene', 'off');
    dom.doc.body.style.setProperty('--christmas-scene', 'on');
    await flush();
    assert.equal(dom.counts().scenes, 0);
  });

  test(`${name}: turning the extension off while its module is still loading attaches nothing`, async () => {
    const dom = setup();
    let release;
    const pending = new Promise((resolve) => { release = resolve; });
    const loader = await make(dom.doc, async (url) => { await pending; return import(url); });
    const loading = loader.load([entry(`${++run}-1`)]);
    assert.equal(loader.unload(ID), true);
    release();
    await loading;
    await flush();
    assert.deepEqual(dom.counts(), { observers: 0, scenes: 0, lights: 0, timers: 0, visibilityListeners: 0, resizeListeners: 0 });

    selectTheme(dom, loader);
    await flush();
    assert.deepEqual(dom.counts(), { observers: 0, scenes: 0, lights: 0, timers: 0, visibilityListeners: 0, resizeListeners: 0 });
  });
}

test('a second module revision registering without an unload replaces the first', async () => {
  const dom = setup();
  dom.doc.body.style.setProperty('--christmas-scene', 'on');
  const link = dom.doc.createElement('link');
  link.dataset.ext = ID;
  dom.doc.head.appendChild(link);
  const tag = ++run;
  for (const rev of [1, 2]) {
    const mod = await import(`${MODULE}?v=${tag}-${rev}`);
    mod.default.register({ api: { onThemeChange: () => () => {} } });
  }
  await flush();
  const { scenes, lights, timers, visibilityListeners, resizeListeners } = dom.counts();
  assert.deepEqual({ scenes, lights, timers, visibilityListeners, resizeListeners }, { scenes: 1, lights: 1, timers: 1, visibilityListeners: 1, resizeListeners: 1 });
});
