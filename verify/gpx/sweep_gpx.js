// Rumor Rail — full 12-level autoplay sweep, GamePix build (owner full-gameplay-test rule).
// U-unlocks all levels on the title screen, turns the autoplay bot on, then
// wins every level 1..12 in turn via the level-select grid, recording the
// result of each. Writes verify/gpx/sweep_results.json.
// Usage: node verify/gpx/sweep_gpx.js
const { chromium } = require('/home/hatch/workspace/tools/pw-shot/node_modules/playwright-core');
const fs = require('fs');
const path = require('path');

const OUT = __dirname;
const W = 1136, H = 640;
const url = 'file:///home/hatch/workspace/defold/projects/rumor-rail/dist/html5/Rumor%20Rail/index.html';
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
function log(...a) { console.log(...a); }

async function heldClick(page, x, y, holdMs) {
  await page.mouse.move(x, y);
  await page.mouse.down();
  await sleep(holdMs || 3000);
  await page.mouse.up();
  await sleep(400);
}
async function guiClick(page, x, y, holdMs) { await heldClick(page, x, H - y, holdMs); }
async function heldKey(page, key, holdMs) {
  await page.keyboard.down(key);
  await sleep(holdMs || 2500);
  await page.keyboard.up(key);
  await sleep(300);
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
async function waitState(page, pred, timeoutMs, label, quiet) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    const s = await state(page);
    if (pred(s)) return s;
    await sleep(100);
  }
  const s = await state(page);
  if (!quiet) log('TIMEOUT waiting for:', label, JSON.stringify(s));
  return s;
}
async function tapKeyExpect(page, key, pred, timeoutMs, label, quiet) {
  // Long holds: headless SwiftShader runs ~0.25 fps; short taps fall
  // between engine frames. The game debounces key repeats, so a 2.5s
  // hold cannot double-fire a toggle.
  for (let attempt = 0; attempt < 4; attempt++) {
    await heldKey(page, key, 2500);
    const s = await waitState(page, pred, timeoutMs, label, true);
    if (pred(s)) return s;
  }
  return await state(page);
}
async function clickExpect(page, x, y, pred, timeoutMs, label) {
  for (let attempt = 0; attempt < 3; attempt++) {
    await guiClick(page, x, y);
    const s = await waitState(page, pred, timeoutMs, label, true);
    if (pred(s)) return s;
  }
  return await state(page);
}
// Turn the bot off, but ONLY if it is actually on: pressing A with
// auto already 0 toggles it ON. The sweep turns the bot off before
// navigating and back on once the level has started, because with the
// bot on the level is won inside the tile clickExpect poll and the
// play-screen sample is missed.
async function ensureBotOff(page) {
  const cur = await state(page);
  if (cur.auto === '0') return cur;
  return await tapKeyExpect(page, 'a', (x) => x.auto === '0', 30000, 'autoplay off', true);
}
function levelXY(n) {
  const col = (n - 1) % 4, row = Math.floor((n - 1) / 4);
  return [218 + col * 240, 460 - row * 150];
}
// Get back to the title screen from win / lose / play / levels.
async function backToTitle(page) {
  let s = await state(page);
  for (let i = 0; i < 4 && s.screen !== 'title'; i++) {
    if (s.screen === 'win') {
      // LEVELS button is at GUI y 30, except on level 12 (no NEXT
      // LEVEL button: REPLAY 200, LEVELS 115).
      const ly = parseInt(s.level || '0') >= 12 ? 115 : 30;
      s = await clickExpect(page, 568, ly, (x) => x.screen === 'levels', 15000, 'win -> levels');
      if (s.screen === 'levels') {
        s = await clickExpect(page, 568, 70, (x) => x.screen === 'title', 15000, 'levels -> title');
      }
    } else if (s.screen === 'lose') {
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
    if (e.message.includes('browsingTopics')) return;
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
    if (host !== 'localhost' && host !== '127.0.0.1') return;
    errors.push('REQFAIL: ' + u.slice(0, 160) + ' ' + (r.failure() || {}).errorText);
  });

  await page.goto(url, { waitUntil: 'load', timeout: 180000 });
  await sleep(2000);
  await page.evaluate(() => {
    if (location.protocol !== 'file:') return;
    const w = document.getElementById('running-from-file-warning');
    if (w) w.style.display = 'none';
    EngineLoader.load('canvas', 'RumorRail');
  });
  await sleep(9000); // wasm engine boot
  let s = await waitState(page, (x) => x.screen === 'title', 30000, 'title state', true);
  if (s.screen !== 'title') {
    log('SWEEP ABORT: title never loaded: ' + JSON.stringify(s));
    await browser.close();
    process.exit(2);
  }
  // U unlocks all levels (QA aid on the title screen). Predicate is
  // the unlocked count itself: screen==title does not capture the
  // effect, so a missed press would never retry.
  s = await tapKeyExpect(page, 'u', (x) => parseInt(x.unlocked || '0') === 12, 30000, 'U unlock', true);
  for (let n = 1; n <= 12; n++) {
    const t0 = Date.now();
    s = await ensureBotOff(page);
    s = await state(page);
    if (s.screen !== 'title') {
      s = await backToTitle(page);
    }
    await guiClick(page, 400, 95); // LEVELS
    s = await waitState(page, (x) => x.screen === 'levels', 15000, 'levels screen opens');
    const xy = levelXY(n);
    s = await clickExpect(page, xy[0], xy[1],
      (x) => x.screen === 'play' && parseInt(x.level || '0') === n,
      20000, 'level ' + n + ' starts');
    if (s.screen !== 'play' || parseInt(s.level || '0') !== n) {
      // One retry from the levels screen.
      s = await state(page);
      if (s.screen === 'levels') {
        s = await clickExpect(page, xy[0], xy[1],
          (x) => x.screen === 'play' && parseInt(x.level || '0') === n,
          20000, 'level ' + n + ' starts retry');
      }
    }
    if (s.screen !== 'play' || parseInt(s.level || '0') !== n) {
      results.push({ level: n, ok: false, detail: 'level did not start: ' + JSON.stringify(s) });
      log('FAIL L' + n + ' did not start: ' + JSON.stringify(s));
      s = await backToTitle(page);
      continue;
    }
    // Level confirmed started (bot off, real time): bot on now, and
    // the fast-forward plays it out.
    s = await tapKeyExpect(page, 'a', (x) => x.auto === '1', 30000, 'bot on L' + n, true);
    s = await waitState(page, (x) => x.screen === 'win' || x.screen === 'lose',
      900000, 'autoplay finishes level ' + n, true);
    const secs = Math.round((Date.now() - t0) / 1000);
    const ok = s.screen === 'win';
    results.push({ level: n, ok, screen: s.screen, score: s.score,
      bonus: s.bonus, rival: s.rival, worn: s.worn,
      missionok: s.missionok, stars: s.stars, seconds: secs });
    log((ok ? 'WIN ' : 'LOSE') + ' L' + n + ' score=' + s.score +
      ' bonus=' + s.bonus + ' rival=' + s.rival + ' worn=' + s.worn +
      ' missionok=' + s.missionok + ' stars=' + s.stars +
      ' ' + secs + 's');
    if (ok) await shot(page, 'sweep-L' + n + '-win.png');
    s = await backToTitle(page);
    if (s.screen !== 'title') {
      log('WARN backToTitle failed after L' + n + ': ' + JSON.stringify(s));
    }
  }
  const wins = results.filter((r) => r.ok).length;
  log('\nSWEEP: ' + wins + '/12 levels won by autoplay');
  if (errors.length) log('page/console errors: ' + errors.slice(0, 5).join(' | '));
  fs.writeFileSync(path.join(OUT, 'sweep_results.json'), JSON.stringify(results, null, 2));
  await browser.close();
  process.exit(wins === 12 ? 0 : 1);
})().catch((e) => { console.error('SWEEP CRASH:', e); process.exit(2); });
