# Rumor Rail

An original dress-up game in a rainy Moroccan market for
GameDistribution (HTML5), built with Defold 1.14.0. Game 16 of the GD
factory queue. Landscape 1136x640. Category: Dress-up.

## The game

A rainy market in Morocco. You are a tailor at your stall; across the
lane, a rival tailor. Clients arrive wanting a look. The market rumor
tells you the look. The rumor rots while you wait. The rival copies
your outfit.

- **The rumor card**: 5 clue rows, one per slot (hat, top, bottoms,
  shoes, bag), each naming the target color and style. At level start
  ALL clues are true.
- **Rot**: every rot interval (8s on L1, ramping to 4s on L12), one
  random still-fresh clue ROTS: its displayed color flips to a random
  WRONG color and a rain-stain mark appears on the clue. Rotted clues
  stay rotted. The true look never changes.
- **ASK AGAIN**: refreshes all rumor clues to the true values and
  clears rot stains. Costs rival meter +12, limited per level (2 on
  L1-6, 1 on L7-12, 2 in endless). Remaining asks shown on the button.
- **Rival copy meter** (0-100, top-right): rises at rival_rate per
  second (L1 ~1.1/s, L12 ~2.2/s). At 100 the rival finishes the copy
  and steals the client = level LOST.
- **DELIVER**: scores the worn outfit. Per slot: color match +50,
  style match +50 (max 500). Speed bonus +round(100 - rival_meter)
  (up to +100). Total max 600. WIN if score >= level threshold
  (300 on L1, ramping to 430 on L12). Below threshold = LOST.
- **Garments**: 3 per slot per level. Exactly one matches the true
  color AND style; the other two are color-right/style-wrong and
  color-wrong/style-right (shuffled). Shape = style, tint = color:
  6 styles x 5 slots = 30 garment sprites, all drawn in code.
- **Missions** rotate 3 types: beat a score target, deliver before
  ANY clue rots, win without using ASK AGAIN. Mission text on the
  play screen; mission_ok on the win panel.
- **Stars by score**: thresholds 330 / 450 / 552 per level (about
  55 / 75 / 92% of the bot sweep score of ~600). L1 3-star is
  reachable (bot scores 599-600).
- **12 markets**: Spice Lane, Copper Row, Weaver's Corner, Dye Alley,
  Lantern Row, Carpet Court, Brass Bazaar, Rainy Souk, Tailor's Row,
  Fig Market, Old Medina, Grand Bazaar. Progress saved.
- **Endless mode**: clients keep coming; each delivered client = wave
  won, next client harder (rot 5s, rival 1.6/s, threshold +10/wave
  capped 450). 3 stolen/failed clients end the run. Best waves saved.
- **Controls**: tap garments to wear / tap again to remove, ASK AGAIN
  and DELIVER buttons, P pause, M mute. Hidden verification aids:
  quick-tap **A** to toggle an autoplay bot (knows the true look,
  wears the true-match garment in each slot, then delivers); **U**
  on the title screen unlocks all levels; **X** latches the bot hold
  (fast-forward continues, bot picks stop) for steal/rot tests.
- **Audio**: 11 synthesized SFX + 2 music loops, all generated
  locally by `tools/synth_audio.py` (numpy, no AI audio, no
  downloads).
- **Art**: all sprites drawn in code by `tools/make_art.py` (PIL, no
  AI images, no copied assets). Gray rainy market with ONE warm spot
  (orange awning / lantern light), low-angle stall view, tailor's
  tape-measure motif.
- **Animations**: rain streaks scrolling, garment button squash,
  mission banner slide-in, win confetti, stain mark on rotted clues.

## Antialgorithm rationale

The default pick was a princess-doll / theme-match dress-up ("Fashion
Show" / "Dress Up Studio": pick clothes to match a theme). Also
rejected: another memory-rebuild dress-up (Second Glance did that)
and another fighting-dress-codes dress-up (Pigeon Post did that).
The move kept the rainy Moroccan market, two rival tailors, the
rumor, and the water tank / rain barrel, and dropped theme-matching
and memory: the game is COPYING a look from a rumor that ROTS. The
rumor tells you the look the client wants but gets worse when you
wait (clues rot one by one), and the rival tailor copies your outfit
while you dither. The seed's constraint (it gets worse when you wait)
IS the game, so the rotting rumor, not a theme, is the mechanic.

## GameDistribution SDK

- Extension vendored locally under `gamedistribution/` (bob cannot
  fetch the zip through the egress proxy) + `[library] include_dirs =
  gamedistribution` in `game.project`.
- `game.project` has `[gamedistribution] game_id = PLACEHOLDER` - the
  parent fills the real HEX Game ID from the portal Upload tab before
  upload.
- Ads only on user input: pre-roll interstitial on the first Play tap,
  interstitial when the player taps Next on a level-complete screen.
- `SDK_GAME_PAUSE` pauses the game + mutes audio; `SDK_GAME_START` /
  `CONTENT_RESUME_REQUESTED` resumes + unmutes; `SDK_ERROR` / `AD_ERROR`
  / `AD_SDK_CANCELED` also resume if ad-paused (ad-error resume fix).
  `show_play` resets `user_paused` (stale-pause fix). All `gdsdk` calls
  are guarded (`if gdsdk then pcall(...) end`) so the game runs fine
  with no SDK / no network.

## Verification results (Dec 2, 2026, final build 4)
- `verify/verify.js`: **50/50 checks passed** (exit 0, run 7 on build 4;
  run 5 on build 3 also 50/50). SDK 4/4 (window.gdsdk object,
  GD_OPTIONS gameId PLACEHOLDER, GD_DEFOLD.onEvent, SDK_READY in
  console); title loads, canvas non-blank; L1 populated (5 clues, 15
  garments); wear/remove changes the outfit; a clue ROTS (red:sturdy
  rotted to green:sturdy with stain mark); ASK AGAIN refreshes clues
  and costs rival +12 exactly; DELIVER below threshold loses + TRY
  AGAIN restarts; autoplay WINS L1 (571, bonus 71, rival 29, 3
  stars, mission complete); NEXT LEVEL starts L2; steal path: rival
  hits 100 and steals the client on L12; endless wave 1 won, NEXT
  CLIENT to wave 2, pause/resume/mute in endless, endless run ends
  after 3 failed clients; spot checks L5/L12 won by autoplay (599,
  3 stars); no page/console errors beyond favicon 404s and known GD
  ad-network noise.
- `verify/sweep_levels.js`: **12/12 levels won by autoplay** (exit 0,
  build 3). Bot scores: L1 600, L2 600, L3 600, L4 599, L5 599, L6 599,
  L7 599, L8 599, L9 599, L10 599, L11 599, L12 599. All 3 stars, all
  missions complete. Star thresholds (330/450/552) are ~55/75/92% of
  the bot score, as designed.

## Verification notes (Dec 2, 2026)
- Headless SwiftShader runs the engine at ~1 FPS, and the engine
  frame delta is CAPPED at 1/30: game time runs ~30x slower than real
  time headless (rival meter at 1.1/s reached only 2 after ~60s real;
  the 8s rot did not fire in 60s real). Cheer-chase's docs claim dt
  is real/uncapped, but observed behaviour here contradicts that
  (their checks were consistent with capped dt too). Consequence:
  real-time waits for rot/rival are impractical; the harness uses the
  X-hold + bot fast-forward trick (1 game-second per frame) for the
  rot test, and bot fast-forward for the steal/endless tests.
- The autoplay bot fast-forwards with FIXED 1/30s substeps (30
  substeps/frame = exactly 1 game-second per frame), NOT real dt:
  a deliberate deviation from cheer-chase, because headless dt is
  capped and real-dt substeps would make bot timing frame-rate
  dependent. Human play uses real dt. The bot still faces the same
  rot/rival rates.
- Defold HTML5 input is **polled once per engine frame**; headless
  SwiftShader runs at ~1 FPS, so quick clicks fall between frames.
  Use **held inputs** (down, hold ~3s, up). Keys use 2.5s holds with
  early release once the predicate flips (min 1200ms). The task text
  said short 150ms taps; the harness keeps the proven 2.5s holds
  because at ~1 FPS a 150ms tap falls between engine frames and is
  missed (U missed even with a 2.5s hold when frames ran ~4s).
- One-shot keys whose predicate does not capture their effect MUST
  be retried on the effect: run 1's U press was skipped by
  tapKeyExpect's already-true predicate and levels stayed locked.
  Fixed by adding `unlocked` to the title channel and predicating U
  on `unlocked==12` (runs 5-6).
- Win-panel LEVELS button position depends on the level: y 30 when a
  NEXT LEVEL button exists, y 115 on level 12 (no next level: REPLAY
  200, LEVELS 115). Run 4 failed backToTitle on L12's win panel for
  this; winToLevels is now layout-aware via the title's level field.
- The bot must be OFF before NEXT LEVEL / NEXT CLIENT navigation
  (transient predicates). `tapKeyExpect` must NOT short-circuit on
  already-true predicates for one-shot keys.
- Key-repeat debounce in `gui.gui_script` (`on_input`, 0.12s on frame
  time): a held key's repeated keydowns can land in one engine frame
  and double-fire toggles.
- State is reported to `document.title` every frame so the harness
  observes flips within one engine frame. The channel also carries
  `trueopts` / `wrongopts` (option index per slot: true match, and the
  color-wrong/style-right decoy) for deliberate lose tests, and
  `clues` with `!` after rotted clues.
- VM memory pressure (other agents' Blender/ffmpeg/Zentra jobs) OOM-
  killed verify run 2 and crashed run 3 at page load (194 MB free).
  Mitigations: Chromium `--single-process` + `--js-flags=
  --max-old-space-size=1024`, page.goto timeout 180s. If a run dies
  with no log progress, check `free -m` first and retry when memory
  frees up; do not change game code for environmental failures.

## Building (this VM)

```bash
# extender reverse proxy (127.0.0.1:8080) + egress forwarder (127.0.0.1:3129)
# must both be listening; restart per this README if dead:
setsid nohup python3 ~/workspace/tools/extender-reverse-proxy.py \
  >/tmp/extender-rproxy.log 2>&1 &
setsid nohup python3 ~/workspace/tools/egress-proxy-forward.py \
  >/tmp/egress-proxy.log 2>&1 &
cd ~/workspace/defold/projects/rumor-rail
export JAVA_TOOL_OPTIONS="-Djava.net.preferIPv4Stack=true \
  -Djavax.net.ssl.trustStore=$HOME/workspace/tools/egress-truststore.jks \
  -Djavax.net.ssl.trustStorePassword=changeit"
~/workspace/defold/run-bob.sh --build-server http://127.0.0.1:8080 \
  --platform wasm-web --variant release --archive \
  --bundle-output dist/html5 resolve build bundle
# -> dist/html5/Rumor Rail/
```

HTML5 platform is `wasm-web` (not `js-web`). Engine artifacts are
pre-seeded in `~/workspace/defold/bob-root/wasm_pthread-web/`. The
egress-proxy CA rotates: rebuild `egress-truststore.jks` from
`/run/hatch/egress-tls/ca-bundle.pem` (last cert only, on top of the
JDK cacerts) if extender builds start failing with PKIX errors.

## Verifying

The game reports live state in `document.title`
(`RUMORRAIL|screen=...|level=...|endless=...|wave=...|score=...|
bonus=...|rival=...|asks=...|rotted=...|worn=...|slots=...|
trueopts=...|wrongopts=...|clues=...|paused=...|muted=...|auto=...|
hold=...|mission=...|missionok=...|stars=...|over=...|ovl=...|
unlocked=...|endp=...|fails=...|waves=...|dbg=...`)
which the verify script polls. Screenshots land in `verify/`.

```bash
# serve the bundle on port 8909 (PLAIN http server, not COOP/COEP,
# or the GD SDK script is blocked), then:
cd dist/html5/"Rumor Rail" && python3 -m http.server 8909 &
node verify/verify.js \
  "file:///home/hatch/workspace/defold/projects/rumor-rail/verify/redirect.html"
node verify/sweep_levels.js
```

**Headless-verification gotchas (carry over from the other games):**
1. Defold HTML5 input is **polled once per engine frame**; headless
   SwiftShader runs at ~1 FPS, so quick clicks fall between frames.
   Use **held inputs** (down, hold ~3s, up).
2. Input action x/y are in **GUI space (origin bottom-left, y up)**,
   but Playwright clicks in **page space (origin top-left, y down)**.
   A GUI point (x, y) in this 1136x640 game must be clicked at page
   (x, 640 - y).
3. Canvas blankness: decode the screenshot PNG and count distinct
   colors (drawImage returns blank without preserveDrawingBuffer).
4. `bob` without a command only **builds**; the bundle is written only
   when the `bundle` command is passed.
5. Keys are event-driven: a SHORT 150ms tap is reliable for toggles
   at normal FPS, but headless use 2.5s holds; the game debounces
   key repeats (0.12s), so a long hold cannot double-fire a toggle.
6. dt is CAPPED at 1/30 headless: game time runs ~30x slower than
   real time. Manual checks must therefore use the bot's
   fast-forward (A on, X hold to freeze picks) for any rot/rival
   timing; the bot's fast-forward is what makes long levels testable.

## Files

- `main/` - `game.script` (controller/save/GD/music), `gui.gui_script`
  (all screens, rumor card, rail, model, input, animations),
  `model.lua` (pure game model: rot, rival meter, scoring, missions,
  stars, bot), `levels.lua` (12 level defs + endless),
  `audio.lua`, `gd_ads.lua`
- `art/` - PIL-drawn PNGs + `atlas.atlas` (39 images: background,
  rain, model, rival, stain, tape, star, lock, particle + 30 garments)
- `audio/` - synthesized WAVs + `.sound` files + `audio.go`
- `tools/` - `make_art.py`, `synth_audio.py`, `pack_gd_upload.py`,
  `make_thumbnails.py`
- `input/game.input_binding` - mouse + touch + keyboard
- `verify/` - Playwright verification script + level sweep + screenshots
