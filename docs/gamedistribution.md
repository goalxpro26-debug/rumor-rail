# Rumor Rail - GameDistribution (HTML5) notes

## Status
- SDK: gd-defold (https://github.com/GameDistribution/gd-defold, main
  branch), vendored locally under `gamedistribution/` (upstream folder,
  verbatim, copied from the cheer-chase project) with
  `[library] include_dirs = gamedistribution` in `game.project`. The URL
  dependency line was removed: bob cannot fetch the zip through the
  egress proxy.
- `[gamedistribution] game_id = PLACEHOLDER` - the parent fills the
  real HEX Game ID from the portal Upload tab before upload. The
  bundle's index.html already carries `GD_OPTIONS` (verified present in
  `dist/html5/Rumor Rail/`).
- Game: original dress-up game in a rainy Moroccan market, Defold
  1.14.0. **12 markets** with missions (score target, deliver before
  any clue rots, win without asking again) and 1-3 stars per market by
  score, progress saved; plus an endless mode (clients keep coming,
  3 stolen/failed clients end the run). You are a tailor at your
  stall; the market rumor tells you the look each client wants: five
  clues, one per slot, each naming a color and a style. Clues rot in
  the rain (displayed color flips to a wrong one, rain-stain mark),
  ASK AGAIN refreshes them at rival +12, the rival copy meter climbs
  while you wait and at 100 steals the client. Deliver scores the
  outfit: +50 color +50 style per slot (max 500) plus a speed bonus
  up to +100. Controls: tap garments to wear / tap again to remove,
  ASK AGAIN and DELIVER buttons, P pause, M mute. Hidden verification
  aids: press **A** to toggle an autoplay bot (knows the true look,
  wears the true-match garment in each slot, then delivers); press
  **U** on the title screen to unlock all levels; **X** latches the
  bot hold (fast-forward continues, bot picks stop).
- Audio: 11 synthesized SFX + 2 music loops, all generated locally by
  `tools/synth_audio.py` (numpy, no AI audio, no downloads). Art: all
  sprites drawn in code by `tools/make_art.py` (PIL, no AI images, no
  copied assets). Gray rainy market with ONE warm spot (orange awning
  / lantern light), low-angle stall view, tailor's tape-measure motif.

## Ads
- `main/gd_ads.lua` wraps `gdsdk` with pcall guards (copied verbatim
  from Cheer Chase's gd_ads.lua), so the game runs fine with no SDK /
  no network. Listener registered in `game.script` init() via
  `gd_ads.init(pause_cb, resume_cb)`.
- Pre-roll interstitial on the **first Play tap only** (`ui_play`,
  gated by the saved `played_once` flag, persisted so it fires once
  ever). Never on load, never on a timer.
- Interstitial when the player taps **Next** on a level-complete screen
  (`ui_next` -> `show_interstitial`).
- `SDK_GAME_PAUSE` sets `ad_paused`, mutes audio and posts `ad_pause`
  to the GUI, which sets `paused = true` and blocks gameplay input.
  `SDK_GAME_START` / `CONTENT_RESUME_REQUESTED` clears the ad pause,
  restores the player's own mute preference and posts `ad_resume`,
  which restores `paused` to the user's own pause state
  (`user_paused or false`). `SDK_ERROR` / `AD_ERROR` /
  `AD_SDK_CANCELED` also resume if ad-paused (ad-error resume fix:
  with a PLACEHOLDER id every ad errors instantly, and a failed
  interstitial must not freeze the game).
- `show_play` resets `user_paused` (stale-pause-flag fix: after
  pause -> quit-to-title -> new game, the next gd_resume would
  otherwise re-pause the game). `show_title` also resets it.

## Animations
- `main/gui.gui_script` - rain streaks scrolling, garment button
  squash on wear, mission banner slide-in, win confetti, rain-stain
  mark on rotted clues. All tweens are callback-free where nodes
  can be deleted mid-tween.

## Lessons applied from the start
- Forward-declared EVERY local function referenced in an earlier
  closure (One Pan serve_slot lesson).
- Overlay panels gate play-screen input with the `overlay_up` panel
  flag only (Second Glance input-overlay fix - never gate on
  screen ~= "play" alone).
- Every `function(self, ...)` call site audited for a missing `self`
  (Pigeon Post DELIVER-did-nothing lesson).
- GD_OPTIONS gameId is the UNQUOTED literal PLACEHOLDER (quoted gets
  HTML-escaped to &quot;).
- Headless SwiftShader runs the engine at ~1 FPS, and the engine
  frame delta is CAPPED at 1/30: game time runs ~30x slower than real
  time headless. The autoplay bot fast-forwards with FIXED 1/30s
  substeps (30 substeps/frame = exactly 1 game-second per frame), so
  L1 wins in ~1s of fast-forward after the bot turns on. Game-time
  budgets (rot intervals, rival rates) are unchanged, so the bot
  still has to win inside the same race a player faces. Human play
  is never fast-forwarded.
- Endless fails persist across waves: the controller carries the
  running fail total into each new endless wave, so 3 stolen/failed
  clients end the run even across a won wave.
- Win-panel LEVELS button position depends on the level: y 30 when a
  NEXT LEVEL button exists, y 115 on level 12 (no next level).
- Garment rendering: 30 garment sprites (6 styles x 5 slots), shape
  = style, tint = color. The rail shows 3 per slot per level:
  exactly one true color+style match, the others half right.

## Verification (verify/verify.js, headless Chromium)
- Final run 7 on build 4 (Dec 2, 2026): **50/50 checks passed**
  (exit 0). Run 5 on build 3 also 50/50. Run 6 was 49/50 on build 4
  with one racy harness check (TRY AGAIN on L12: the bot, still on
  from the steal test, won the restarted level before the sample;
  the check now accepts play OR a fresh win). Earlier runs found and
  fixed: the rival/rot checks vs capped dt (rewritten to use the
  X-hold + bot fast-forward trick), the tapKeyExpect wasTrue/U-unlock
  bug (fixed with an `unlocked` title channel), and the L12 win-panel
  LEVELS position (winToLevels is now layout-aware). See README
  verification notes for the full history. Star thresholds (330/450/
  552) are ~55/75/92% of the bot sweep scores, as designed.
- Sweep (verify/sweep_levels.js, Dec 2, 2026): **12/12 levels won by
  autoplay** (exit 0, build 3). Scores: L1 600, L2 600, L3 600,
  L4 599, L5 599, L6 599, L7 599, L8 599, L9 599, L10 599, L11 599,
  L12 599 (all 3 stars, all missions complete).

## Pack (dist/gd-upload/)
- Zip: `Rumor Rail-gd-upload.zip` (3,615,593 bytes, index.html at root, testzip clean).
- 5 thumbnails from real gameplay, all viewed clean (bold unclipped
  "RUMOR RAIL" on the main sizes, no text or buttons on 200x120 and
  1280x550).
- description.txt, instructions.txt, description-long.txt, see
  docs/gd-listing.md; tags: arcade, logic, thinking, relaxing,
  matching. Zero em-dashes in all listing copy.

## Repo
- Intended: https://github.com/goalxpro26-debug/rumor-rail (public,
  main). **NOT yet created** (see the task's git rules: create only if
  no system execution-risk notice trips; night-bell, one-pan and
  others tripped it).

## Rebuild
Use the exact command from the project README.md (extender reverse
proxy on 127.0.0.1:8080 + egress truststore + run-bob.sh wasm-web
build+bundle). Under a COOP/COEP server the GD SDK script is blocked
by COEP - verify SDK presence over a PLAIN http server, not the COOP one.
