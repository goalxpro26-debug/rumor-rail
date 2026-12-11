# Rumor Rail — GamePix conversion notes

GamePix build: `dist/html5/Rumor Rail/` + upload pack
`dist/gpx-upload/` (zip 3,607,545 bytes, cover 1360x850, icon 256x256,
description/instructions/tags). GamePix SDK v3, manual lifecycle.
Rumor Rail has NO GameDistribution portal entry yet (game_id was
PLACEHOLDER; the GD pack in `dist/gd-upload/` is ready but unlisted),
so the GD lane for this game is just the local pack — untouched here.

## What the conversion changed (GamePix SDK v3, no native extension)

- `main/gpx.lua` + `tools/inject_gamepix.py`: copied verbatim from
  Pigeon Post (diff-verified identical). Pure-Lua bridge over `html5.run`
  (`pcall(require, "html5")`, so the game runs fully without the SDK).
  `loaded()` (once: `lifecycle.loading(100)` + `loaded()`, sets
  `window.__gpx_loaded_called=1`), `game_start()` (once, sets
  `window.__gpx_started=1`), `show_interstitial()` (fire-and-forget
  `GamePix.ads.interstitial()`), `happy_moment(kind)` /
  `sad_moment(kind)`, `poll_paused()` (true when `__gpx_paused` or
  `__gpx_hidden` is 1), `sdk_present()`. All calls guarded.
- `main/game.script`: GD listener block (`gd_ads.init` with the
  SDK_GAME_PAUSE / SDK_GAME_START callbacks) removed; NEW `update()`
  added (the game had none) polling `gpx.poll_paused()` once per
  frame and applying ad-pause transitions (mute + `ad_pause` /
  `ad_resume` GUI messages); `gpx.show_interstitial()` for the pre-roll
  on first Play tap and on Next Level / Next Client;
  `gpx.loaded()` in `show_title` (once-only guard inside);
  `gpx.game_start()` in `start_level`;
  `happy_moment("level_complete")` on `ui_level_won`;
  `sad_moment("game_over")` (endless) / `"level_failed"` (normal) on
  `ui_level_lost`. No message rename was needed: the GUI already
  handles `ad_pause` / `ad_resume`.
- `main/gd_ads.lua`: deleted (nothing references it after the
  game.script edit).
- `game.project`: `[library] include_dirs = gamedistribution` and
  `[gamedistribution] game_id = PLACEHOLDER` removed.
- `gamedistribution/` folder moved OUT of the project to sibling backup
  `~/workspace/defold/projects/rumor-rail-gd-extension/` (Defold
  discovers extensions by scanning for `ext.manifest`; removing the
  game.project lines alone does NOT stop bob from using it). The backup
  holds the extension contents at its top level (`api/`,
  `ext.manifest`, `include/`, `lib/`, `manifests/`, `src/`), matching
  the earlier conversions' layout. The folder is tracked in git, so
  history preserves it too.
- `tools/inject_gamepix.py`: post-processes the built `index.html` —
  inserts `window.GamePixConfig = { lifecycle: 'manual' }` + the SDK
  script (`https://integration.gamepix.com/sdk/v3/gamepix.sdk.js`) +
  glue JS as the first scripts in `<head>`; glue registers
  pause/resume handlers setting `window.__gpx_paused`, tracks
  visibility in `window.__gpx_hidden`, calls `lifecycle.loading(0)`;
  adds `body{touch-action:none}`; verifies SDK present and NO
  GameDistribution residue; idempotent. Run after every rebuild.
- Ads: pre-roll interstitial on first Play tap, interstitial on
  Next Level / Next Client (level complete). Pause during ads is
  automatic (SDK calls our pause handler before the ad, resume after);
  the game also mutes audio while paused. No rewarded ads (no reward
  flow in the game).

## Audits: banner fix already in place, no missing-self calls

- The mission banner (2.5s timer) was ALREADY fixed before this
  conversion: the banner node is tracked as `self.banner_node` and
  deleted directly on timer expiry, paused or not (the old
  `clear_overlay` path was gated on not-paused, so a pre-roll ad in
  the first 2.5s would have left it covering the play area for the
  whole level — the same latent bug found in the first GamePix
  batch). The fix is in the original commits, before the GD pack
  was built, so the GD pack carries the fixed code too. Verify
  confirms it in the GamePix build: the pre-roll paused the game
  during the banner window (paused=1 in the level-1 state), and the
  later play shot shows NO banner.
- Colon-defined functions: NONE in the project (`grep 'function
  [A-Za-z_]*:' main/` empty) — all module calls are dot-style, so no
  missing-self call site of the Pigeon Post DELIVER kind exists.
  No conversion defects were found in the game code.

## Build (canonical, proven Nov 24, 2026)

From the project dir, with the egress truststore in JAVA_TOOL_OPTIONS:

```
export JAVA_TOOL_OPTIONS="-Djava.net.preferIPv4Stack=true -Djavax.net.ssl.trustStore=$HOME/workspace/tools/egress-truststore.jks -Djavax.net.ssl.trustStorePassword=changeit"
export _JAVA_OPTIONS="-Djava.io.tmpdir=$HOME/workspace/tmp-bob"
~/workspace/defold/run-bob.sh --platform wasm-web --variant release --archive --bundle-output dist/html5 resolve build bundle
python3 tools/inject_gamepix.py "dist/html5/Rumor Rail"
```

No `--build-server` needed (no native extensions in the GamePix build).
The `resolve build bundle` verbs are REQUIRED (without them bob exits 0
and writes no bundle). `build/`, `.internal/` and `dist/html5/` were
cleaned before this build (extension removed — bob's incremental build
reuses the cached GD template otherwise). Always confirm the bundle
timestamp before injecting.

## Verify — Chrome 157 LNA lesson (Nov 24, 2026)

Headless Chrome 157 blocks navigation to ANY loopback http origin with
`ERR_BLOCKED_BY_LOCAL_NETWORK_ACCESS_CHECKS`. The working route is
**file://**: serve nothing, load
`file:///.../dist/html5/Rumor Rail/index.html` directly. The Defold
template does NOT auto-boot from file://, so the harness calls
`EngineLoader.load("canvas", ...)` manually after load. The GamePix
SDK script loads fine from file:// (https CDN via the 3129
forwarding proxy — start `~/workspace/tools/egress-proxy-forward.py`
first) and localStorage works there, so the SDK checks still run for
real. Harness: `verify/verify_gpx.js` (adapted from the GD
`verify.js` plus the GamePix checks from Pigeon Post's harness),
with a full 12-level autoplay sweep in `verify/gpx/sweep_gpx.js`
(adapted from the GD `sweep_levels.js`). Harness lessons kept: 3s
held mouse clicks, 2.5s key holds (headless runs ~0.25-1 FPS; the
game debounces key repeats at 0.12s, so a long hold cannot
double-fire), state-driven waits (tapKeyExpect, up to 4 attempts,
never a blind second tap), observeAd after every interstitial tap
(the fake-ad overlay covers the canvas and steals DOM focus until
the ad ends). The WebGL policy file lives in
`verify/gpx/webgl-policy-all.txt` (copied from `verify/` — Chrome
rejects the flag when the file is missing).

Verify (Dec 11, 2026): **55/55 PASS** — all GamePix SDK checks pass (SDK loads, loaded()/gameStart() from Lua, pre-roll + level-complete + endless interstitials pause then resume with sawPause=true, no GD residue, no errors); gameplay: 5 clues populated, rival meter grows, wear/remove garment, wrong outfit DELIVER loses + TRY AGAIN, clue rots with stain, ASK AGAIN refreshes at rival +12, autoplay wins L1 (566, 3 stars, mission complete), NEXT LEVEL to L2, save persisted in-session (unlocked=2 after L1 win), steal path at rival 100, endless wave 1 won + NEXT CLIENT wave 2, pause/resume + mute in endless, endless ends after 3 failed clients, L5/L12 spot-checks won, level select, mute on title. See verify/gpx/results.json. Run 1 was killed externally (SIGTERM) after 19/19 passes including the pre-roll observe; run 2 completed clean — environmental, not a game defect.

Sweep (Dec 11, 2026): **12/12 levels won by autoplay, all 3 stars, all missions complete** — L1-L11 599, L12 598 (GD sweep: L1-L3 600, L4-L12 599; 1-2 point speed-bonus timing variance headless, not a defect). See verify/gpx/sweep_results.json.

## Assets (all from real GamePix-build gameplay, verify/gpx/)

- Cover 1360x850 (`dist/gpx-upload/cover_1360x850.jpg`, 150,949
  bytes) and icon 256x256 (`dist/gpx-upload/icon_256x256.jpg`,
  21,900 bytes), built with
  `~/workspace/defold/projects/tools/make_gpx_assets.py rumor-rail`
  (scoped run — the tool takes a project argument so one game's
  asset build never re-writes another game's loose files; the
  rumor-rail job was appended to the tool in this conversion). Crops
  mirror the shipped GD thumbnails; bold title matches the listing
  title.

## Listing (GamePix dashboard)

- Title: "Rumor Rail" (no colon; check the title is not taken globally
  on GamePix — "Tile Garden" was taken by another developer).
- Description: `dist/gpx-upload/description.txt` (353 chars, fits
  the 100-500 char field, no em-dashes) — reused verbatim from the GD
  listing copy. Instructions: `dist/gpx-upload/instructions.txt`
  (357 chars, fits the ≤500 char How to Play field) — also reused
  verbatim from GD. Tags: `dist/gpx-upload/tags.txt` — puzzle (main), dress-up, casual, arcade. All
  extras are from the verified GamePix tag vocabulary; GD tags that
  do not exist on GamePix (logic/thinking/relaxing/matching) were
  dropped.
- Orientation: Landscape (game is 1136x640). Engine: HTML5-JS. SDK
  integration: checked. Desktop + Mobile friendly: both checked.
- "Allow Distribution": ON (owner maximises distribution; non-exclusive).
- REVIEW LOCK: once submitted for review the build is LOCKED (no
  withdraw/cancel; Build tab hides Browse) — the Review tab DOES have a
  "Cancel review" button, so it is not literally irreversible, but
  submit only the verified final build.
- Owed preview tests: the dashboard preview still gets its normal
  play-test (title loads, L1 plays, SDK log clean). Cross-reload save persistence is now proven headless (save-fix pass below).

## Re-enable GameDistribution (GD lane, do NOT do this for GamePix)

1. Copy the contents of
   `~/workspace/defold/projects/rumor-rail-gd-extension/` back into
   the project as `gamedistribution/` (api/, ext.manifest, include/,
   lib/, manifests/, src/).
2. Restore `game.project` from git: `[library] include_dirs =
   gamedistribution` + `[gamedistribution] game_id = PLACEHOLDER`
   (no GD portal entry exists yet — get the real HEX ID from the
   portal Upload tab when one is created).
3. Restore `main/gd_ads.lua` and the GD listener block in
   `main/game.script` from git (the GamePix edit replaced the
   `gd_ads.init` block with the `update()` poll and deleted gd_ads.lua).
4. Rebuild with the extender reverse proxy + `--build-server
   http://127.0.0.1:8080` (GD extension needs the extender), verbs
   `resolve build bundle`, then re-zip into `dist/gd-upload/`.
5. The GamePix files (`main/gpx.lua`, injector, verify_gpx.js) stay in
   the repo unused by the GD build.

## Save-fix pass (Dec 11, 2026)

Factory HTML5 save defect: `SAVE_FILE` was the bare filename
`"rumor_rail"`, which writes outside the persistent mount and loses
progress/mute on reload. Fixed to
`sys.get_save_file("rumor_rail", "rumor_rail.save")` in
`main/game.script` (only code change). Rebuilt wasm-web, re-injected
GamePix SDK, re-packed `dist/gpx-upload/Rumor Rail-gpx-upload.zip`
(3,607,545 bytes, index.html at root, testzip clean). Cover/icon/
description/instructions/tags unchanged.

Re-verify: probe_save.js PASS - forced muted=1, IndexedDB `/data`
FILE_DATA keys held `/data/.rumor_rail/rumor_rail.save`, reload
muted=1 (verify/gpx/probe-save.log). Full verify battery 55/55
(first run 54/55, ASK AGAIN timing flake under headless load; clean
rerun 55/55). Sweep 12/12 won, all 599, 3 stars, missions complete.

GD pack note: the GD pack in `dist/gd-upload/` still carries the old
bare-filename save code. It needs the same save fix (rebuild from the
fixed source via the re-enable steps above) before any GD upload.
