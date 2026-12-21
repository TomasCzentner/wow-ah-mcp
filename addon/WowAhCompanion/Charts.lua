-- Charts.lua -- Native in-game price curves, 7d median, 3h sell-window bars & tooltip enrichment for WowAhCompanion v2.1.0
-- 100% official Blizzard Lua APIs, zero memory reading, zero network calls, zero automation.

WowAhCharts = {}
local WC = WowAhCharts

local ZONES = {
  VALLE = { label = "Good Buy (Dip)", r = 0.56, g = 0.89, b = 0.64 },
  PICO = { label = "High Demand (Peak)", r = 0.96, g = 0.72, b = 0.24 },
  RESET_FALSO = { label = "Fake Reset Risk", r = 1.00, g = 0.36, b = 0.32 },
  ESTABLE = { label = "Fair Range", r = 0.58, g = 0.77, b = 0.99 },
}

local TRAMOS = { "00-03", "03-06", "06-09", "09-12", "12-15", "15-18", "18-21", "21-24" }
local parsedCache = {}

WC.HOUSES = {
  [110] = "US PvP Alliance (House 110)",
  [113] = "US PvP Horde (House 113)",
  [111] = "US Normal Alliance (House 111)",
  [114] = "US Normal Horde (House 114)",
}
WC.HOUSE_ORDER = { 110, 113, 111, 114 }

function WC.ResolveHouse(rulesetOrRealm, faction, explicitHouse)
  local exp = tonumber(explicitHouse)
  if exp and WC.HOUSES[exp] then return exp end
  local r = string.lower(tostring(rulesetOrRealm or (GetRealmName and GetRealmName()) or "pvp"))
  local f = string.lower(tostring(faction or (UnitFactionGroup and UnitFactionGroup("player")) or "Alliance"))
  r = string.gsub(r, "^%s+", ""):gsub("%s+$", "")
  f = string.gsub(f, "^%s+", ""):gsub("%s+$", "")
  local isNormal = string.find(r, "normal", 1, true) ~= nil or string.find(r, "pve", 1, true) ~= nil
  local isHorde = string.find(f, "horde", 1, true) ~= nil
  if isNormal then
    return isHorde and 114 or 111
  end
  return isHorde and 113 or 110
end

function WC.SetHouse(houseId)
  local hid = tonumber(houseId)
  if not hid or not WC.HOUSES[hid] then return false end
  WC.activeHouse = hid
  if type(WowAhCompanionDB) == "table" then
    WowAhCompanionDB.houseId = hid
  end
  if type(WC._byHouse) == "table" and type(WC._byHouse[hid]) == "table" then
    WowAhMarketData = WC._byHouse[hid]
  end
  parsedCache = {}
  return true
end

function WC.InitMarketData(rulesetOrRealm, faction, explicitHouse)
  local byHouse = rawget(_G, "WowAhMarketDataByHouse")
  local saved = (type(WowAhCompanionDB) == "table") and WowAhCompanionDB.houseId or nil
  local houseId = WC.ResolveHouse(rulesetOrRealm, faction, explicitHouse or saved)
  WC.activeHouse = houseId
  if type(byHouse) == "table" then
    WC._byHouse = byHouse
    local chosen = byHouse[houseId] or byHouse[110]
    if type(chosen) == "table" then
      WowAhMarketData = chosen
    end
    WowAhMarketDataByHouse = nil
    parsedCache = {}
    if collectgarbage then pcall(collectgarbage, "step", 200) end
  end
  return houseId
end

function WC.ParseMarketString(itemId, raw)
  if type(raw) == "table" then return raw end
  if type(raw) ~= "string" then return nil end
  if parsedCache[itemId] then return parsedCache[itemId] end
  local f = {}
  local s = raw .. "|"
  for part in string.gmatch(s, "([^|]*)|") do f[#f + 1] = part end
  local prices = {}
  for tok in string.gmatch(tostring(f[7] or ""), "([^,]+)") do
    local n = tonumber(tok)
    if n then prices[#prices + 1] = n end
  end
  local blocks = {}
  for tok in string.gmatch(tostring(f[8] or ""), "([^,]+)") do
    local n = tonumber(tok)
    if n then blocks[#blocks + 1] = n end
  end
  local minPrice = tonumber(f[2]) or 0
  local med7d = tonumber(f[3]) or 0
  local signal = (f[4] ~= "" and f[4]) or "ESTABLE"
  if med7d <= 0 and #prices >= 3 then
    local last7 = {}
    local startIdx = math.max(1, #prices - 6)
    for idx = startIdx, #prices do
      if prices[idx] > 0 then last7[#last7 + 1] = prices[idx] end
    end
    if #last7 > 0 then
      table.sort(last7)
      med7d = last7[math.floor((#last7 + 1) / 2)] or 0
    end
  end
  if signal == "ESTABLE" and med7d > 0 and minPrice > 0 then
    if minPrice <= med7d * 0.85 then signal = "VALLE"
    elseif minPrice >= med7d * 1.15 then signal = "PICO" end
  end
  local entry = {
    itemId = tonumber(itemId),
    name = (f[1] ~= "" and f[1]) or ("Item #" .. tostring(itemId)),
    minPrice = minPrice,
    med7d = med7d,
    signal = signal,
    bestBuy = (f[5] ~= "" and f[5]) or "-",
    bestSell = (f[6] ~= "" and f[6]) or "-",
    prices = prices,
    blocks = blocks,
    source = "marketdata",
    updatedAt = (type(WowAhMarketData) == "table" and tonumber(WowAhMarketData._updated)) or 0,
  }
  parsedCache[itemId] = entry
  return entry
end

local function splitPipe(str)
  local out = {}
  local s = tostring(str or "") .. "|"
  for part in string.gmatch(s, "([^|]*)|") do
    out[#out + 1] = part
  end
  return out
end

local function parseNums(csv)
  local out = {}
  for tok in string.gmatch(tostring(csv or ""), "([^,]+)") do
    local n = tonumber(tok)
    if n then out[#out + 1] = n end
  end
  return out
end

function WC.FormatMoney(copper)
  local n = tonumber(copper)
  if not n or n <= 0 then return "-" end
  n = math.floor(n + 0.5)
  local g = math.floor(n / 10000)
  local s = math.floor((n % 10000) / 100)
  local c = n % 100
  if g > 0 then return string.format("%dg %ds %dc", g, s, c) end
  if s > 0 then return string.format("%ds %dc", s, c) end
  return string.format("%dc", c)
end

function WC.ZoneFor(minPrice, med7d, signal)
  local sig = tostring(signal or "ESTABLE")
  if ZONES[sig] then return ZONES[sig] end
  local p = tonumber(minPrice) or 0
  local m = tonumber(med7d) or 0
  if m > 0 and p > 0 then
    if p <= m * 0.85 then return ZONES.VALLE end
    if p >= m * 1.15 then return ZONES.PICO end
  end
  return ZONES.ESTABLE
end

function WC.ParsePayload(raw)
  if type(raw) ~= "string" then return nil, "Empty payload" end
  local clean = string.gsub(raw, "^%s+", ""):gsub("%s+$", "")
  clean = string.gsub(clean, "||", "|")
  if not string.find(clean, "^!WCHART|v1|") then
    return nil, "Expected !WCHART|v1|..."
  end
  local f = splitPipe(clean)
  local itemId = tonumber(f[3])
  if not itemId or itemId <= 0 then return nil, "Invalid item_id" end
  local entry = {
    itemId = itemId,
    name = (f[4] ~= "" and f[4]) or ("Item #" .. itemId),
    minPrice = tonumber(f[5]) or 0,
    med7d = tonumber(f[6]) or 0,
    signal = (f[7] ~= "" and f[7]) or "ESTABLE",
    bestBuy = (f[8] ~= "" and f[8]) or "-",
    bestSell = (f[9] ~= "" and f[9]) or "-",
    prices = parseNums(f[10]),
    blocks = parseNums(f[11]),
    source = "web",
    updatedAt = time and time() or 0,
  }
  WowAhCompanionDB = WowAhCompanionDB or {}
  WowAhCompanionDB.charts = WowAhCompanionDB.charts or {}
  WowAhCompanionDB.charts[itemId] = entry
  WowAhCompanionDB.lastChartId = itemId
  return entry
end

function WC.RecordScanPrice(itemId, copper, name)
  itemId = tonumber(itemId)
  copper = tonumber(copper)
  if not itemId or itemId <= 0 or not copper or copper <= 0 then return end
  WowAhCompanionDB = WowAhCompanionDB or {}
  WowAhCompanionDB.ahCache = WowAhCompanionDB.ahCache or {}
  local rec = WowAhCompanionDB.ahCache[itemId]
  if not rec then
    rec = { itemId = itemId, name = name or ("Item #" .. itemId), prices = {}, source = "local" }
    WowAhCompanionDB.ahCache[itemId] = rec
  end
  if name and name ~= "" then rec.name = name end
  rec.minPrice = copper
  rec.prices[#rec.prices + 1] = copper
  if #rec.prices > 14 then table.remove(rec.prices, 1) end
  local sum = 0
  for _, v in ipairs(rec.prices) do sum = sum + v end
  rec.med7d = math.floor(sum / #rec.prices + 0.5)
  rec.signal = "ESTABLE"
  rec.bestBuy = "-"
  rec.bestSell = "-"
  rec.blocks = {}
  rec.updatedAt = time and time() or 0
end

local function mergeMarketWithLocal(base, localRec)
  if not base then return localRec end
  if not localRec then return base end
  local merged = {}
  for k, v in pairs(base) do merged[k] = v end
  if (not merged.name or merged.name == "" or string.find(merged.name, "^Item #")) and localRec.name then
    merged.name = localRec.name
  end
  if localRec.minPrice and localRec.minPrice > 0 then
    merged.minPrice = localRec.minPrice
  end
  merged.updatedAt = localRec.updatedAt or merged.updatedAt
  merged.source = "merged"
  return merged
end

function WC.DefaultItemId()
  local ext = rawget(_G, "WowAhMarketData")
  if type(ext) ~= "table" then return nil end
  for _, starId in ipairs({ 13452, 13512, 13463, 13468 }) do
    if ext[starId] then return starId end
  end
  for k, v in pairs(ext) do
    if type(k) == "number" and type(v) == "string" then return k end
  end
  return nil
end

function WC.GetItemData(itemId)
  itemId = tonumber(itemId)
  if not itemId then return nil end
  local paste = WowAhCompanionDB and WowAhCompanionDB.charts and WowAhCompanionDB.charts[itemId]
  local localRec = WowAhCompanionDB and WowAhCompanionDB.ahCache and WowAhCompanionDB.ahCache[itemId]
  local ext = rawget(_G, "WowAhMarketData")
  local mktRaw = type(ext) == "table" and ext[itemId] or nil
  local mkt = mktRaw and WC.ParseMarketString(itemId, mktRaw) or nil

  if paste and localRec then
    return mergeMarketWithLocal(paste, localRec)
  end
  if paste then return paste end
  if localRec and mkt then
    return mergeMarketWithLocal(mkt, localRec)
  end
  if localRec then return localRec end
  return mkt
end

function WC.SearchMarket(query, limit)
  limit = tonumber(limit) or 8
  local q = string.lower(string.gsub(tostring(query or ""), "^%s+", ""):gsub("%s+$", ""))
  if q == "" then return {} end
  local qId = tonumber(q)
  local out = {}
  local ext = rawget(_G, "WowAhMarketData")
  if qId and WC.GetItemData(qId) then
    out[#out + 1] = WC.GetItemData(qId)
    return out
  end
  if type(ext) == "table" then
    for id, raw in pairs(ext) do
      if type(id) == "number" and type(raw) == "string" then
        local sep = string.find(raw, "|", 1, true)
        local name = sep and string.sub(raw, 1, sep - 1) or raw
        if string.find(string.lower(name), q, 1, true) then
          out[#out + 1] = WC.ParseMarketString(id, raw)
          if #out >= limit then break end
        end
      end
    end
  end
  return out
end

function WC.TooltipLines(itemId)
  local d = WC.GetItemData(itemId)
  if not d then return nil end
  local z = WC.ZoneFor(d.minPrice, d.med7d, d.signal)
  local line1
  if (not d.med7d or d.med7d <= 0) and d.minPrice and d.minPrice > 0 then
    line1 = string.format("WowAh: Min %s (low history)", WC.FormatMoney(d.minPrice))
  else
    local deltaTxt = ""
    if d.med7d and d.med7d > 0 and d.minPrice and d.minPrice > 0 then
      local pct = math.floor(((d.minPrice - d.med7d) / d.med7d) * 1000 + 0.5) / 10
      deltaTxt = string.format(" (%s%.1f%%)", pct > 0 and "+" or "", pct)
    end
    line1 = string.format("WowAh: %s | 7d Med %s%s", z.label, WC.FormatMoney(d.med7d), deltaTxt)
  end
  local line2 = nil
  if d.bestBuy and d.bestBuy ~= "-" and d.bestSell and d.bestSell ~= "-" then
    line2 = string.format("Best Buy %s | Best Sell %s", d.bestBuy, d.bestSell)
  end
  return line1, line2, z
end

local tooltipHooked = false
function WC.AttachTooltip()
  if tooltipHooked then return end
  tooltipHooked = true
  local function onTip(tip)
    if not tip or not tip.GetItem then return end
    local _, link = tip:GetItem()
    local itemId = link and tonumber(string.match(link, "item:(%d+)"))
    if not itemId then return end
    local l1, l2, z = WC.TooltipLines(itemId)
    if not l1 then return end
    tip:AddLine(l1, z.r, z.g, z.b)
    if l2 then tip:AddLine(l2, 0.72, 0.78, 0.88) end
  end
  local GT = rawget(_G, "GameTooltip")
  if GT and GT.HookScript then
    pcall(GT.HookScript, GT, "OnTooltipSetItem", onTip)
  end
  local TDP = rawget(_G, "TooltipDataProcessor")
  if TDP and TDP.AddTooltipPostCall and Enum and Enum.TooltipDataType and Enum.TooltipDataType.Item then
    pcall(TDP.AddTooltipPostCall, Enum.TooltipDataType.Item, onTip)
  end
end

local HOUSE_SHORT = {
  [110] = "PvP A",
  [113] = "PvP H",
  [111] = "Norm A",
  [114] = "Norm H",
}

local function setBoxBackdrop(f, active)
  if not f or not f.SetBackdrop then return end
  f:SetBackdrop({
    bgFile = "Interface\\Buttons\\WHITE8X8",
    edgeFile = "Interface\\Buttons\\WHITE8X8",
    edgeSize = 1,
  })
  if active then
    f:SetBackdropColor(0.23, 0.18, 0.08, 1)
    f:SetBackdropBorderColor(0.54, 0.44, 0.20, 1)
  else
    f:SetBackdropColor(0.11, 0.11, 0.15, 1)
    f:SetBackdropBorderColor(0.24, 0.25, 0.30, 1)
  end
end

function WC.CreatePanel(parent, onSelectItem)
  local panel = CreateFrame("Frame", nil, parent)
  panel:SetPoint("TOPLEFT", parent, "TOPLEFT", 16, -84)
  panel:SetSize(608, 332)
  panel:Hide()

  local searchEdit = CreateFrame("EditBox", nil, panel, "InputBoxTemplate")
  searchEdit:SetSize(210, 20)
  searchEdit:SetPoint("TOPLEFT", panel, "TOPLEFT", 4, 0)
  searchEdit:SetAutoFocus(false)

  local findBtn = CreateFrame("Button", nil, panel, BackdropTemplateMixin and "BackdropTemplate" or nil)
  findBtn:SetSize(48, 22)
  findBtn:SetPoint("LEFT", searchEdit, "RIGHT", 6, 0)
  setBoxBackdrop(findBtn, false)
  local findFs = findBtn:CreateFontString(nil, "OVERLAY", "GameFontHighlightSmall")
  findFs:SetPoint("CENTER", 0, 0)
  findFs:SetText("Find")

  local houseBtns = {}
  local function refreshHouseBtns()
    for _, hid in ipairs(WC.HOUSE_ORDER) do
      local hb = houseBtns[hid]
      if hb and hb._fs then
        local active = (WC.activeHouse == hid)
        setBoxBackdrop(hb, active)
        if active then
          hb._fs:SetTextColor(1.00, 0.82, 0.18)
        else
          hb._fs:SetTextColor(0.75, 0.78, 0.84)
        end
      end
    end
  end
  for idx, hid in ipairs(WC.HOUSE_ORDER) do
    local hb = CreateFrame("Button", nil, panel, BackdropTemplateMixin and "BackdropTemplate" or nil)
    hb:SetSize(52, 22)
    hb:SetPoint("LEFT", findBtn, "RIGHT", 8 + (idx - 1) * 56, 0)
    local hfs = hb:CreateFontString(nil, "OVERLAY", "GameFontHighlightSmall")
    hfs:SetPoint("CENTER", 0, 0)
    hfs:SetText(HOUSE_SHORT[hid] or tostring(hid))
    hb._fs = hfs
    hb:SetScript("OnClick", function()
      WC.SetHouse(hid)
      refreshHouseBtns()
      if panel._lastItemId then
        panel:Render(panel._lastItemId)
      else
        sub:SetText("Switched to " .. tostring(WC.HOUSES[hid] or ("House " .. hid)))
      end
    end)
    houseBtns[hid] = hb
  end
  refreshHouseBtns()

  local badge = panel:CreateFontString(nil, "OVERLAY", "GameFontHighlightSmall")
  badge:SetPoint("TOPRIGHT", panel, "TOPRIGHT", 0, -4)
  badge:SetText("")

  local title = panel:CreateFontString(nil, "OVERLAY", "GameFontNormalLarge")
  title:SetPoint("TOPLEFT", panel, "TOPLEFT", 0, -30)
  title:SetText("Search any item above or hover items for MarketData tooltips")

  local sub = panel:CreateFontString(nil, "OVERLAY", "GameFontDisableSmall")
  sub:SetPoint("TOPLEFT", panel, "TOPLEFT", 0, -50)
  sub:SetText("14-day price curve, 7-day median line, and 3-hour buy/sell bars.")

  -- Price curve box (taller now that T2 header is hidden on Chart tab)
  local canvas = CreateFrame("Frame", nil, panel)
  canvas:SetPoint("TOPLEFT", panel, "TOPLEFT", 0, -70)
  canvas:SetSize(608, 156)
  local canvasBg = canvas:CreateTexture(nil, "BACKGROUND")
  canvasBg:SetAllPoints(canvas)
  canvasBg:SetColorTexture(0.10, 0.11, 0.14, 1)

  local yMaxLbl = canvas:CreateFontString(nil, "OVERLAY", "GameFontDisableSmall")
  yMaxLbl:SetPoint("TOPLEFT", canvas, "TOPLEFT", 6, -4)
  yMaxLbl:SetText("")

  local yMedLbl = canvas:CreateFontString(nil, "OVERLAY", "GameFontDisableSmall")
  yMedLbl:SetPoint("LEFT", canvas, "LEFT", 6, 0)
  yMedLbl:SetTextColor(0.96, 0.72, 0.24)
  yMedLbl:SetText("")

  local yMinLbl = canvas:CreateFontString(nil, "OVERLAY", "GameFontDisableSmall")
  yMinLbl:SetPoint("BOTTOMLEFT", canvas, "BOTTOMLEFT", 6, 4)
  yMinLbl:SetText("")

  local xLeftLbl = canvas:CreateFontString(nil, "OVERLAY", "GameFontDisableSmall")
  xLeftLbl:SetPoint("BOTTOMLEFT", canvas, "BOTTOMLEFT", 78, 3)
  xLeftLbl:SetText("14d ago")

  local xRightLbl = canvas:CreateFontString(nil, "OVERLAY", "GameFontDisableSmall")
  xRightLbl:SetPoint("BOTTOMRIGHT", canvas, "BOTTOMRIGHT", -6, 3)
  xRightLbl:SetText("Today")

  -- Autocomplete dropdown (up to 6 clickable suggestions)
  local acFrame = CreateFrame("Frame", nil, panel, BackdropTemplateMixin and "BackdropTemplate" or nil)
  if acFrame.SetFrameStrata then acFrame:SetFrameStrata("DIALOG") end
  acFrame:SetPoint("TOPLEFT", searchEdit, "BOTTOMLEFT", -4, -2)
  acFrame:SetSize(268, 124)
  setBoxBackdrop(acFrame, false)
  acFrame:Hide()
  local acRows = {}
  for i = 1, 6 do
    local row = CreateFrame("Button", nil, acFrame)
    row:SetSize(260, 19)
    row:SetPoint("TOPLEFT", acFrame, "TOPLEFT", 4, -4 - (i - 1) * 19)
    local hl = row:CreateTexture(nil, "HIGHLIGHT")
    hl:SetAllPoints(row)
    hl:SetColorTexture(1, 1, 1, 0.10)
    local nTxt = row:CreateFontString(nil, "OVERLAY", "GameFontHighlightSmall")
    nTxt:SetPoint("LEFT", row, "LEFT", 4, 0)
    nTxt:SetWidth(178)
    nTxt:SetJustifyH("LEFT")
    local pTxt = row:CreateFontString(nil, "OVERLAY", "GameFontDisableSmall")
    pTxt:SetPoint("RIGHT", row, "RIGHT", -4, 0)
    pTxt:SetJustifyH("RIGHT")
    row._name = nTxt
    row._price = pTxt
    row:Hide()
    acRows[i] = row
  end

  local function pickItem(itemId)
    acFrame:Hide()
    searchEdit:ClearFocus()
    if onSelectItem then onSelectItem(itemId) else panel:Render(itemId) end
  end

  local function doSearch()
    local res = WC.SearchMarket(searchEdit:GetText(), 1)
    if res and res[1] then
      pickItem(res[1].itemId)
    else
      acFrame:Hide()
      sub:SetText("No item match in MarketData for: " .. tostring(searchEdit:GetText() or ""))
    end
  end
  findBtn:SetScript("OnClick", doSearch)
  searchEdit:SetScript("OnEnterPressed", doSearch)
  searchEdit:SetScript("OnEscapePressed", function(self)
    acFrame:Hide()
    self:ClearFocus()
  end)
  searchEdit:SetScript("OnTextChanged", function(self)
    local txt = tostring(self:GetText() or "")
    local clean = string.gsub(txt, "^%s+", ""):gsub("%s+$", "")
    if #clean < 2 then
      acFrame:Hide()
      return
    end
    local matches = WC.SearchMarket(clean, 6)
    if not matches or #matches == 0 then
      acFrame:Hide()
      return
    end
    acFrame:SetHeight(8 + (#matches * 19))
    for i = 1, 6 do
      local m = matches[i]
      local row = acRows[i]
      if m then
        row._name:SetText(m.name or ("Item #" .. tostring(m.itemId)))
        row._price:SetText(WC.FormatMoney(m.minPrice))
        row:SetScript("OnClick", function() pickItem(m.itemId) end)
        row:Show()
      else
        row:Hide()
      end
    end
    acFrame:Show()
  end)

  local medLine = canvas:CreateTexture(nil, "ARTWORK")
  medLine:SetColorTexture(0.96, 0.72, 0.24, 0.65)
  medLine:SetSize(526, 1)
  medLine:Hide()

  local dots = {}
  local lines = {}
  for i = 1, 14 do
    local dot = canvas:CreateTexture(nil, "OVERLAY")
    dot:SetSize(5, 5)
    dot:SetColorTexture(0.56, 0.89, 0.64, 1)
    dot:Hide()
    dots[i] = dot
    if i > 1 and canvas.CreateLine then
      local ln = canvas:CreateLine(nil, "ARTWORK")
      ln:SetThickness(2)
      ln:SetColorTexture(0.56, 0.89, 0.64, 0.9)
      ln:Hide()
      lines[i] = ln
    end
  end

  -- 8 x 3-hour intraday bars
  local barsLbl = panel:CreateFontString(nil, "OVERLAY", "GameFontDisableSmall")
  barsLbl:SetPoint("TOPLEFT", panel, "TOPLEFT", 0, -238)
  barsLbl:SetText("3-Hour Price Blocks (Green = Best Buy, Blue = Best Sell)")

  local bars = {}
  for i = 1, 8 do
    local bw = 70
    local x = (i - 1) * 76
    local bg = panel:CreateTexture(nil, "BACKGROUND")
    bg:SetPoint("TOPLEFT", panel, "TOPLEFT", x, -256)
    bg:SetSize(bw, 54)
    bg:SetColorTexture(0.11, 0.12, 0.15, 1)

    local fill = panel:CreateTexture(nil, "ARTWORK")
    fill:SetPoint("BOTTOMLEFT", bg, "BOTTOMLEFT", 4, 2)
    fill:SetSize(bw - 8, 4)
    fill:SetColorTexture(0.45, 0.52, 0.65, 0.8)
    fill:Hide()

    local lbl = panel:CreateFontString(nil, "OVERLAY", "GameFontDisableSmall")
    lbl:SetPoint("TOP", bg, "BOTTOM", 0, -3)
    lbl:SetText(TRAMOS[i])
    bars[i] = { fill = fill, lbl = lbl }
  end

  local quickPicks = {
    { id = 13452, label = "Elixir of the Mongoose" },
    { id = 13512, label = "Flask of Supreme Power" },
    { id = 13463, label = "Dreamfoil" },
    { id = 14342, label = "Mooncloth" },
  }
  local quickBtns = {}
  for idx, qp in ipairs(quickPicks) do
    local col = (idx - 1) % 2
    local row = math.floor((idx - 1) / 2)
    local qb = CreateFrame("Button", nil, canvas, BackdropTemplateMixin and "BackdropTemplate" or nil)
    qb:SetSize(210, 26)
    qb:SetPoint("TOPLEFT", canvas, "TOPLEFT", 90 + col * 224, -44 - row * 34)
    setBoxBackdrop(qb, false)
    local qfs = qb:CreateFontString(nil, "OVERLAY", "GameFontHighlightSmall")
    qfs:SetPoint("CENTER", 0, 0)
    qfs:SetText(qp.label)
    qb:SetScript("OnClick", function() pickItem(qp.id) end)
    qb:Hide()
    quickBtns[idx] = qb
  end

  function panel:Render(itemId)
    panel._lastItemId = itemId
    local d = WC.GetItemData(itemId)
    if not d then
      title:SetText("Market Chart & 3-Hour Windows")
      badge:SetText("")
      sub:SetText("Search any item above or Shift-Click an item link to inspect 14-day prices & 3-hour sell windows.")
      medLine:Hide()
      yMaxLbl:SetText("")
      yMedLbl:SetText("")
      yMinLbl:SetText("")
      xLeftLbl:Hide()
      xRightLbl:Hide()
      for i = 1, 14 do
        dots[i]:Hide()
        if lines[i] then lines[i]:Hide() end
      end
      for i = 1, 8 do bars[i].fill:Hide() end
      for _, qb in ipairs(quickBtns) do qb:Show() end
      return
    end
    for _, qb in ipairs(quickBtns) do qb:Hide() end
    xLeftLbl:Show()
    xRightLbl:Show()

    local z = WC.ZoneFor(d.minPrice, d.med7d, d.signal)
    title:SetText(d.name .. " (#" .. d.itemId .. ")")
    badge:SetText(z.label)
    badge:SetTextColor(z.r, z.g, z.b)
    sub:SetText(string.format(
      "Min: %s  |  7d Med: %s  |  Buy: %s  |  Sell: %s",
      WC.FormatMoney(d.minPrice),
      WC.FormatMoney(d.med7d),
      tostring(d.bestBuy or "-"),
      tostring(d.bestSell or "-")
    ))

    local pts = d.prices or {}
    local minP, maxP = math.huge, 0
    for _, v in ipairs(pts) do
      if v > 0 then
        if v < minP then minP = v end
        if v > maxP then maxP = v end
      end
    end
    if d.med7d and d.med7d > 0 then
      if d.med7d < minP then minP = d.med7d end
      if d.med7d > maxP then maxP = d.med7d end
    end
    if maxP <= 0 or minP == math.huge then minP, maxP = 0, 1 end
    local span = math.max(1, maxP - minP)

    yMaxLbl:SetText(WC.FormatMoney(maxP))
    yMinLbl:SetText(WC.FormatMoney(minP))
    if d.med7d and d.med7d > 0 then
      local my = 18 + ((d.med7d - minP) / span) * 124
      medLine:ClearAllPoints()
      medLine:SetPoint("BOTTOMLEFT", canvas, "BOTTOMLEFT", 76, my)
      medLine:Show()
      yMedLbl:SetText("Med " .. WC.FormatMoney(d.med7d))
      yMedLbl:Show()
    else
      medLine:Hide()
      yMedLbl:Hide()
    end

    local prevX, prevY
    local nPts = math.min(14, #pts)
    for i = 1, 14 do
      if i <= nPts and pts[i] > 0 then
        local x = 80 + ((i - 1) / math.max(1, nPts - 1)) * 518
        local y = 18 + ((pts[i] - minP) / span) * 124
        dots[i]:ClearAllPoints()
        dots[i]:SetPoint("CENTER", canvas, "BOTTOMLEFT", x, y)
        dots[i]:SetColorTexture(z.r, z.g, z.b, 1)
        dots[i]:Show()
        if lines[i] and prevX then
          lines[i]:SetStartPoint("BOTTOMLEFT", canvas, prevX, prevY)
          lines[i]:SetEndPoint("BOTTOMLEFT", canvas, x, y)
          lines[i]:SetColorTexture(z.r, z.g, z.b, 0.9)
          lines[i]:Show()
        elseif lines[i] then
          lines[i]:Hide()
        end
        prevX, prevY = x, y
      else
        dots[i]:Hide()
        if lines[i] then lines[i]:Hide() end
      end
    end

    local blk = d.blocks or {}
    local maxB = 1
    for i = 1, 8 do
      local v = tonumber(blk[i]) or 0
      if v > maxB then maxB = v end
    end
    for i = 1, 8 do
      local v = tonumber(blk[i]) or 0
      if v > 0 then
        local h = math.max(4, math.floor((v / maxB) * 50))
        bars[i].fill:SetHeight(h)
        if TRAMOS[i] == d.bestBuy then
          bars[i].fill:SetColorTexture(0.56, 0.89, 0.64, 1)
        elseif TRAMOS[i] == d.bestSell then
          bars[i].fill:SetColorTexture(0.30, 0.55, 0.95, 1)
        else
          bars[i].fill:SetColorTexture(0.45, 0.52, 0.65, 0.75)
        end
        bars[i].fill:Show()
      else
        bars[i].fill:Hide()
      end
    end
  end

  return panel
end
