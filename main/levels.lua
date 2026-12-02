-- Rumor Rail: level definitions for a dress-up game in a rainy
-- Moroccan market. You are a tailor at your stall; across the lane,
-- a rival tailor copies your work. Clients arrive wanting a look.
-- The market rumor tells you the look, but the rumor ROTS while you
-- wait: every rot_interval seconds one still-fresh clue flips to a
-- wrong color and gains a rain stain. The true look never changes.
-- The rival's copy meter rises steadily; at 100 the rival finishes
-- the copy and steals the client.
--
-- 5 slots: hat, top, bottoms, shoes, bag. Each level shows 3
-- garments per slot: exactly one matches the true color AND style,
-- one is color-right / style-wrong, one is color-wrong / style-right.
-- Garments are deterministic per level (seeded LCG), so every replay
-- and every sweep run sees the same rail.
local M = {}

M.SLOTS = { "hat", "top", "bottoms", "shoes", "bag" }
M.SLOT_LABELS = { "HAT", "TOP", "BOTTOMS", "SHOES", "BAG" }

M.COLORS = { "red", "blue", "yellow", "green", "orange", "purple" }
M.COLOR_RGB = {
  red    = { 235, 64, 56 },
  blue   = { 60, 120, 235 },
  yellow = { 255, 204, 51 },
  green  = { 64, 191, 89 },
  orange = { 245, 140, 40 },
  purple = { 150, 90, 210 },
}

M.STYLES = { "warm", "cool", "fancy", "plain", "bright", "sturdy" }

M.LEVEL_NAMES = {
  "Spice Lane", "Copper Row", "Weaver's Corner",
  "Dye Alley", "Lantern Row", "Carpet Court",
  "Brass Bazaar", "Rainy Souk", "Tailor's Row",
  "Fig Market", "Old Medina", "Grand Bazaar",
}

-- Missions rotate: beat a score target, deliver before any clue
-- rots, win without asking again.
M.MISSIONS = {
  { type = "score", target = 400, text = "Score 400 or more" },
  { type = "fresh", target = 0, text = "Deliver before any clue rots" },
  { type = "noask", target = 0, text = "Win without asking again" },
  { type = "score", target = 450, text = "Score 450 or more" },
  { type = "fresh", target = 0, text = "Deliver before any clue rots" },
  { type = "noask", target = 0, text = "Win without asking again" },
  { type = "score", target = 480, text = "Score 480 or more" },
  { type = "fresh", target = 0, text = "Deliver before any clue rots" },
  { type = "noask", target = 0, text = "Win without asking again" },
  { type = "score", target = 500, text = "Score 500 or more" },
  { type = "fresh", target = 0, text = "Deliver before any clue rots" },
  { type = "noask", target = 0, text = "Win without asking again" },
}

-- Win threshold ramps 300 (L1) to 430 (L12). Max score is 600
-- (500 for a perfect outfit + up to 100 speed bonus). Thresholds
-- sit below the autoplay bot's ~590-600 with a wide margin, so a
-- careful player who trusts the rumor always wins, while a player
-- who follows rotted clues or dawdles can still lose.
M.THRESHOLDS = {}
for n = 1, 12 do
  M.THRESHOLDS[n] = 300 + math.floor((n - 1) * 130 / 11 + 0.5)
end

-- Star thresholds by score. Set from the autoplay sweep scores at
-- roughly 55% / 75% / 92% of the bot score for each level (see
-- verify/sweep_results.json). Placeholder values here are replaced
-- after the first sweep run.
M.STARS = {}
for n = 1, 12 do M.STARS[n] = { 330, 450, 552 } end
-- Calibrated after sweep (bot scores ~590-600 on every level):
-- 1/2/3 stars at ~55/75/92% of the bot score per level.

-- Per-level ramp: rot interval (s), rival copy rate (/s), asks.
M.RAMP = {}
for n = 1, 12 do
  M.RAMP[n] = {
    rot = 8 - (n - 1) * (4 / 11),
    rival = 1.1 + (n - 1) * 0.1,
    asks = n <= 6 and 2 or 1,
  }
end

-- Deterministic per-level build, seeded by level number (local LCG,
-- not math.random, so the rail is identical on every device/run).
local function build_level(n)
  local seed = (n * 2654435761) % 4294967296
  local function rnd()
    seed = (seed * 1664525 + 1013904223) % 4294967296
    return seed / 4294967296
  end
  local r = M.RAMP[n]
  local true_look = {}
  local options = {}
  for si, slot in ipairs(M.SLOTS) do
    local color = M.COLORS[1 + math.floor(rnd() * #M.COLORS)]
    local style = M.STYLES[1 + math.floor(rnd() * #M.STYLES)]
    true_look[si] = { slot = slot, color = color, style = style }
    -- Decoy A: color right, style wrong. Decoy B: color wrong,
    -- style right. Both guaranteed distinct from the true match.
    local wrong_style = M.STYLES[1 + math.floor(rnd() * #M.STYLES)]
    while wrong_style == style do
      wrong_style = M.STYLES[1 + math.floor(rnd() * #M.STYLES)]
    end
    local wrong_color = M.COLORS[1 + math.floor(rnd() * #M.COLORS)]
    while wrong_color == color do
      wrong_color = M.COLORS[1 + math.floor(rnd() * #M.COLORS)]
    end
    local opts = {
      { slot = slot, color = color, style = style, true_match = true },
      { slot = slot, color = color, style = wrong_style },
      { slot = slot, color = wrong_color, style = style },
    }
    -- Fisher-Yates shuffle with the same seeded stream.
    for i = 3, 2, -1 do
      local j = 1 + math.floor(rnd() * i)
      opts[i], opts[j] = opts[j], opts[i]
    end
    options[si] = opts
  end
  return {
    number = n,
    name = M.LEVEL_NAMES[n],
    rot_interval = r.rot,
    rival_rate = r.rival,
    asks = r.asks,
    threshold = M.THRESHOLDS[n],
    true_look = true_look,
    options = options,
    mission = M.MISSIONS[n],
    stars = M.STARS[n],
  }
end

function M.level_def(n)
  return build_level(n)
end

M.LEVELS = {}
for i = 1, 12 do M.LEVELS[i] = M.level_def(i) end

-- Endless: clients keep coming. Wave k is harder: threshold rises
-- +10 per wave capped at 450, rot 5s, rival 1.6/s, 2 asks.
function M.endless_def(wave)
  local seed = ((100 + wave) * 2654435761) % 4294967296
  local function rnd()
    seed = (seed * 1664525 + 1013904223) % 4294967296
    return seed / 4294967296
  end
  local true_look = {}
  local options = {}
  for si, slot in ipairs(M.SLOTS) do
    local color = M.COLORS[1 + math.floor(rnd() * #M.COLORS)]
    local style = M.STYLES[1 + math.floor(rnd() * #M.STYLES)]
    true_look[si] = { slot = slot, color = color, style = style }
    local wrong_style = M.STYLES[1 + math.floor(rnd() * #M.STYLES)]
    while wrong_style == style do
      wrong_style = M.STYLES[1 + math.floor(rnd() * #M.STYLES)]
    end
    local wrong_color = M.COLORS[1 + math.floor(rnd() * #M.COLORS)]
    while wrong_color == color do
      wrong_color = M.COLORS[1 + math.floor(rnd() * #M.COLORS)]
    end
    local opts = {
      { slot = slot, color = color, style = style, true_match = true },
      { slot = slot, color = color, style = wrong_style },
      { slot = slot, color = wrong_color, style = style },
    }
    for i = 3, 2, -1 do
      local j = 1 + math.floor(rnd() * i)
      opts[i], opts[j] = opts[j], opts[i]
    end
    options[si] = opts
  end
  local mission = { type = "score", target = 350 + wave * 10,
    text = "Score " .. (350 + wave * 10) .. " or more" }
  if wave % 3 == 0 then
    mission = { type = "fresh", target = 0,
      text = "Deliver before any clue rots" }
  elseif wave % 3 == 2 then
    mission = { type = "noask", target = 0,
      text = "Win without asking again" }
  end
  return {
    number = wave,
    name = M.LEVEL_NAMES[((wave - 1) % #M.LEVEL_NAMES) + 1],
    rot_interval = 5,
    rival_rate = 1.6,
    asks = 2,
    threshold = math.min(450, 290 + wave * 10),
    true_look = true_look,
    options = options,
    mission = mission,
    stars = { 330, 450, 552 },
    endless = true,
  }
end

return M
