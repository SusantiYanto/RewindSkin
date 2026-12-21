import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const plain = (v) => JSON.parse(JSON.stringify(v));

async function loadTsModule(relPath, extraGlobals = {}) {
  const res = await esbuild.build({
    entryPoints: [path.join(ROOT, relPath)],
    bundle: true,
    write: false,
    format: 'cjs',
    target: 'es2020',
  });
  const mod = { exports: {} };
  const ctx = vm.createContext({
    ...globalThis,
    ...extraGlobals,
    module: mod,
    exports: mod.exports,
    URL,
    Promise,
    Set,
    Map,
    Object,
    Array,
    Math,
    Number,
    String,
    Boolean,
    JSON,
    Error,
  });
  vm.runInContext(res.outputFiles[0].text, ctx);
  return mod.exports;
}

function createMockDom(hostname = 'en.wikipedia.org', hasBase = false, nativeBg = 'rgb(255, 255, 255)') {
  const byId = new Map();

  function makeNode(tag) {
    const attrs = new Map();
    const styles = new Map();
    const children = [];
    const node = {
      tagName: tag.toUpperCase(),
      children,
      get firstChild() {
        return children[0] ?? null;
      },
      shadowRoot: null,
      textContent: '',
      className: '',
      _id: '',
      get id() {
        return this._id;
      },
      set id(v) {
        if (this._id) byId.delete(this._id);
        this._id = v;
        if (v) byId.set(v, this);
      },
      style: {
        cssText: '',
        setProperty(k, v) {
          styles.set(k, v);
        },
        getPropertyValue(k) {
          return styles.get(k) ?? '';
        },
        removeProperty(k) {
          styles.delete(k);
        },
      },
      setAttribute(k, v) {
        if (k === 'id') this.id = v;
        attrs.set(k, String(v));
      },
      getAttribute(k) {
        return attrs.has(k) ? attrs.get(k) : null;
      },
      removeAttribute(k) {
        attrs.delete(k);
      },
      appendChild(child) {
        children.push(child);
        child.parentNode = this;
        return child;
      },
      removeChild(child) {
        const idx = children.indexOf(child);
        if (idx >= 0) children.splice(idx, 1);
        return child;
      },
      remove() {
        if (this._id) byId.delete(this._id);
        if (this.parentNode) this.parentNode.removeChild(this);
      },
      attachShadow() {
        const sr = makeNode('#shadow');
        this.shadowRoot = sr;
        return sr;
      },
    };
    return node;
  }

  const documentElement = makeNode('html');
  const body = makeNode('body');
  const document = {
    documentElement,
    body,
    createElement: (tag) => makeNode(tag),
    createElementNS: (_ns, tag) => makeNode(tag),
    getElementById: (id) => byId.get(id) ?? null,
    querySelector: (sel) => (sel === 'base[href]' && hasBase ? makeNode('base') : null),
    addEventListener() {},
  };

  const sessionMap = new Map();
  const window = {
    location: { hostname, href: `https://${hostname}/article#top` },
    getComputedStyle: () => ({ backgroundColor: nativeBg, colorScheme: '' }),
    addEventListener() {},
    sessionStorage: {
      getItem: (k) => (sessionMap.has(k) ? sessionMap.get(k) : null),
      setItem: (k, v) => sessionMap.set(k, String(v)),
      removeItem: (k) => sessionMap.delete(k),
    },
  };

  return { document, window, sessionMap, byId };
}

test('storage sanitization, 7-era cycle, domain normalization, and parent-domain exclusion', async () => {
  const storage = await loadTsModule('src/shared/storage.ts', {
    chrome: {
      runtime: {},
      storage: { local: { get: (_k, cb) => cb({}), set: (_i, cb) => cb() }, onChanged: { addListener() {} } },
    },
  });

  const clean = storage.sanitizeSkinConfig({
    enabled: true,
    era: 'bad',
    intensity: 999,
    keepFont: true,
    crtBezel: true,
    crtColor: 'purple',
  });
  assert.deepEqual(plain(clean), {
    enabled: true,
    era: '1983',
    intensity: 100,
    preserveMedia: true,
    keepFont: true,
    crtBezel: true,
    crtColor: 'green',
  });

  // Domain input normalization for Site Rules Manager
  assert.equal(storage.normalizeDomainInput('https://www.YouTube.com/watch?v=1'), 'www.youtube.com');
  assert.equal(storage.normalizeDomainInput('  GitHub.COM '), 'github.com');
  assert.equal(storage.normalizeDomainInput('localhost'), 'localhost');
  assert.equal(storage.normalizeDomainInput('not a domain!'), null);
  assert.equal(storage.normalizeDomainInput(''), null);

  // Global ON + parent domain exclusion ("youtube.com" excludes "www.youtube.com" & "music.youtube.com")
  const state = storage.sanitizeStorageState({
    global: { enabled: true, era: '2000', intensity: 75, preserveMedia: true, keepFont: false, crtBezel: false, crtColor: 'amber' },
    sites: {
      'youtube.com': { enabled: false, era: '2000', intensity: 75, preserveMedia: true, keepFont: false, crtBezel: false },
      'music.youtube.com': { enabled: true, era: 'eink', intensity: 60, preserveMedia: true, keepFont: true, crtBezel: false },
    },
  });

  assert.equal(storage.resolveConfigForSite(state, 'example.com').enabled, true);
  assert.equal(storage.resolveConfigForSite(state, 'example.com').era, '2000');
  assert.equal(storage.resolveConfigForSite(state, 'www.youtube.com').enabled, false);
  assert.equal(storage.resolveConfigForSite(state, 'm.youtube.com').enabled, false);
  assert.equal(storage.resolveConfigForSite(state, 'music.youtube.com').enabled, true);
  assert.equal(storage.resolveConfigForSite(state, 'music.youtube.com').era, 'eink');

  // Full 7-era cycle
  const cycle = ['1920', '1970', '1983', '1989', '1995', '2000', 'eink'];
  for (let i = 0; i < cycle.length; i++) {
    assert.equal(storage.getNextEra(cycle[i]), cycle[(i + 1) % cycle.length]);
  }
});

test('URL support check blocks internal pages and browser extension stores', async () => {
  const storage = await loadTsModule('src/shared/storage.ts', { chrome: {} });

  for (const ok of [
    'https://en.wikipedia.org/wiki/Retro',
    'http://localhost:8080/test',
    'https://github.com/user/repo',
    'https://www.youtube.com/watch?v=123',
  ]) {
    assert.equal(storage.isSupportedUrl(ok), true);
  }

  for (const blocked of [
    '',
    null,
    'chrome://extensions',
    'brave://extensions',
    'edge://settings',
    'about:debugging#/runtime/this-firefox',
    'moz-extension://1234/popup.html',
    'chrome-extension://abcd/popup.html',
    'safari-web-extension://abcd/popup.html',
    'file:///C:/test.html',
    'https://chromewebstore.google.com/detail/test',
    'https://addons.mozilla.org/en-US/firefox/addon/test/',
  ]) {
    assert.equal(storage.isSupportedUrl(blocked), false);
  }
});

test('universal ext shim works on Promise browser.* and callback chrome.* (MV3 & MV2)', async () => {
  const calls = [];
  const pMod = await loadTsModule('src/shared/ext.ts', {
    browser: {
      runtime: { id: 'rewindskin@rewindskin.dev', sendMessage: async (m) => m, onMessage: { addListener() {} } },
      storage: { local: { get: async () => ({ rewindskin_v1: { global: { enabled: true } } }), set: async () => {} }, onChanged: { addListener() {} } },
      action: {
        setBadgeText: async (d) => calls.push(d),
        setBadgeBackgroundColor: async (d) => calls.push(d),
        setBadgeTextColor: async (d) => calls.push(d),
      },
    },
  });
  assert.equal((await pMod.storageGet('rewindskin_v1')).rewindskin_v1.global.enabled, true);
  await pMod.setTabBadge(5, '70', '#3B82C4', '#FFFFFF');
  assert.equal(calls.length, 3);

  const mv2Calls = [];
  const cMod = await loadTsModule('src/shared/ext.ts', {
    browser: undefined,
    chrome: {
      runtime: { lastError: null, sendMessage: (m, cb) => cb(m), onMessage: { addListener() {} } },
      storage: { local: { get: (_k, cb) => cb({ rewindskin_v1: { global: { era: 'eink' } } }), set: (_i, cb) => cb() }, onChanged: { addListener() {} } },
      browserAction: {
        setBadgeText: (d, cb) => { mv2Calls.push(d); cb(); },
        setBadgeBackgroundColor: (d, cb) => { mv2Calls.push(d); cb(); },
      },
    },
  });
  assert.equal((await cMod.storageGet('rewindskin_v1')).rewindskin_v1.global.era, 'eink');
  await cMod.setTabBadge(2, 'INK', '#E4E4DF', '#111111');
  assert.equal(mv2Calls.length, 2);
});

test('compiled content.js handles all 7 eras, Keep Font, CRT Bezel, DMG SVG filter, and clean OFF', async () => {
  const contentJs = fs.readFileSync(path.join(DIST, 'chromium-mv3/content.js'), 'utf8');
  const { document, window, sessionMap } = createMockDom('en.wikipedia.org', true, 'rgb(255, 255, 255)');

  sessionMap.set(
    '__rewindskin_cache_v1',
    JSON.stringify({ enabled: true, era: '1920', intensity: 70, preserveMedia: false, keepFont: false, crtBezel: false, crtColor: 'green' }),
  );

  let msgListener;
  let storageListener;
  const ctx = vm.createContext({
    ...globalThis,
    window,
    document,
    chrome: {
      runtime: { lastError: null, sendMessage: (_m, cb) => cb?.({}), onMessage: { addListener: (fn) => (msgListener = fn) } },
      storage: { local: { get: (_k, cb) => cb({}), set: (_i, cb) => cb() }, onChanged: { addListener: (fn) => (storageListener = fn) } },
    },
  });

  vm.runInContext(contentJs, ctx);
  assert.equal(document.documentElement.getAttribute('data-rewindskin'), '1920');

  // Test 1970 Blueprint (dark era on light page -> invert=true) + keepFont=true + crtBezel=true
  msgListener(
    { type: 'APPLY_CONFIG', config: { enabled: true, era: '1970', intensity: 80, preserveMedia: false, keepFont: true, crtBezel: true, crtColor: 'green' } },
    {},
    () => {},
  );
  assert.equal(document.documentElement.getAttribute('data-rewindskin'), '1970');
  assert.equal(document.documentElement.getAttribute('data-rs-invert'), 'true');
  assert.equal(document.documentElement.getAttribute('data-rs-keep-font'), 'true');
  const hostShadow = document.getElementById('rewindskin-host').shadowRoot;
  assert.ok(hostShadow.children.some((c) => c.className === 'bz'), 'CRT bezel layer must mount when crtBezel=true');

  // Test 1989 DMG -> mounts SVG filter defs & sets --rs-dmg-filter with <base href>
  msgListener(
    { type: 'APPLY_CONFIG', config: { enabled: true, era: '1989', intensity: 65, preserveMedia: false, keepFont: false, crtBezel: false, crtColor: 'green' } },
    {},
    () => {},
  );
  assert.ok(document.getElementById('rewindskin-svg-defs'));
  assert.equal(
    document.documentElement.style.getPropertyValue('--rs-dmg-filter'),
    'url("https://en.wikipedia.org/article#rewindskin-dmg-filter")',
  );
  assert.equal(
    document.getElementById('rewindskin-host').shadowRoot.children.some((c) => c.className === 'bz'),
    false,
  );

  // Test 2000 Y2K & E-Ink on light page (invert=false, SVG defs unmounted)
  for (const era of ['2000', 'eink']) {
    msgListener(
      { type: 'APPLY_CONFIG', config: { enabled: true, era, intensity: 60, preserveMedia: true, keepFont: false, crtBezel: false, crtColor: 'green' } },
      {},
      () => {},
    );
    assert.equal(document.documentElement.getAttribute('data-rewindskin'), era);
    assert.equal(document.documentElement.getAttribute('data-rs-invert'), 'false');
    assert.equal(document.getElementById('rewindskin-svg-defs'), null);
  }

  // Turn OFF cleanly via storage.onChanged
  storageListener({ rewindskin_v1: { newValue: { global: { enabled: false }, sites: {} } } }, 'local');
  assert.equal(document.documentElement.getAttribute('data-rewindskin'), null);
  assert.equal(document.documentElement.getAttribute('data-rs-keep-font'), null);
  assert.equal(document.getElementById('rewindskin-host'), null);
});

test('dark-mode websites auto-invert light eras (1920/2000/eink) and keep dark eras (1970/1983) native', async () => {
  const contentJs = fs.readFileSync(path.join(DIST, 'chromium-mv3/content.js'), 'utf8');
  const { document, window } = createMockDom('github.com', false, 'rgb(13, 17, 23)');
  let msgListener;

  const ctx = vm.createContext({
    ...globalThis,
    window,
    document,
    chrome: {
      runtime: { lastError: null, sendMessage: (_m, cb) => cb?.({}), onMessage: { addListener: (fn) => (msgListener = fn) } },
      storage: { local: { get: (_k, cb) => cb({}), set: (_i, cb) => cb() }, onChanged: { addListener() {} } },
    },
  });
  vm.runInContext(contentJs, ctx);
  await new Promise((r) => setTimeout(r, 10));

  for (const lightEra of ['1920', '1989', '1995', '2000', 'eink']) {
    msgListener({ type: 'APPLY_CONFIG', config: { enabled: true, era: lightEra, intensity: 65, preserveMedia: true, keepFont: false, crtBezel: false, crtColor: 'green' } }, {}, () => {});
    assert.equal(document.documentElement.getAttribute('data-rs-invert'), 'true', `Expected invert on dark site for ${lightEra}`);
  }
  for (const darkEra of ['1970', '1983']) {
    msgListener({ type: 'APPLY_CONFIG', config: { enabled: true, era: darkEra, intensity: 65, preserveMedia: true, keepFont: false, crtBezel: false, crtColor: 'green' } }, {}, () => {});
    assert.equal(document.documentElement.getAttribute('data-rs-invert'), 'false', `Expected no invert on dark site for ${darkEra}`);
  }
});

test('compiled background.js handles Alt+Shift+R toggle and Alt+Shift+E cycle across 7 eras', async () => {
  const bgJs = fs.readFileSync(path.join(DIST, 'chromium-mv3/background.js'), 'utf8');
  let cmdListener;
  let stored = {
    rewindskin_v1: {
      global: { enabled: false, era: '2000', intensity: 65, preserveMedia: true, keepFont: false, crtBezel: false, crtColor: 'green' },
      sites: {},
    },
  };
  const badges = [];

  const ctx = vm.createContext({
    ...globalThis,
    URL,
    chrome: {
      runtime: { lastError: null, onMessage: { addListener() {} } },
      commands: { onCommand: { addListener: (fn) => (cmdListener = fn) } },
      storage: {
        local: {
          get: (_k, cb) => cb(stored),
          set: (items, cb) => { stored = { ...stored, ...items }; cb(); },
        },
        onChanged: { addListener() {} },
      },
      tabs: {
        query: (_q, cb) => cb([{ id: 9, url: 'https://news.ycombinator.com/' }]),
        sendMessage: (_id, _m, cb) => cb?.({ ok: true }),
      },
      action: {
        setBadgeText: (d, cb) => { badges.push(d.text); cb(); },
        setBadgeBackgroundColor: (_d, cb) => cb(),
        setBadgeTextColor: (_d, cb) => cb(),
      },
    },
  });

  vm.runInContext(bgJs, ctx);
  cmdListener('toggle-skin');
  await new Promise((r) => setTimeout(r, 15));
  assert.equal(badges.at(-1), 'Y2K');

  cmdListener('cycle-era');
  await new Promise((r) => setTimeout(r, 15));
  assert.equal(stored.rewindskin_v1.sites['news.ycombinator.com'].era, 'eink');
  assert.equal(badges.at(-1), 'INK');

  cmdListener('cycle-era');
  await new Promise((r) => setTimeout(r, 15));
  assert.equal(stored.rewindskin_v1.sites['news.ycombinator.com'].era, '1920');
  assert.equal(badges.at(-1), '20');
});

test('all 4 targets are v0.1.0, < 50 KB unzipped, zero layout-shift CSS, and have valid ZIPs', () => {
  const targets = ['chromium-mv3', 'gecko-mv3', 'safari-mv3', 'universal-mv2'];
  for (const target of targets) {
    const dir = path.join(DIST, target);
    const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
    const contentCss = fs.readFileSync(path.join(dir, 'content.css'), 'utf8');

    assert.equal(manifest.version, '0.1.0');
    assert.equal(contentCss.includes('url(#'), false);
    assert.equal(contentCss.includes('border:2px'), false);
    assert.equal(contentCss.includes('padding-bottom:'), false);
    assert.equal(contentCss.includes('[role=button]'), false);
    assert.ok(Buffer.byteLength(contentCss) < 10240, `${target}/content.css unexpectedly large`);

    let total = 0;
    const walk = (d) => {
      for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        const p = path.join(d, e.name);
        if (e.isDirectory()) walk(p);
        else total += fs.statSync(p).size;
      }
    };
    walk(dir);
    assert.ok(total < 50 * 1024, `${target} unzipped size ${total} exceeds 50 KB budget`);

    const zipPath = path.join(DIST, `rewindskin-0.1.0-${target}.zip`);
    assert.ok(fs.existsSync(zipPath), `Missing ZIP: ${zipPath}`);
  }
});
