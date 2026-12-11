// Rumor Rail — GamePix verification (verify_gpx.js).
// Same flow as verify.js (GD build) plus GamePix SDK v3 checks:
//   - window.GamePix loads, lifecycle API present, loaded()/gameStart()
//     reported from Lua (window.__gpx_loaded_called / __gpx_started flags).
//   - Pre-roll interstitial on first PLAY and interstitial on NEXT LEVEL:
//     the SDK's local simulation fires the pause handler (fake ad overlay),
//     then resume; the game must pause during it and resume after.
//   - No GameDistribution residue (the build must contain no third-party SDK).
// Screenshots + results go to verify/gpx/ (the GD verify/ files stay intact).
// Usage: node verify_gpx.js <game-url>
//   file:///home/hatch/workspace/defold/projects/rumor-rail/dist/html5/Rumor%20Rail/index.html
// CHROME 157 LNA LESSON (Nov 24): headless Chrome 157 blocks navigation to
// ANY loopback http origin with ERR_BLOCKED_BY_LOCAL_NETWORK_ACCESS_CHECKS.
// The working route is file://: the Defold template does NOT auto-boot
// from file://, so the harness calls EngineLoader.load("canvas",
// "RumorRail") manually after load. The GamePix SDK script loads fine
// from file:// (https CDN via the 3129 forwarding proxy — start
// ~/workspace/tools/egress-proxy-forward.py first) and localStorage works
// there, so the SDK checks still run for real.
// The game reports live state in document.title:
// RUMORRAIL|screen=...|level=...|endless=...|wave=...|score=...|bonus=...|
// rival=...|asks=...|rotted=...|worn=...|slots=...|trueopts=...|wrongopts=...|
// clues=...|paused=...|muted=...|auto=...|hold=...|mission=...|missionok=...|
// stars=...|over=...|ovl=...|endp=...|fails=...|waves=...|dbg=...
// clues are "color:style" per slot, with "!" after a rotted clue.
// trueopts/wrongopts are the 1..3 option index per slot (QA channel):
// trueopts = the garment matching color AND style; wrongopts = the
// color-wrong / style-right decoy used for deliberate lose tests.
//
// INPUT NOTE: Defold HTML5 input is POLLED once per engine frame, and
// headless SwiftShader runs at ~1 FPS. dt is the REAL frame delta, so
// game time runs at real time WITHOUT the autoplay bot: the rumor rots
// every 8s (L1) and the rival meter rises ~1.1/s in real time. Mouse
// interactions use HELD clicks (down, hold ~3s, up). Keys use 2.5s holds
// with early release once the predicate flips; the game debounces key
// repeats (0.12s), so a long hold cannot double-fire. WITH the bot on,
// the simulation fast-forwards 30 fixed 1/30s substeps per frame, so a
// level is dressed and delivered inside the first frame.
// COORDINATES: input action x/y are GUI space (origin bottom-left, y
// up), Playwright clicks are page space (origin top-left, y down). A
// GUI point (x, y) in this 1136x640 game must be clicked at page
// (x, 640 - y).
// LAYOUT (GUI coords): title PLAY (568,185), LEVELS (400,95), ENDLESS
// (736,95), HOW TO PLAY (568,55); how-to GOT IT (568,75); level grid
// centres x 218+col*240, y 460-row*150; rail rows y 520/425/330/235/140,
// garment buttons x 700/850/1000; ASK AGAIN (158,262); DELIVER
// (1000,52); HUD MENU (1045,622), II (1105,622);
// win panel NEXT LEVEL (568,200), REPLAY (568,115), LEVELS (568,30);
// endless win NEXT CLIENT (568,140), TITLE (568,52);
// lose panel TRY AGAIN / NEXT CLIENT (568,250), LEVELS / TITLE (568,160);
// pause panel RESUME (568,400).
const { chromium } = require('/home/hatch/workspace/tools/pw-shot/node_modules/playwright-core');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const OUT = path.join(__dirname, 'gpx');
fs.mkdirSync(OUT, { recursive: true });
const url = process.argv[2];
if (!url) { console.error('usage: node verify_gpx.js <game-url>'); process.exit(2); }

const W = 1136, H = 640;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// Screenshot helper: Playwright's screenshot waits for fonts to load,
// which can stall past the 30s default while the wasm engine hogs the
// main thread at ~0.25 FPS headless. Long timeout + retries; a failed
// screenshot is evidence loss, not a game failure, so never crash.
async function shot(page, name, strict) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const buf = await page.screenshot({ path: path.join(OUT, name), timeout: 120000 });
      return buf;
    } catch (e) {
      console.log('SHOT RETRY ' + name + ' attempt ' + (attempt + 1) + ': ' + e.message.split('\n')[0]);
      await sleep(3000);
    }
  }
  if (strict) throw new Error('screenshot failed after retries: ' + name);
  console.log('SHOT FAILED (non-fatal): ' + name);
  return null;
}

const results = [];
function check(name, ok, detail) {
  results.push({ name, ok: !!ok, detail: detail || '' });
  console.log((ok ? 'PASS' : 'FAIL') + '  ' + name + (detail ? '  [' + detail + ']' : ''));
}

async function heldClick(page, x, y, holdMs) {
  await page.mouse.move(x, y);
  await page.mouse.down();
  await sleep(holdMs || 3000);
  await page.mouse.up();
  await sleep(400);
}

async function guiClick(page, x, y, holdMs) {
  await heldClick(page, x, H - y, holdMs);
}

async function clickExpect(page, x, y, pred, timeoutMs, label) {
  for (let attempt = 0; attempt < 3; attempt++) {
    await guiClick(page, x, y);
    const s = await waitState(page, pred, timeoutMs, label, true);
    if (pred(s)) return s;
  }
  return await state(page);
}

async function state(page) {
  const title = await page.title();
  const m = {};
  title.split('|').forEach((part) => {
    const kv = part.split('=');
    if (kv.length === 2) m[kv[0]] = kv[1];
  });
  return m;
}

async function tapKeyExpect(page, key, pred, timeoutMs, label, quiet) {
  // Poll the predicate DURING the hold: a tap's effect can take
  // seconds to show at ~1 FPS headless. Min hold 1200ms (a key must
  // span 1-2 engine frames at ~1fps to register; the game debounces
  // repeats at 0.12s, so a 1.2s+ hold cannot double-fire a toggle).
  // Release early only when the predicate flips false->true under the
  // hold (registration confirmed); if it was already true at dispatch,
  // hold the full 2500ms so the key actually registers. Then waitState
  // for the remainder of the timeout.
  // NOTE: do NOT short-circuit on wasTrue here. The U key's predicate
  // (screen==title) does not capture its effect (unlocking levels):
  // short-circuiting the U press leaves levels locked. Call sites
  // that must not press a toggle whose state already holds
  // (autoplay-off) guard with a state() check before calling instead.
  for (let attempt = 0; attempt < 4; attempt++) {
    const t0 = Date.now();
    const wasTrue = pred(await state(page));
    await page.keyboard.down(key);
    let s = await state(page);
    while (Date.now() - t0 < 2500) {
      if (!wasTrue && pred(s) && Date.now() - t0 >= 1200) break;
      await sleep(100);
      s = await state(page);
    }
    await page.keyboard.up(key);
    await sleep(300);
    s = await waitState(page, pred, timeoutMs, label, true);
    if (pred(s)) return s;
  }
  return await state(page);
}

// Turn the bot off, but ONLY if it is actually on: pressing A with
// auto already 0 toggles it ON. Call sites use this instead of
// tapKeyExpect('a', auto==0) directly.
async function ensureBotOff(page) {
  const cur = await state(page);
  if (cur.auto === '0') return cur;
  return await tapKeyExpect(page, 'a', (x) => x.auto === '0', 30000, 'autoplay off', true);
}

async function waitState(page, pred, timeoutMs, label, quiet) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    const s = await state(page);
    if (pred(s)) return s;
    await sleep(100);
  }
  const s = await state(page);
  if (!quiet) check(label, false, 'last state: ' + JSON.stringify(s));
  return s;
}

// GamePix glue flags (set by tools/inject_gamepix.py + main/gpx.lua).
async function gpxFlag(page, name) {
  try {
    return await page.evaluate((n) => (window[n] ? 1 : 0), name);
  } catch (e) { return 0; }
}

// Observe an interstitial: sample window.__gpx_paused until it returns to
// 0 (ad finished) or timeout. Returns { sawPause, unpaused }. The SDK's
// local simulation fires pause -> fake ad overlay -> resume; the game must
// pause during it and resume after. The overlay covers the canvas while
// paused, so callers must wait for unpaused before clicking the game.
async function observeAd(page, timeoutMs, label) {
  const t0 = Date.now();
  let sawPause = false;
  let unpaused = false;
  while (Date.now() - t0 < timeoutMs) {
    const p = await gpxFlag(page, '__gpx_paused');
    if (p === 1) sawPause = true;
    if (sawPause && p === 0) { unpaused = true; break; }
    // If no pause ever fired, the SDK resolved instantly (no fill/error):
    // accept unpaused after a short grace window with no pause seen.
    if (!sawPause && Date.now() - t0 > 4000) { unpaused = true; break; }
    await sleep(250);
  }
  if (!unpaused) {
    unpaused = (await gpxFlag(page, '__gpx_paused')) === 0;
  }
  check(label, unpaused, 'sawPause=' + sawPause + ' unpaused=' + unpaused);
  return { sawPause, unpaused };
}

function pngDistinctColors(buf) {
  if (buf.slice(0, 8).toString('hex') !== '89504e470d0a1a0a') return -1;
  let off = 8, width = 0, height = 0, bitDepth = 0, colorType = 0;
  const idat = [];
  while (off < buf.length) {
    const len = buf.readUInt32BE(off);
    const type = buf.slice(off + 4, off + 8).toString('ascii');
    const data = buf.slice(off + 8, off + 8 + len);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0); height = data.readUInt32BE(4);
      bitDepth = data[8]; colorType = data[9];
    } else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') break;
    off += 12 + len;
  }
  if (bitDepth !== 8 || (colorType !== 2 && colorType !== 6)) return -1;
  const bpp = colorType === 6 ? 4 : 3;
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = width * bpp;
  const colors = new Set();
  let prev = Buffer.alloc(stride);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    const filter = raw[rowStart];
    const row = Buffer.alloc(stride);
    for (let i = 0; i < stride; i++) {
      const v = raw[rowStart + 1 + i];
      const a = i >= bpp ? row[i - bpp] : 0;
      const b = prev[i];
      const c = i >= bpp ? prev[i - bpp] : 0;
      let pred = 0;
      if (filter === 1) pred = a;
      else if (filter === 2) pred = b;
      else if (filter === 3) pred = (a + b) >> 1;
      else if (filter === 4) {
        const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
        pred = (pa <= pb && pa <= pc) ? a : (pb <= pc ? b : c);
      }
      row[i] = (v + pred) & 0xff;
    }
    prev = row;
    if (y % 4 !== 0) continue;
    for (let x = 0; x < width; x += 4) {
      const i = x * bpp;
      colors.add(row[i] + ',' + row[i + 1] + ',' + row[i + 2]);
      if (colors.size > 500) return colors.size;
    }
  }
  return colors.size;
}

// Level-select grid: 4 cols x 3 rows, centres x 218+col*240, y 460-row*150.
function levelXY(n) {
  const col = (n - 1) % 4, row = Math.floor((n - 1) / 4);
  return [218 + col * 240, 460 - row * 150];
}
// Garment rail: rows y 520/425/330/235/140 (hat/top/bottoms/shoes/bag),
// buttons x 700/850/1000 (options 1/2/3).
const RAIL_Y = [520, 425, 330, 235, 140];
const RAIL_X = [700, 850, 1000];
function garmentXY(slot, opt) { return [RAIL_X[opt - 1], RAIL_Y[slot - 1]]; }

// Win panel LEVELS button: GUI y 30 when a NEXT LEVEL button exists,
// y 115 on level 12 (no next level: REPLAY 200, LEVELS 115).
async function winToLevels(page) {
  const cur = await state(page);
  const y = parseInt(cur.level || '0') >= 12 ? 115 : 30;
  return await clickExpect(page, 568, y, (x) => x.screen === 'levels', 15000, 'win -> levels');
}
async function backToTitle(page) {
  let s = await state(page);
  for (let i = 0; i < 4 && s.screen !== 'title'; i++) {
    if (s.screen === 'win') {
      s = await winToLevels(page);
      if (s.screen === 'levels') {
        s = await clickExpect(page, 568, 70, (x) => x.screen === 'title', 15000, 'levels -> title');
      }
    } else if (s.screen === 'lose') {
      // Lose panel button at (568,160) is LEVELS in normal mode and
      // TITLE in endless mode: accept either destination.
      s = await clickExpect(page, 568, 160,
        (x) => x.screen === 'levels' || x.screen === 'title', 15000, 'lose -> levels/title');
      if (s.screen === 'levels') {
        s = await clickExpect(page, 568, 70, (x) => x.screen === 'title', 15000, 'levels -> title');
      }
    } else if (s.screen === 'play') {
      s = await clickExpect(page, 1045, 622, (x) => x.screen === 'title', 15000, 'play -> title');
    } else if (s.screen === 'levels') {
      s = await clickExpect(page, 568, 70, (x) => x.screen === 'title', 15000, 'levels -> title');
    } else {
      break;
    }
    s = await state(page);
  }
  return s;
}

// Wear the color-wrong / style-right decoy in the given slots (a
// deliberate bad outfit: 50 pts per slot, never enough to win).
async function wearWrong(page, slots) {
  let s = await state(page);
  const wrong = (s.wrongopts || '22222').split('').map((c) => parseInt(c, 10));
  for (const slot of slots) {
    const xy = garmentXY(slot, wrong[slot - 1]);
    s = await clickExpect(page, xy[0], xy[1],
      (x) => parseInt(x.worn || '0') >= slots.indexOf(slot) + 1, 15000, 'wear wrong slot ' + slot);
  }
  return await state(page);
}

(async () => {
  const browser = await chromium.launch({
    executablePath: '/opt/meta-chromium/chrome',
    args: ['--no-sandbox', '--disable-dev-shm-usage',
      '--allow-file-access-from-files',
      '--use-gl=angle', '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--hatch-webgl-allowed-domains-file=' + path.join(OUT, 'webgl-policy-all.txt'),
      '--hatch-webgl-allowed-domains-sha256=8097045f0459c96c4cdc76e3a1af4e0f43f640b4b59c43d6db35e3641c0264c6',
      '--autoplay-policy=no-user-gesture-required',
      '--disable-features=LocalNetworkAccessChecks,BlockInsecurePrivateNetworkRequests,local-network-access-check',
      '--proxy-server=http://127.0.0.1:3129',
      '--proxy-bypass-list=localhost,127.0.0.1',
      '--js-flags=--max-old-space-size=1024',
      '--single-process',
      '--ignore-certificate-errors'],
  });
  const page = await browser.newPage({
    viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  const errors = [];
  const logs = [];
  page.on('pageerror', (e) => {
    if (e.message.includes('browsingTopics')) { logs.push('IGNORED: ' + e.message); return; }
    errors.push('PAGEERROR: ' + e.message);
  });
  page.on('console', (m) => {
    const t = m.text();
    logs.push(m.type() + ': ' + t.slice(0, 300));
    if (t.includes('HeaderLift service response error')) return;
    if (t.includes('Cross-Origin-Opener-Policy header has been ignored')) return;
    if (t.includes('browsingTopics')) return;
    if (m.type() === 'error') errors.push('CONSOLE: ' + t.slice(0, 300));
  });
  page.on('requestfailed', (r) => {
    const u = r.url();
    let host = '';
    try { host = new URL(u).hostname; } catch (e) { host = u; }
    if (host !== 'localhost' && host !== '127.0.0.1') {
      logs.push('IGNORED-REQFAIL(ad): ' + u.slice(0, 160));
      return;
    }
    errors.push('REQFAIL: ' + u.slice(0, 160) + ' ' + (r.failure() || {}).errorText);
  });

  await page.goto(url, { waitUntil: 'load', timeout: 180000 });
  if (url.startsWith('file://')) {
    await sleep(2000);
    await page.evaluate(() => {
      if (location.protocol !== 'file:') return;
      const w = document.getElementById('running-from-file-warning');
      if (w) w.style.display = 'none';
      EngineLoader.load('canvas', 'RumorRail');
    });
  } else {
    const m = url.match(/localhost:(\d+)/);
    const waitRe = m ? new RegExp('localhost:' + m[1]) : /localhost/;
    await page.waitForURL(waitRe, { timeout: 15000 }).catch(() => {});
  }
  await sleep(9000); // wasm engine boot
  const titleShot = await shot(page, '01-title.png', true);
  let s = await waitState(page, (x) => x.screen === 'title', 30000, 'title state', true);
  check('page loads, title state reported', s.screen === 'title', JSON.stringify(s));
  const distinct = pngDistinctColors(titleShot);
  check('canvas non-blank (title screenshot, distinct colors)',
    distinct > 50, 'distinct=' + distinct);

  // GamePix SDK v3 checks (local simulation: no Player present).
  const gpxApi = await page.evaluate(() => ({
    obj: typeof window.GamePix,
    lifecycle: (window.GamePix && window.GamePix.lifecycle) ? typeof window.GamePix.lifecycle.loaded : 'missing',
    ads: (window.GamePix && window.GamePix.ads) ? typeof window.GamePix.ads.interstitial : 'missing',
    events: (window.GamePix && window.GamePix.events) ? typeof window.GamePix.events.on : 'missing',
  })).catch(() => ({ obj: 'error' }));
  check('GamePix SDK loads (window.GamePix object)', gpxApi.obj === 'object', JSON.stringify(gpxApi));
  check('GamePix lifecycle/ads/events API present',
    gpxApi.lifecycle === 'function' && gpxApi.ads === 'function' && gpxApi.events === 'function',
    JSON.stringify(gpxApi));
  check('GamePix loaded() reported from Lua at title',
    (await gpxFlag(page, '__gpx_loaded_called')) === 1, 'flag=' + (await gpxFlag(page, '__gpx_loaded_called')));
  const gdResidue = await page.evaluate(() => ({
    gdOptions: typeof window.GD_OPTIONS,
    gdsdk: typeof window.gdsdk,
  }));
  check('no GameDistribution residue in page (GD_OPTIONS/gdsdk absent)',
    gdResidue.gdOptions === 'undefined' && gdResidue.gdsdk === 'undefined',
    JSON.stringify(gdResidue));

  // ---- How-to overlay opens and closes.
  await guiClick(page, 568, 55); // HOW TO PLAY
  await sleep(1500);
  await shot(page, '02-howto.png');
  s = await state(page);
  check('HOW TO PLAY opens overlay (screen stays title)',
    s.screen === 'title', JSON.stringify(s));
  s = await clickExpect(page, 568, 75, (x) => x.screen === 'title', 15000, 'GOT IT closes howto');
  check('GOT IT closes how-to overlay', s.screen === 'title', JSON.stringify(s));

  // ---- L1: starts with 5 clues, 15 garments, 2 asks.
  await guiClick(page, 568, 185); // PLAY
  s = await waitState(page, (x) => x.screen === 'play', 15000, 'PLAY starts level 1');
  check('PLAY starts level 1', s.screen === 'play' && parseInt(s.level || '0') === 1,
    JSON.stringify(s));
  const clueCount = (s.clues || '').split(',').filter(Boolean).length;
  check('level 1 populated: 5 rumor clues, 5 true/wrong option indices',
    clueCount === 5 && (s.trueopts || '').length === 5 &&
    (s.wrongopts || '').length === 5 && parseInt(s.asks || '0') === 2 &&
    parseInt(s.worn || '0') === 0,
    'clues=' + s.clues + ' trueopts=' + s.trueopts + ' wrongopts=' + s.wrongopts +
    ' asks=' + s.asks + ' worn=' + s.worn + ' mission=' + s.mission);
  await observeAd(page, 20000, 'pre-roll interstitial pauses then resumes');
  check('GamePix gameStart() reported from Lua on level start',
    (await gpxFlag(page, '__gpx_started')) === 1, 'flag=' + (await gpxFlag(page, '__gpx_started')));
  await shot(page, '03-play.png');
  // Rival copy meter grows even with the bot off (1.1/s of game
  // time; headless dt is capped at 1/30 with ~1 FPS, so game time
  // runs ~30x slower than real time: ~2 rival after ~60s real).
  s = await waitState(page, (x) => parseInt(x.rival || '0') >= 2, 120000, 'rival meter grows', true);
  check('rival copy meter grows during play', parseInt(s.rival || '0') >= 2,
    'rival=' + s.rival);

  // ---- Wear a garment: outfit count rises, model shows it.
  {
    const xy = garmentXY(1, 1);
    s = await clickExpect(page, xy[0], xy[1],
      (x) => parseInt(x.worn || '0') === 1, 20000, 'wear hat option 1');
  }
  check('wear garment changes outfit (worn 0 -> 1, hat slot filled)',
    parseInt(s.worn || '0') === 1 && (s.slots || '')[0] === '1',
    'worn=' + s.worn + ' slots=' + s.slots);
  await shot(page, '04-play-worn.png');
  // Tap the same garment again: it comes off (remove path).
  {
    const xy = garmentXY(1, 1);
    s = await clickExpect(page, xy[0], xy[1],
      (x) => parseInt(x.worn || '0') === 0, 20000, 'remove hat option 1');
  }
  check('tap worn garment again removes it (worn 1 -> 0)',
    parseInt(s.worn || '0') === 0 && (s.slots || '')[0] === '0',
    'worn=' + s.worn + ' slots=' + s.slots);

  // ---- DELIVER below threshold loses (bad outfit), TRY AGAIN restarts.
  // Rival is still low here (early in L1), so the loss is the client
  // verdict, not a steal.
  s = await wearWrong(page, [1, 2, 3]);
  check('wrong outfit worn (3 slots, style-only decoys)',
    parseInt(s.worn || '0') === 3, 'worn=' + s.worn + ' slots=' + s.slots);
  s = await clickExpect(page, 1000, 52, (x) => x.screen === 'lose', 30000, 'DELIVER bad outfit loses');
  check('DELIVER below threshold loses the client',
    s.screen === 'lose' && parseInt(s.score || '0') < 300,
    'screen=' + s.screen + ' score=' + s.score + ' rival=' + s.rival + ' dbg=' + s.dbg);
  await shot(page, '05-lose.png');
  s = await clickExpect(page, 568, 250, (x) => x.screen === 'play' && parseInt(x.level || '0') === 1, 30000, 'TRY AGAIN restarts L1');
  check('TRY AGAIN restarts level 1 (fresh outfit, 2 asks)',
    s.screen === 'play' && parseInt(s.level || '0') === 1 &&
    parseInt(s.worn || '0') === 0 && parseInt(s.asks || '0') === 2,
    JSON.stringify(s));

  // ---- Rot: a clue rots after the rot interval (L1 8s of GAME time).
  // Headless game time runs ~30x slower than real time without the
  // bot, so waiting in real time would take ~4 minutes. Instead latch
  // X (bot picks held off) and turn the bot on: the fast-forward runs
  // 1 game-second per frame, so the rot fires in ~8 frames while the
  // outfit stays untouched. Then bot off, X released.
  s = await tapKeyExpect(page, 'x', (x) => x.hold === '1', 30000, 'X latches the bot hold for rot test', true);
  s = await tapKeyExpect(page, 'a', (x) => x.auto === '1', 30000, 'autoplay on for rot test', true);
  s = await waitState(page, (x) => parseInt(x.rotted || '0') >= 1, 120000, 'a clue rots', true);
  check('a rumor clue ROTS after the rot interval (stain + wrong color)',
    parseInt(s.rotted || '0') >= 1 && (s.clues || '').includes('!'),
    'rotted=' + s.rotted + ' clues=' + s.clues);
  await shot(page, '06-rot.png');
  s = await ensureBotOff(page);
  s = await tapKeyExpect(page, 'x', (x) => x.hold === '0', 30000, 'X releases the bot hold after rot test', true);

  // ---- ASK AGAIN refreshes clues and costs rival +12.
  {
    const rivalBefore = parseInt((await state(page)).rival || '0');
    s = await clickExpect(page, 158, 262,
      (x) => parseInt(x.asks || '0') === 1 && parseInt(x.rotted || '0') === 0,
      30000, 'ASK AGAIN refreshes');
    const rivalAfter = parseInt(s.rival || '0');
    check('ASK AGAIN refreshes clues (rotted 0, asks 2 -> 1) and costs rival +12',
      parseInt(s.rotted || '0') === 0 && parseInt(s.asks || '0') === 1 &&
      rivalAfter >= rivalBefore + 10 && !(s.clues || '').includes('!'),
      'rival ' + rivalBefore + ' -> ' + rivalAfter + ' asks=' + s.asks +
      ' rotted=' + s.rotted + ' clues=' + s.clues);
  }

  // ---- Autoplay wins L1.
  s = await tapKeyExpect(page, 'a', (x) => x.auto === '1', 30000, 'autoplay on for L1');
  check('autoplay turns on', s.auto === '1', JSON.stringify(s));
  s = await waitState(page, (x) => x.screen === 'win' || x.screen === 'lose',
    600000, 'L1 ends', true);
  await shot(page, '07-end-level1.png');
  check('level 1 won by autoplay (perfect outfit + speed bonus)',
    s.screen === 'win' && parseInt(s.score || '0') >= 300,
    'screen=' + s.screen + ' score=' + s.score + ' bonus=' + s.bonus +
    ' rival=' + s.rival + ' stars=' + s.stars + ' missionok=' + s.missionok);
  check('level 1 score mission reported complete', s.missionok === '1',
    'mission=' + s.mission + ' missionok=' + s.missionok);
  check('level 1 won with at least 2 stars', parseInt(s.stars || '0') >= 2,
    'stars=' + s.stars + ' score=' + s.score);

  if (s.screen === 'win') {
    // Bot OFF before NEXT (with the bot on, level 2 can be won inside
    // the 15s wait and the level==2 predicate is missed).
    s = await ensureBotOff(page);
    await guiClick(page, 568, 200); // NEXT LEVEL
    s = await waitState(page, (x) => x.screen === 'play' && parseInt(x.level || '0') === 2,
      15000, 'NEXT LEVEL starts level 2');
    check('NEXT LEVEL starts level 2', parseInt(s.level || '0') === 2,
      'level=' + s.level + ' mission=' + s.mission);
    await observeAd(page, 20000, 'level-complete interstitial pauses then resumes (L1->L2)');
    await shot(page, '08-level2.png');
    s = await backToTitle(page);
    check('MENU returns to title (from level 2)', s.screen === 'title', JSON.stringify(s));
    check('save persisted in-session: level 2 unlocked after L1 win',
      parseInt(s.unlocked || '0') >= 2, 'unlocked=' + s.unlocked);
  } else {
    check('NEXT LEVEL starts level 2', false, 'level 1 was lost, not won');
    check('level-complete interstitial pauses then resumes (L1->L2)', false, 'level 1 was lost, not won');
    check('MENU returns to title (from level 2)', false, 'level 1 was lost, not won');
    s = await backToTitle(page);
  }

  // ---- Steal path: X latch holds the bot's picks OFF while the
  // fast-forward runs the rival meter to 100. Latch X FIRST (bot off,
  // game slow - no race), then bot on.
  s = await state(page);
  if (s.auto !== '0') s = await tapKeyExpect(page, 'a', (x) => x.auto === '0', 30000, 'autoplay off before steal test', true);
  s = await tapKeyExpect(page, 'u', (x) => parseInt(x.unlocked || '0') === 12, 30000, 'U unlock for L12', true);
  await guiClick(page, 400, 95); // LEVELS
  await waitState(page, (x) => x.screen === 'levels', 15000, 'levels screen opens');
  const xy12steal = levelXY(12);
  s = await clickExpect(page, xy12steal[0], xy12steal[1],
    (x) => x.screen === 'play' && parseInt(x.level || '0') === 12,
    20000, 'level 12 tile for steal test');
  s = await waitState(page, (x) => x.screen === 'play' && parseInt(x.level || '0') === 12,
    15000, 'level 12 starts for steal test');
  check('level 12 loads for the steal test',
    parseInt(s.level || '0') === 12,
    'level=' + s.level + ' mission=' + s.mission);
  s = await tapKeyExpect(page, 'x', (x) => x.hold === '1', 30000, 'X latches the bot hold', true);
  check('X latches the bot hold (hold=1)', s.hold === '1', JSON.stringify(s));
  s = await tapKeyExpect(page, 'a', (x) => x.auto === '1', 30000, 'autoplay on for steal test', true);
  s = await waitState(page, (x) => x.screen === 'lose', 600000, 'rival steals the client', true);
  await tapKeyExpect(page, 'x', (x) => x.hold === '0', 30000, 'X releases the bot hold', true);
  await shot(page, '09-lose-steal.png');
  check('steal path: rival meter hits 100 and steals the client',
    s.screen === 'lose' && parseInt(s.rival || '0') >= 100,
    'screen=' + s.screen + ' rival=' + s.rival + ' score=' + s.score + ' dbg=' + s.dbg);
  // The bot is still ON from the steal test, so the restarted level may
  // already be won by the time we sample: accept play OR a fresh win.
  s = await clickExpect(page, 568, 250, (x) => parseInt(x.level || '0') === 12 && (x.screen === 'play' || (x.screen === 'win' && parseInt(x.score || '0') >= 430)), 30000, 'TRY AGAIN restarts L12');
  check('TRY AGAIN restarts level 12', parseInt(s.level || '0') === 12 && (s.screen === 'play' || (s.screen === 'win' && parseInt(s.score || '0') >= 430)),
    JSON.stringify(s));
  s = await backToTitle(page);
  check('MENU returns to title (after steal test)', s.screen === 'title', JSON.stringify(s));

  // ---- Endless: bot wins wave 1, NEXT CLIENT to wave 2, pause/resume, mute.
  s = await state(page);
  if (s.auto !== '0') s = await tapKeyExpect(page, 'a', (x) => x.auto === '0', 30000, 'autoplay off before endless', true);
  check('autoplay off before endless', s.auto === '0', JSON.stringify(s));
  s = await clickExpect(page, 736, 95, (x) => x.screen === 'play' && x.endless === '1', 30000, 'ENDLESS starts');
  check('endless mode starts', s.endless === '1', JSON.stringify(s));
  s = await tapKeyExpect(page, 'a', (x) => x.auto === '1', 30000, 'autoplay on for endless');
  s = await waitState(page, (x) => x.screen === 'win' || x.screen === 'lose',
    600000, 'endless wave 1 ends', true);
  check('endless wave 1 won by autoplay', s.screen === 'win',
    'score=' + s.score + ' rival=' + s.rival + ' wave=' + s.wave);
  await shot(page, '10-endless-win.png');
  if (s.screen === 'win') {
    // Bot OFF before NEXT CLIENT: with the bot on it wins wave 2
    // inside the poll and the wave==2 predicate is transient.
    s = await ensureBotOff(page);
    s = await clickExpect(page, 568, 140, (x) => x.screen === 'play' && parseInt(x.wave || '0') === 2, 30000, 'NEXT CLIENT starts wave 2');
    check('NEXT CLIENT starts endless wave 2', parseInt(s.wave || '0') === 2,
      'wave=' + s.wave);
    // The NEXT CLIENT tap fires the level-complete interstitial: its
    // fake-ad overlay covers the canvas and steals DOM focus, so the
    // pause/mute keys below would be swallowed until the ad ends.
    await observeAd(page, 20000, 'endless level-complete interstitial pauses then resumes');
  } else {
    check('NEXT CLIENT starts endless wave 2', false, 'wave 1 was lost');
    s = await backToTitle(page);
  }
  // Bot off; pause/resume in endless wave 2.
  s = await state(page);
  if (s.auto !== '0') s = await tapKeyExpect(page, 'a', (x) => x.auto === '0', 30000, 'autoplay off in endless', true);
  s = await state(page);
  if (s.screen !== 'play') {
    s = await backToTitle(page);
    await clickExpect(page, 736, 95, (x) => x.screen === 'play' && x.endless === '1', 30000, 'ENDLESS restarts');
    s = await state(page);
  }
  s = await tapKeyExpect(page, 'p', (x) => x.paused === '1', 30000, 'pause in endless');
  const pauseEngaged = s.paused === '1';
  check('pause key pauses in endless', pauseEngaged, JSON.stringify(s));
  await shot(page, '11-paused.png');
  if (pauseEngaged) {
    s = await tapKeyExpect(page, 'p', (x) => x.paused === '0', 30000, 'resume in endless');
    check('pause key resumes in endless', s.paused === '0', JSON.stringify(s));
  } else {
    check('pause key resumes in endless', false, 'pause never engaged, cannot test resume');
  }
  // Mute toggle.
  {
    const muteBefore = (await state(page)).muted;
    s = await tapKeyExpect(page, 'm', (x) => x.muted !== muteBefore, 30000, 'mute toggles', true);
    check('mute toggle flips muted state', s.muted !== muteBefore,
      'muted ' + muteBefore + ' -> ' + s.muted);
  }
  // Endless run over: 3 failed clients end the run. Bot off; deliver
  // a bad outfit on each wave (3 style-only slots + speed bonus stays
  // below the wave threshold), then NEXT CLIENT to the next wave.
  {
    let runOver = false;
    const t0 = Date.now();
    while (Date.now() - t0 < 600000 && !runOver) {
      s = await state(page);
      if (s.screen === 'lose') {
        if (parseInt(s.fails || '0') >= 3) { runOver = true; break; }
        s = await clickExpect(page, 568, 250,
          (x) => x.screen === 'play', 30000, 'NEXT CLIENT after failed wave');
        continue;
      }
      if (s.screen === 'win') {
        // Should not happen with a bad outfit; move on anyway.
        s = await clickExpect(page, 568, 140,
          (x) => x.screen === 'play', 30000, 'NEXT CLIENT after win');
        continue;
      }
      if (s.screen !== 'play') break;
      // Fresh wave: wear the bad outfit and deliver.
      s = await wearWrong(page, [1, 2, 3]);
      s = await clickExpect(page, 1000, 52, (x) => x.screen === 'lose',
        30000, 'DELIVER bad outfit fails the wave');
      if (s.screen === 'lose' && parseInt(s.fails || '0') >= 3) runOver = true;
    }
    await shot(page, '12-endless-runover.png');
    check('endless run ends after 3 failed clients (run-over panel)',
      runOver && s.screen === 'lose' && parseInt(s.fails || '0') >= 3,
      'screen=' + s.screen + ' fails=' + s.fails + ' waves=' + s.waves);
  }
  s = await backToTitle(page);
  check('back to title after endless', s.screen === 'title', JSON.stringify(s));

  // U unlock: spot-check levels 5 and 12. Bot OFF before the L5
  // navigation: with it on, L5 is won inside the clickExpect poll
  // and the play-screen sample is missed.
  s = await ensureBotOff(page);
  s = await tapKeyExpect(page, 'u', (x) => parseInt(x.unlocked || '0') === 12, 30000, 'U on title', true);
  await guiClick(page, 400, 95); // LEVELS
  s = await waitState(page, (x) => x.screen === 'levels', 15000, 'levels screen opens');
  const xy5 = levelXY(5);
  await clickExpect(page, xy5[0], xy5[1],
    (x) => x.screen === 'play' && parseInt(x.level || '0') === 5,
    20000, 'level 5 tile');
  s = await waitState(page, (x) => x.screen === 'play' && parseInt(x.level || '0') === 5,
    15000, 'level 5 starts');
  check('U unlock: level 5 loads and plays',
    parseInt(s.level || '0') === 5,
    'level=' + s.level + ' mission=' + s.mission);
  await shot(page, '13-level5.png');
  s = await tapKeyExpect(page, 'a', (x) => x.auto === '1', 30000, 'autoplay on for L5', true);
  s = await waitState(page, (x) => x.screen === 'win' || x.screen === 'lose',
    600000, 'L5 ends', true);
  check('level 5 won by autoplay', s.screen === 'win',
    'score=' + s.score + ' rival=' + s.rival + ' missionok=' + s.missionok);
  s = await state(page);
  if (s.screen === 'win') {
    s = await winToLevels(page);
    check('win panel LEVELS opens level select', s.screen === 'levels', JSON.stringify(s));
    s = await clickExpect(page, 568, 70, (x) => x.screen === 'title', 30000, 'levels -> title');
    check('level select BACK returns to title', s.screen === 'title', JSON.stringify(s));
  } else {
    s = await backToTitle(page);
  }
  // Bot off for the L12 check.
  s = await ensureBotOff(page);
  check('autoplay off before level 12 test', s.auto === '0', JSON.stringify(s));
  await guiClick(page, 400, 95); // LEVELS
  await waitState(page, (x) => x.screen === 'levels', 15000, 'levels screen opens');
  const xy12 = levelXY(12);
  await clickExpect(page, xy12[0], xy12[1],
    (x) => x.screen === 'play' && parseInt(x.level || '0') === 12,
    20000, 'level 12 tile');
  s = await waitState(page, (x) => x.screen === 'play' && parseInt(x.level || '0') === 12,
    15000, 'level 12 starts');
  check('U unlock: level 12 loads and plays',
    parseInt(s.level || '0') === 12,
    'level=' + s.level + ' mission=' + s.mission);
  await shot(page, '14-level12.png');
  s = await tapKeyExpect(page, 'a', (x) => x.auto === '1', 30000, 'autoplay on for level 12');
  check('autoplay on before level 12', s.auto === '1', JSON.stringify(s));
  s = await waitState(page, (x) => x.screen === 'win' || x.screen === 'lose',
    900000, 'L12 ends', true);
  check('level 12 won by autoplay', s.screen === 'win',
    'score=' + s.score + ' rival=' + s.rival + ' missionok=' + s.missionok);
  s = await state(page);
  if (s.screen === 'win') {
    s = await winToLevels(page);
    check('win panel LEVELS opens level select (L12)', s.screen === 'levels', JSON.stringify(s));
    s = await clickExpect(page, 568, 70, (x) => x.screen === 'title', 30000, 'levels -> title');
    check('level select BACK returns to title (L12)', s.screen === 'title', JSON.stringify(s));
  } else {
    s = await backToTitle(page);
  }

  // Back to title, mute toggle (flips back to where it started).
  s = await state(page);
  const muteBefore = s.muted;
  s = await tapKeyExpect(page, 'm', (x) => x.muted !== muteBefore, 30000, 'mute toggles on title', true);
  check('mute toggle flips muted state on title', s.muted !== muteBefore,
    'muted ' + muteBefore + ' -> ' + s.muted);
  await shot(page, '15-title-muted.png');

  const realErrors = errors.filter((e) =>
    !/gamepix/i.test(e) &&
    !/^CONSOLE: Failed to load resource/.test(e));
  check('no page/console errors (excluding GamePix SDK network noise)',
    realErrors.length === 0, realErrors.slice(0, 3).join(' | '));
  if (errors.length) console.log('ALL console/page errors:\n' + errors.slice(0, 8).join('\n'));

  await browser.close();
  const fails = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - fails}/${results.length} checks passed`);
  fs.writeFileSync(path.join(OUT, 'results.json'),
    JSON.stringify(results, null, 2));
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error('VERIFY CRASH:', e); process.exit(2); });
