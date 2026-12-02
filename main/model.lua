-- Rumor Rail: pure game model. No GUI, no Defold APIs - the GUI
-- and the autoplay bot both drive through this module.
--
-- A dress-up game in a rainy Moroccan market. The rumor card shows
-- the true look (color + style per slot) at level start. Every
-- rot_interval seconds one still-fresh clue ROTS: its displayed
-- color flips to a random wrong color and it gains a rain stain.
-- The true look never changes. ASK AGAIN refreshes all clues to the
-- true values but costs rival meter +12 and is limited per level.
-- The rival's copy meter rises steadily; at 100 the rival finishes
-- the copy and steals the client. DELIVER scores the worn outfit:
-- per slot +50 color match, +50 style match (max 500), plus a speed
-- bonus round(100 - rival meter) (max 100). Win at the level
-- threshold. Missions rotate: score target, deliver before any clue
-- rots, win without asking again.
local levels = require("main.levels")

local M = {}

M.SLOTS = levels.SLOTS
M.COLORS = levels.COLORS
M.STYLES = levels.STYLES

function M.new(def)
  local s = {
    def = def,
    endless = def.endless or false,
    level = def.number or 1,
    rot_interval = def.rot_interval,
    rival_rate = def.rival_rate,
    threshold = def.threshold,
    asks_total = def.asks or 2,
    asks_left = def.asks or 2,
    asks_used = 0,
    rival = 0,
    time = 0,
    rot_timer = def.rot_interval,
    rotted_count = 0,
    rotted_ever = false,
    worn = { nil, nil, nil, nil, nil },
    worn_count = 0,
    score = 0,
    bonus = 0,
    over = false,
    won = false,
    reason = nil,
    mission_ok = false,
    stars = 0,
    events = {},
  }
  -- Clues start true: displayed color/style equal the true look.
  s.clues = {}
  for i = 1, 5 do
    local t = def.true_look[i]
    s.clues[i] = {
      slot = t.slot, color = t.color, style = t.style,
      disp_color = t.color, rotted = false,
    }
  end
  return s
end

-- Index (1..3) of the true-match garment in a slot's options.
function M.true_option(s, slot_i)
  for i, g in ipairs(s.def.options[slot_i]) do
    if g.true_match then return i end
  end
  return 1
end

-- Index of a garment that is wrong on BOTH color and style is never
-- offered; the color-wrong / style-right decoy is the lose-test pick.
function M.wrong_option(s, slot_i)
  local t = s.def.true_look[slot_i]
  for i, g in ipairs(s.def.options[slot_i]) do
    if g.color ~= t.color and g.style == t.style then return i end
  end
  return 2
end

function M.wear(s, slot_i, opt_i)
  if s.over then return end
  local opts = s.def.options[slot_i]
  local g = opts and opts[opt_i]
  if not g then return end
  local cur = s.worn[slot_i]
  if cur and cur.color == g.color and cur.style == g.style then
    -- Tapping the worn garment takes it off again.
    s.worn[slot_i] = nil
    s.worn_count = s.worn_count - 1
    s.events[#s.events + 1] = "remove"
    return
  end
  if not cur then s.worn_count = s.worn_count + 1 end
  s.worn[slot_i] = g
  s.events[#s.events + 1] = "pick"
end

function M.ask_again(s)
  if s.over then return false end
  if s.asks_left <= 0 then
    s.events[#s.events + 1] = "noask"
    return false
  end
  s.asks_left = s.asks_left - 1
  s.asks_used = s.asks_used + 1
  for i = 1, 5 do
    local t = s.def.true_look[i]
    s.clues[i].disp_color = t.color
    s.clues[i].rotted = false
  end
  s.rotted_count = 0
  s.rival = math.min(100, s.rival + 12)
  s.events[#s.events + 1] = "ask"
  if s.rival >= 100 then
    M.finish(s, false, "The rival copied your look and stole the client!")
  end
  return true
end

local function mission_met(s)
  local m = s.def.mission
  if not m then return true end
  if m.type == "score" then return s.score >= (m.target or 0) end
  if m.type == "fresh" then return not s.rotted_ever end
  if m.type == "noask" then return s.asks_used == 0 end
  return true
end

function M.stars_for(s)
  local th = s.def.stars or { 0, 0, 0 }
  if (th[3] or 0) > 0 and s.score >= th[3] then return 3 end
  if (th[2] or 0) > 0 and s.score >= th[2] then return 2 end
  return 1
end

function M.finish(s, won, reason)
  if s.over then return end
  s.over = true
  s.won = won
  s.reason = reason
  if won then
    s.mission_ok = mission_met(s)
    s.stars = M.stars_for(s)
  end
end

function M.deliver(s)
  if s.over then return end
  local pts = 0
  for i = 1, 5 do
    local g = s.worn[i]
    local t = s.def.true_look[i]
    if g then
      if g.color == t.color then pts = pts + 50 end
      if g.style == t.style then pts = pts + 50 end
    end
  end
  s.bonus = math.floor(100 - s.rival + 0.5)
  if s.bonus < 0 then s.bonus = 0 end
  s.score = pts + s.bonus
  s.events[#s.events + 1] = "deliver"
  if s.score >= s.threshold then
    M.finish(s, true, nil)
  else
    M.finish(s, false, "The client did not like the look.")
  end
end

-- Rot one random still-fresh clue: displayed color flips to a
-- random WRONG color, the clue gains a rain stain.
local function rot_one(s)
  local fresh = {}
  for i = 1, 5 do
    if not s.clues[i].rotted then fresh[#fresh + 1] = i end
  end
  if #fresh == 0 then return end
  local idx = fresh[1 + math.floor(math.random() * #fresh)]
  local clue = s.clues[idx]
  local wrong = M.COLORS[1 + math.floor(math.random() * #M.COLORS)]
  while wrong == clue.color do
    wrong = M.COLORS[1 + math.floor(math.random() * #M.COLORS)]
  end
  clue.disp_color = wrong
  clue.rotted = true
  s.rotted_count = s.rotted_count + 1
  s.rotted_ever = true
  s.events[#s.events + 1] = "rot"
end

-- Autoplay bot (verification aid): knows the true look; wears the
-- true-match garment in the first slot that does not hold it yet,
-- then DELIVERS when all 5 slots hold the true match.
function M.bot_act(s)
  if s.over then return nil end
  for i = 1, 5 do
    local g = s.worn[i]
    local t = s.def.true_look[i]
    if not g or g.color ~= t.color or g.style ~= t.style then
      M.wear(s, i, M.true_option(s, i))
      return nil
    end
  end
  M.deliver(s)
  return nil
end

function M.update(s, dt)
  if s.over then return end
  s.time = s.time + dt
  -- Rival copy meter rises steadily.
  s.rival = s.rival + s.rival_rate * dt
  if s.rival >= 100 then
    s.rival = 100
    s.events[#s.events + 1] = "steal"
    M.finish(s, false, "The rival copied your look and stole the client!")
    return
  end
  -- Rumor rot.
  s.rot_timer = s.rot_timer - dt
  if s.rot_timer <= 0 then
    rot_one(s)
    s.rot_timer = s.rot_interval
    if s.over then return end
  end
end

return M
