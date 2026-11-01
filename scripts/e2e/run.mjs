// E2E check + documentation screenshots for the Mochi extension.
// usage: node run.mjs <extensionDir> <screenshotOutDir>
import puppeteer from 'puppeteer-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const [extDir, outDir] = process.argv.slice(2);
const headless = process.env.HEADFUL ? false : true;
fs.mkdirSync(outDir, { recursive: true });
const demo = fs.readFileSync(new URL('./demo.html', import.meta.url));
const server = http.createServer((_, res) => { res.writeHead(200, { 'content-type': 'text/html' }); res.end(demo); }).listen(0, '127.0.0.1');
await new Promise(r => server.once('listening', r));
const base = `http://127.0.0.1:${server.address().port}/`;
const errors = [];
const log = (...a) => console.log('•', ...a);
const sleep = ms => new Promise(r => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless, pipe: true, enableExtensions: [path.resolve(extDir)],
  defaultViewport: null, args: ['--window-size=1280,860', '--force-device-scale-factor=1.5', '--hide-scrollbars', '--no-first-run'],
});
try {
  const swTarget = await browser.waitForTarget(t => t.type() === 'service_worker' && t.url().endsWith('/assets/background.js'), { timeout: 15000 });
  const extId = new URL(swTarget.url()).host;
  const worker = await swTarget.worker();
  worker.on('console', m => { if (m.type() === 'error') errors.push(`[worker] ${m.text()}`); });
  log('extension id', extId);
  const extUrl = p => `chrome-extension://${extId}/src/entrypoints/${p}`;

  const watch = (page, name) => {
    page.on('pageerror', e => errors.push(`[${name}] ${e.message}`));
    page.on('console', m => { if (m.type() === 'error') errors.push(`[${name}] ${m.text()}`); });
    return page;
  };
  const openExt = async (p, viewport) => {
    const page = watch(await browser.newPage(), p);
    if (viewport) await page.setViewport(viewport);
    await page.goto(extUrl(p), { waitUntil: 'networkidle0' });
    await sleep(400);
    return page;
  };
  const shot = async (page, name, opts = {}) => { await sleep(350); await page.screenshot({ path: path.join(outDir, `${name}.png`), ...opts }); log('screenshot', name); };
  const db = async (page, fn, arg) => {
    await page.evaluate(() => {
      const open = () => new Promise((res, rej) => { const r = indexedDB.open('local-library', 2); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
      const req = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
      window.__db = {
        put: async (store, record) => { const d = await open(); try { return await req(d.transaction(store, 'readwrite').objectStore(store).put({ createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), ...record })); } finally { d.close(); } },
        all: async store => { const d = await open(); try { return await req(d.transaction(store).objectStore(store).getAll()); } finally { d.close(); } },
      };
    });
    return page.evaluate(fn, arg);
  };

  // ---------- 1. Onboarding (fresh profile) ----------
  const popupViewport = { width: 480, height: 620, deviceScaleFactor: 2 };
  let popup = await openExt('popup/index.html', popupViewport);
  await shot(popup, 'onboarding');
  await popup.click('.onboarding .button');
  await sleep(400);

  // ---------- 2. Seed collections ----------
  const C = { home: 'col-home', type: 'col-type', color: 'col-color' };
  await db(popup, async arg => { const { put } = window.__db;
    await put('collections', { id: arg.home, name: 'Living room', description: 'Warm minimal, arches, olive and terracotta.', itemOrder: [] });
    await put('collections', { id: arg.type, name: 'Type & print', description: 'Editorial layouts and type pairings.', itemOrder: [] });
    await put('collections', { id: arg.color, name: 'Palettes', description: 'Colour studies to pull from.', itemOrder: [] });
  }, C);

  // ---------- 3. Real region captures through the content script + service worker ----------
  const captures = [
    ['room', C.home, [64, 230, 1216, 760]], ['product', C.home, [64, 230, 1216, 760]],
    ['poster', C.type, [64, 230, 760, 760]], ['type', C.type, [64, 230, 1216, 560]],
    ['palette', C.color, [64, 230, 1216, 660]], ['hills', C.color, [64, 230, 1216, 760]],
  ];
  let overlayShot = false;
  for (const [view, collectionId, [x1, y1, x2, y2]] of captures) {
    const page = watch(await browser.newPage(), `demo:${view}`);
    await page.goto(`${base}?v=${view}`, { waitUntil: 'load' });
    await page.bringToFront();
    const url = page.url();
    const started = await worker.evaluate(async (url, collectionId) => {
      const [tab] = await chrome.tabs.query({ url });
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['assets/content.js'] });
      // inject twice on purpose: must not stack listeners or overlays
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['assets/content.js'] });
      return chrome.tabs.sendMessage(tab.id, { type: 'START_CAPTURE', collectionId, mode: 'region' });
    }, url, collectionId);
    if (!started?.ok) throw new Error(`START_CAPTURE failed: ${JSON.stringify(started)}`);
    const overlays = await page.evaluate(() => document.querySelectorAll('mochi-capture').length);
    if (overlays !== 1) throw new Error(`expected 1 overlay, found ${overlays}`);
    await page.mouse.move(x1, y1); await page.mouse.down(); await page.mouse.move((x1 + x2) / 2, (y1 + y2) / 2, { steps: 4 }); await page.mouse.move(x2, y2, { steps: 4 }); await page.mouse.up();
    if (!overlayShot) { await shot(page, 'capture-overlay'); overlayShot = true; }
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => !document.querySelector('mochi-capture'), { timeout: 8000 });
    await page.close();
  }

  // Verify captures: count, collection, and high-DPI pixel size (selection × 1.5).
  popup = await openExt('popup/index.html', popupViewport);
  const stored = await popup.evaluate(async () => {
    const database = await new Promise(r => { const q = indexedDB.open('local-library', 2); q.onsuccess = () => r(q.result); });
    const items = await new Promise(r => { const q = database.transaction('inspiration-items').objectStore('inspiration-items').getAll(); q.onsuccess = () => r(q.result); });
    const out = [];
    for (const item of items) { const bmp = await createImageBitmap(await (await fetch(item.imageData)).blob()); out.push({ title: item.pageTitle, col: item.collectionIds, w: bmp.width, h: bmp.height, thumb: !!item.thumbnailData, url: item.sourceUrl, bytes: item.imageData.length }); }
    return out;
  });
  console.table(stored);
  const room = stored.find(s => s.title.startsWith('Warm minimal'));
  const expected = { w: Math.round((1216 - 64) * 1.5), h: Math.round((760 - 230) * 1.5) };
  log('room capture', room.w, 'x', room.h, 'expected ≈', expected.w, 'x', expected.h);
  if (stored.length !== captures.length) throw new Error(`expected ${captures.length} items, got ${stored.length}`);
  if (Math.abs(room.w - expected.w) > 3 || Math.abs(room.h - expected.h) > 3) throw new Error('high-DPI crop size is wrong');

  // ---------- 3b. The real popup path: popup asks the background to start a capture on the active tab ----------
  {
    const target = watch(await browser.newPage(), 'demo:popup-flow');
    await target.goto(`${base}?v=palette`, { waitUntil: 'load' });
    await target.bringToFront(); // the demo page is the active tab; the popup page below is a background tab
    const started = await popup.evaluate(collectionId => chrome.runtime.sendMessage({ type: 'START_CAPTURE', collectionId }), C.color);
    if (!started?.ok) throw new Error(`popup START_CAPTURE failed: ${JSON.stringify(started)}`);
    await target.waitForFunction(() => document.querySelector('mochi-capture'), { timeout: 5000 });
    await target.mouse.move(100, 260); await target.mouse.down(); await target.mouse.move(500, 500, { steps: 6 }); await target.mouse.up();
    await target.keyboard.press('Enter');
    await target.waitForFunction(() => !document.querySelector('mochi-capture'), { timeout: 8000 });
    await target.close();
    const added = await db(popup, async collectionId => (await window.__db.all('inspiration-items')).filter(item => item.collectionIds.includes(collectionId)).sort((a, b) => b.position - a.position), C.color);
    if (added.length !== 3) throw new Error(`popup-path capture was not saved (palette collection has ${added.length} items)`);
    log('popup-path capture saved to collection ✓');
    await popup.evaluate(id => new Promise((res, rej) => { const q = indexedDB.open('local-library', 2); q.onsuccess = () => { const r = q.result.transaction('inspiration-items', 'readwrite').objectStore('inspiration-items').delete(id); r.onsuccess = res; r.onerror = rej; }; }), added[0].id);
  }

  // ---------- 4. Tags, notes and text cards ----------
  await db(popup, async arg => { const { put, all } = window.__db;
    const items = await all('inspiration-items');
    const tags = [['t-warm', 'warm'], ['t-serif', 'serif'], ['t-olive', 'olive'], ['t-clay', 'clay']];
    for (const [id, name] of tags) await put('tags', { id, name });
    const tagFor = { 'Warm minimal': ['t-warm', 't-olive'], 'Terracotta': ['t-clay', 't-warm'], 'Editorial': ['t-serif'], 'Type specimen': ['t-serif'], 'Desert': ['t-warm', 't-clay'], 'Dusk': ['t-warm'] };
    for (const item of items) { const key = Object.keys(tagFor).find(k => item.pageTitle.startsWith(k)); const view = new URL(item.sourceUrl).searchParams.get('v'); await put('inspiration-items', { ...item, domain: 'atelier.studio', sourceUrl: 'https://atelier.studio/' + view, tagIds: tagFor[key] ?? [], note: key === 'Warm minimal' ? 'Arch window + olive sofa. Look for a rug in the same sand tones.' : undefined }); }
    const roomItem = items.find(i => i.pageTitle.startsWith('Warm minimal'));
    await put('text-cards', { id: 'card-1', collectionId: arg.home, text: 'Keep it calm: three materials max — linen, oak, clay.', position: roomItem.position + 0.5, typography: {} });
    await put('sticky-notes', { id: 'note-1', collectionId: arg.home, text: 'Measure the alcove before ordering the sofa!', position: Date.now() + 10, size: { width: 150, height: 84 } });
  }, C);

  // ---------- 5. Popup screenshots ----------
  await popup.close();
  popup = await openExt('popup/index.html', popupViewport);
  await popup.evaluate(() => [...document.querySelectorAll('.collection-nav')].find(b => b.textContent.includes('Living room'))?.click());
  await shot(popup, 'popup');

  // Popup capture button on a non-capturable page must show an error, not throw.
  await popup.click('.header-actions .button');
  await sleep(800);
  const toastText = await popup.$eval('.toast', el => el.textContent).catch(() => '(no toast)');
  log('popup capture from extension tab ->', toastText);

  // ---------- 6. Full-page library, detail, share card, palette ----------
  const pageViewport = { width: 1440, height: 900, deviceScaleFactor: 2 };
  const lib = await openExt('library/index.html', pageViewport);
  await lib.evaluate(() => [...document.querySelectorAll('.collection-nav')].find(b => b.textContent.includes('All captures'))?.click());
  await shot(lib, 'library');
  const masonry = await lib.$$eval('.masonry-column', cols => cols.map(col => col.children.length));
  log('masonry columns (cards per column)', JSON.stringify(masonry));
  if (masonry.length < 3) throw new Error(`expected a multi-column masonry board, got ${masonry.length} columns`);
  await lib.evaluate(() => [...document.querySelectorAll('.card-open')].find(b => b.getAttribute('aria-label').includes('Warm minimal'))?.click());
  await sleep(500);
  await shot(lib, 'item-detail');
  await lib.evaluate(() => [...document.querySelectorAll('.detail-actions .button')].find(b => b.textContent.includes('Share'))?.click());
  await sleep(500);
  await lib.evaluate(() => [...document.querySelectorAll('.share-editor .segmented button')].find(b => b.textContent === 'square')?.click());
  await shot(lib, 'share-card');
  await lib.keyboard.press('Escape'); await sleep(200); await lib.keyboard.press('Escape'); await sleep(300);
  await lib.keyboard.down('Control'); await lib.keyboard.press('k'); await lib.keyboard.up('Control');
  await sleep(250); await lib.keyboard.type('pal'); await shot(lib, 'command-palette');
  await lib.keyboard.press('Escape');

  // Tag filter + undo delete sanity checks
  await lib.evaluate(() => [...document.querySelectorAll('.tag-slicer button')].find(b => b.textContent === '#serif')?.click());
  await sleep(300);
  const serifCount = await lib.$$eval('.inspiration-card', els => els.length);
  log('cards with #serif filter', serifCount);
  await lib.evaluate(() => [...document.querySelectorAll('.tag-slicer button')].find(b => b.textContent === 'Clear')?.click());
  await sleep(300);
  const before = await lib.$$eval('.inspiration-card', els => els.length);
  await lib.hover('.inspiration-card'); await lib.click('.inspiration-card .card-actions button'); await sleep(500);
  const afterDelete = await lib.$$eval('.inspiration-card', els => els.length);
  await lib.evaluate(() => [...document.querySelectorAll('.toast button')].find(b => b.textContent === 'Undo')?.click()); await sleep(600);
  const afterUndo = await lib.$$eval('.inspiration-card', els => els.length);
  log('delete/undo card counts', before, afterDelete, afterUndo);
  if (afterDelete !== before - 1 || afterUndo !== before) throw new Error('delete/undo failed');

  // ---------- 7. Settings + dark mode ----------
  const settings = await openExt('options/index.html', { width: 1100, height: 1020, deviceScaleFactor: 2 });
  await shot(settings, 'settings');
  await settings.evaluate(() => [...document.querySelectorAll('.segmented button')].find(b => b.textContent === 'Dark')?.click());
  await sleep(600);
  const libTheme = await lib.evaluate(() => document.documentElement.dataset.theme);
  log('library theme after switching in settings (live sync):', libTheme);
  await lib.bringToFront();
  await shot(lib, 'library-dark');
  popup = await openExt('popup/index.html', popupViewport);
  await popup.evaluate(() => [...document.querySelectorAll('.collection-nav')].find(b => b.textContent.includes('Type'))?.click());
  await shot(popup, 'popup-dark');
  await settings.evaluate(() => [...document.querySelectorAll('.segmented button')].find(b => b.textContent === 'System')?.click());
  await sleep(300);
} finally {
  await browser.close();
  server.close();
}
console.log(errors.length ? `\nConsole errors (${errors.length}):\n${errors.join('\n')}` : '\nNo console errors.');
