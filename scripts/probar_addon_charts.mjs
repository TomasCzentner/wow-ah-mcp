// probar_addon_charts.mjs -- Automated Lua syntax & Fengari runtime tests for WowAhCompanion v2.1.0 (Charts.lua + Core.lua).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { fetchJsonWithRetry, formatFetchError } from './generar_market_data_lua.mjs';
import { generateQaArtifacts } from './render_addon_qa.mjs';

const require = createRequire('d:/Projects/czai/proyectos/wow-forever/addon/pruebas/t_recordatorio.mjs');
const luaparse = require('luaparse');
const fengari = require('fengari');
const { lua, lauxlib, lualib, to_luastring } = fengari;

const addonDir = new URL('../addon/WowAhCompanion/', import.meta.url);
const chartsLua = fs.readFileSync(new URL('Charts.lua', addonDir), 'utf8');
const coreLua = fs.readFileSync(new URL('Core.lua', addonDir), 'utf8');
const toc = fs.readFileSync(new URL('WowAhCompanion.toc', addonDir), 'utf8');

for (const h of [110, 113, 111, 114]) {
  const mLua = fs.readFileSync(new URL(`MarketData_${h}.lua`, addonDir), 'utf8');
  luaparse.parse(mLua, { luaVersion: '5.1' });
  console.log(`[OK] Lua syntax: MarketData_${h}.lua`);
  assert.ok(toc.includes(`MarketData_${h}.lua`), `TOC must include MarketData_${h}.lua`);
}

luaparse.parse(chartsLua, { luaVersion: '5.1' });
console.log('[OK] Lua syntax: Charts.lua');
luaparse.parse(coreLua, { luaVersion: '5.1' });
console.log('[OK] Lua syntax: Core.lua');

assert.ok(toc.includes('Version: 2.1.'), 'TOC must be >= 2.1.x');
assert.ok(toc.includes('X-Curse-Project-ID: 1892050'), 'TOC must include X-Curse-Project-ID: 1892050');
assert.ok(toc.includes('X-Wago-ID: b6m0A1NP'), 'TOC must include X-Wago-ID: b6m0A1NP');
assert.ok(!coreLua.includes('TRADE_SKILL_UPDATE'), 'D-012: Core.lua must not use unknown event TRADE_SKILL_UPDATE');
assert.ok(!/:RegisterEvent\s*\(/.test(coreLua) && !/:RegisterEvent\s*\(/.test(chartsLua), 'D-012: all RegisterEvent calls must go through safeRegisterEvent');
assert.ok(toc.indexOf('Charts.lua') >= 0 && toc.indexOf('Charts.lua') < toc.indexOf('Core.lua'), 'Charts.lua must load before Core.lua');

const L = lauxlib.luaL_newstate();
lualib.luaL_openlibs(L);

const stub = `
WowAhCompanionDB = {}
UIParent = {}
function time() return 1797827000 end
local function mkFrame()
  local f = { _shown = true }
  setmetatable(f, { __index = function() return function() end end })
  function f:Show() self._shown = true end
  function f:Hide() self._shown = false end
  function f:IsShown() return self._shown end
  function f:CreateTexture() return mkFrame() end
  function f:CreateFontString() local t = mkFrame(); function t:SetText(s) self._txt = s end; function t:GetText() return self._txt end; return t end
  function f:CreateLine() return mkFrame() end
  return f
end
function CreateFrame() return mkFrame() end
GameTooltip = mkFrame()
local lines = {}
function GameTooltip:GetItem() return "Dreamfoil", "|Hitem:13463:0:0:0|h[Dreamfoil]|h" end
function GameTooltip:AddLine(txt) lines[#lines + 1] = txt end
_G._TIP_LINES = lines
`;

const testScript = `
${stub}
${chartsLua}
-- 1. Parse !WCHART|v1|... with WoW EditBox || escaping
local e, err = WowAhCharts.ParsePayload("!WCHART||v1||13463||Dreamfoil||4850||5900||VALLE||03-06||21-24||6100,5900,5500,4850||5200,4900,5100,5400,5600,5900,6200,6400")
assert(e and not err, "ParsePayload failed: " .. tostring(err))
assert(e.itemId == 13463 and e.minPrice == 4850 and e.med7d == 5900 and e.signal == "VALLE")
assert(#e.prices == 4 and #e.blocks == 8)

-- 2. Tooltip enrichment
local l1, l2 = WowAhCharts.TooltipLines(13463, -3)
assert(l1 and string.find(l1, "Good Buy", 1, true) and string.find(l1, "59s 0c", 1, true), "Tooltip line 1 mismatch: " .. tostring(l1))
assert(l2 and string.find(l2, "03:00-06:00", 1, true) and string.find(l2, "21:00-00:00 (Local)", 1, true), "Tooltip line 2 mismatch: " .. tostring(l2))

-- 3. Local AH passive cache fallback
WowAhCharts.RecordScanPrice(13465, 854, "Mountain Silversage")
local cached = WowAhCharts.GetItemData(13465)
assert(cached and cached.minPrice == 854 and cached.source == "local")

-- 4. Native Chart panel render
local p = WowAhCharts.CreatePanel(CreateFrame())
p:Render(13463)
p:Render(999999)

-- 5. Multi-house autodeteccion + RAM cleanup + SearchMarket + paste override
WowAhMarketDataByHouse = {
  [110] = { _updated = 100, [13463] = "Dreamfoil|4800|5900|VALLE|03-06|21-24|5900,4800|5000,4800" },
  [113] = { _updated = 100, [13463] = "Dreamfoil|5100|5800|ESTABLE|03-06|21-24|5800,5100|5100,5000" },
  [111] = { _updated = 100, [13463] = "Dreamfoil|4200|5000|VALLE|03-06|21-24|5000,4200|4500,4200" },
  [114] = { _updated = 100, [13463] = "Dreamfoil|4400|5200|VALLE|03-06|21-24|5200,4400|4600,4400" },
}
assert(WowAhCharts.ResolveHouse("pvp", "Alliance") == 110)
assert(WowAhCharts.ResolveHouse("pvp", "Horde") == 113)
assert(WowAhCharts.ResolveHouse("normal", "Alliance") == 111)
assert(WowAhCharts.ResolveHouse("normal", "Horde") == 114)
assert(WowAhCharts.ResolveHouse("91", "Horde", 111) == 111)
local chosen = WowAhCharts.InitMarketData("normal", "Horde")
assert(chosen == 114 and WowAhMarketDataByHouse == nil, "InitMarketData debe elegir 114 y limpiar global")
local found = WowAhCharts.SearchMarket("dream", 5)
assert(#found == 1 and found[1].minPrice == 4400, "SearchMarket debe encontrar Dreamfoil en MarketData 114")
assert(WowAhCharts.SetHouse(110) == true and WowAhCompanionDB.houseId == 110, "SetHouse debe cambiar a 110 y persistir")
local found110 = WowAhCharts.SearchMarket("dream", 5)
assert(#found110 == 1 and found110[1].minPrice == 4800, "Tras SetHouse(110) SearchMarket debe leer 110")
-- Sin override paste ni ahCache, otro item de MarketData funciona directo
WowAhMarketData[13466] = "Plaguebloom|1540|2400|VALLE|03-06|21-24|2400,1540|1600,1540"
local ms = WowAhCharts.GetItemData(13466)
assert(ms and ms.source == "marketdata" and ms.minPrice == 1540, "GetItemData debe leer MarketData directo")
-- Con !WCHART paste, prioriza paste sobre MarketData
WowAhCharts.ParsePayload("!WCHART|v1|13466|Plaguebloom|1610|2400|VALLE|03-06|21-24|2400,1610|1600,1610")
local msOverride = WowAhCharts.GetItemData(13466)
assert(msOverride and msOverride.source == "web" and msOverride.minPrice == 1610, "Paste !WCHART debe sobrescribir MarketData")

-- D-012: Merge localRec + MarketData nunca debe borrar name, blocks, med7d, bestBuy o bestSell
WowAhMarketData[13452] = "Elixir of the Mongoose|4500|5900|VALLE|03-06|21-24|5900,5100,4500|4800,4500,4700,4900,5200,5500,5800,6000"
WowAhCharts.RecordScanPrice(13452, 4399, "Item #13452")
local merged = WowAhCharts.GetItemData(13452)
assert(merged and merged.name == "Elixir of the Mongoose", "Merge debe preservar nombre real de MarketData")
assert(merged.minPrice == 4399, "Merge debe tomar minPrice fresco de ahCache")
assert(merged.med7d == 5900 and #merged.blocks == 8, "Merge debe preservar med7d y 8 blocks de MarketData")
assert(merged.bestBuy == "03-06" and merged.bestSell == "21-24", "Merge debe preservar bestBuy/bestSell")
assert(WowAhCharts.DefaultItemId() == 13452, "DefaultItemId debe priorizar 13452")

-- D-012: Timezone local automatico en TooltipLines (-3, -5, 0)
local _, tl2Base = WowAhCharts.TooltipLines(13452, -3)
assert(tl2Base == "Best Buy 03:00-06:00 | Best Sell 21:00-00:00 (Local)", "TooltipLines base(-3) debe mostrar 03:00-06:00 / 21:00-00:00 (Local), got: " .. tostring(tl2Base))
local _, tl2Est = WowAhCharts.TooltipLines(13452, -5)
assert(tl2Est == "Best Buy 01:00-04:00 | Best Sell 19:00-22:00 (Local)", "TooltipLines (-5) debe desplazar -2h a 01:00-04:00 / 19:00-22:00 (Local), got: " .. tostring(tl2Est))
local _, tl2Utc = WowAhCharts.TooltipLines(13452, 0)
assert(tl2Utc == "Best Buy 06:00-09:00 | Best Sell 00:00-03:00 (Local)", "TooltipLines (0) debe desplazar +3h a 06:00-09:00 / 00:00-03:00 (Local), got: " .. tostring(tl2Utc))

-- D-012: TooltipLines low history cuando med7d == 0 y < 3 precios + AddDoubleLine TooltipRows
WowAhMarketData[99901] = "Rare Herb|4399|0|ESTABLE|-|-|4399|"
local tl1 = WowAhCharts.TooltipLines(99901)
assert(tl1 == "WowAh: Min 43s 99c (low history)", "TooltipLines debe mostrar low history cuando med7d == 0, got: " .. tostring(tl1))
local trFull = WowAhCharts.TooltipRows(13452, -3)
assert(trFull and #trFull == 3 and trFull[1].left == "WowAh 7d Med" and string.find(trFull[1].right, "|cffc7c7cfs|r", 1, true), "TooltipRows debe devolver 2 columnas con colores Blizzard g/s/c")
assert(trFull[2].left == "Signal" and trFull[3].left == "Buy / Sell (Local)" and trFull[3].right == "03:00-06:00 / 21:00-00:00", "TooltipRows debe incluir Signal y Buy / Sell (Local)")
local trLow = WowAhCharts.TooltipRows(99901)
assert(trLow and #trLow == 1 and trLow[1].left == "WowAh Min" and string.find(trLow[1].right, "(low history)", 1, true), "TooltipRows low history debe usar AddDoubleLine 2 columnas")

-- D-012: Fallback med7d cuando med7d == 0 pero hay >= 3 dias en prices
WowAhMarketData[99902] = "Mongoose Alt|4500|0|ESTABLE|-|-|10000,9900,8000,4500|"
local fb = WowAhCharts.GetItemData(99902)
assert(fb and fb.med7d == 8000 and fb.signal == "VALLE", "ParseMarketString debe calcular med7d=8000 y VALLE cuando hay >=3 precios")

-- D-012: Empty state p:Render(nil) sin error + Favoritos reales (Pin + Auctionator + fallback)
p:Render(nil)
assert(WowAhCharts.IsFavorite(13463) == false, "13463 no debe ser favorito aun")
assert(WowAhCharts.ToggleFavorite(13463, "Dreamfoil") == true and WowAhCharts.IsFavorite(13463) == true, "ToggleFavorite debe pinear 13463")
AUCTIONATOR_SHOPPING_LISTS = { { name = "Raid", items = { "Plaguebloom" } } }
WowAhMarketData[13466] = "Plaguebloom|1540|2400|VALLE|03-06|21-24|2400,1540|1600,1540"
local picks = WowAhCharts.GetQuickPicks()
assert(#picks == 4 and picks[1].id == 13463, "QuickPicks debe priorizar favorito pineado")
assert(picks[2].id == 13466, "QuickPicks debe incluir item de Auctionator shopping list")
assert(WowAhCharts.ToggleFavorite(13463) == false and WowAhCharts.IsFavorite(13463) == false, "Segundo ToggleFavorite debe despinear")

-- D-012: Verificar que #13452 tiene med7d > 0 en las 4 casas US reales
`;
for (const h of [110, 113, 111, 114]) {
  const mLua = fs.readFileSync(new URL(`MarketData_${h}.lua`, addonDir), 'utf8');
  const m = mLua.match(/\[13452\]\s*=\s*"([^"]+)"/);
  assert.ok(m, `MarketData_${h}.lua debe contener [13452]`);
  const parts = m[1].split('|');
  const med7d = Number(parts[2] || 0);
  assert.ok(med7d > 0, `D-012: MarketData_${h}.lua [13452] debe tener med7d > 0 (got ${med7d})`);
}

if (lauxlib.luaL_dostring(L, to_luastring(testScript)) !== 0) {
  console.error('[X] Fengari Charts.lua test failed:', lua.lua_tojsstring(L, -1));
  process.exit(1);
}

// 6. D-012: Simular cliente WoW Forever 1.60.1 donde RegisterEvent lanza error ante eventos desconocidos
const L2 = lauxlib.luaL_newstate();
lualib.luaL_openlibs(L2);
const coreStub = `
WowAhCompanionDB = {}
UIParent = {}
UISpecialFrames = {}
SlashCmdList = {}
function time() return 1797827000 end
function GetNumAddOns() return 0 end
function GetLocale() return "enUS" end
local UNKNOWN_EVENTS = { TRADE_SKILL_UPDATE = true, AUCTION_ITEM_LIST_UPDATE = true }
ALL_FRAMES2 = {}
local function mkFrame2()
  local f = { _shown = false, _scripts = {} }
  ALL_FRAMES2[#ALL_FRAMES2 + 1] = f
  setmetatable(f, { __index = function() return function() end end })
  function f:RegisterEvent(ev)
    if UNKNOWN_EVENTS[ev] then
      error("Frame:RegisterEvent(): Attempt to register unknown event \\"" .. tostring(ev) .. "\\"")
    end
  end
  function f:SetScript(ev, fn) self._scripts[ev] = fn end
  function f:SetText(s) self._txt = s end
  function f:GetText() return self._txt or "" end
  function f:Show() self._shown = true end
  function f:Hide() self._shown = false end
  function f:IsShown() return self._shown end
  function f:CreateTexture() return mkFrame2() end
  function f:CreateFontString() return mkFrame2() end
  function f:CreateLine() return mkFrame2() end
  return f
end
function CreateFrame(kind, name, parent)
  local f = mkFrame2()
  f._parent = parent
  if name and name ~= "" then _G[name] = f end
  return f
end
`;
for (const [label, code] of [['coreStub', coreStub], ['Charts.lua', chartsLua], ['Core.lua', coreLua]]) {
  if (lauxlib.luaL_dostring(L2, to_luastring(code)) !== 0) {
    console.error(`[X] Fengari ${label} failed:`, lua.lua_tojsstring(L2, -1));
    process.exit(1);
  }
}
const checkSlash = `
assert(SLASH_WOWAH1 == "/wowah", "SLASH_WOWAH1 debe registrarse aun si RegisterEvent falla en eventos desconocidos")
assert(type(SlashCmdList["WOWAH"]) == "function", "SlashCmdList.WOWAH debe ser funcion")
-- D-012: Poka-Yoke recetas no aprendidas + mapeo ItemID -> SpellID + OpenRecipe con profesion cerrada
local openedRecipe = nil
C_TradeSkillUI = {
  IsTradeSkillReady = function() return false end,
  GetRecipeInfo = function(id) return { recipeID = id, learned = false, name = "Elixir of the Mongoose" } end,
  OpenRecipe = function(id) openedRecipe = id; return true end,
}
WowAhCompanionDB.knownRecipes = { ["17571"] = "Elixir of the Mongoose" }
WowAhCompanionDB.knownRecipeItems = { ["13452"] = "Elixir of the Mongoose" }
WowAhCompanionDB.knownRecipeNames = { ["elixir of the mongoose"] = true }
WowAhCompanionDB.itemToSpell = { ["13452"] = 17571 }
SlashCmdList["WOWAH"]("T2|v1|Alchemy|US PvP Alliance|13463:30|13452:1")
assert(SLASH_WOWAH2 == "/t2", "T2 debe cargar sin error")
-- Click Craft tab y luego click en fila 1 para verificar OpenRecipe(17571) aun con IsTradeSkillReady()==false y learned==false
for _, f in ipairs(ALL_FRAMES2) do
  local fsObj = rawget(f, "fs")
  if f._scripts["OnClick"] and type(fsObj) == "table" and rawget(fsObj, "_txt") == "Craft" then
    f._scripts["OnClick"](f)
    break
  end
end
for _, f in ipairs(ALL_FRAMES2) do
  if f._scripts["OnClick"] and rawget(f._scripts, "OnEnter") then
    f._scripts["OnClick"](f)
    if openedRecipe then break end
  end
end
assert(openedRecipe == 17571, "D-012: OpenRecipe debe llamarse con 17571 aunque IsTradeSkillReady()==false y learned==false, got: " .. tostring(openedRecipe))
-- D-012: Reproducir escenario del video (consumir mats al craftear 7/10 no debe marcar falso '3 items' en To Buy)
local bagMock = { [13466] = 20, [13463] = 20, [8925] = 10 }
GetItemCount = function(id) return bagMock[tonumber(id)] or 0 end
SlashCmdList["WOWAH"]("T2|v1|Alchemy|US PvP Alliance|13466:20,13463:20,8925:10|13452:10")
local function findText(txt)
  for _, f in ipairs(ALL_FRAMES2) do
    if rawget(f, "_txt") == txt then return true end
  end
  return false
end
assert(findText("3 of 3") and findText("0 of 10"), "Inicial debe ser 3 of 3 ready y 0 of 10 crafted")
bagMock[13466] = 6; bagMock[13463] = 6; bagMock[8925] = 3
for _, f in ipairs(ALL_FRAMES2) do
  local fsObj = rawget(f, "fs")
  if f._scripts["OnClick"] and type(fsObj) == "table" and rawget(fsObj, "_txt") == "Craft" then
    f._scripts["OnClick"](f)
    break
  end
end
for _, f in ipairs(ALL_FRAMES2) do
  local fsObj = rawget(f, "fs")
  if f._scripts["OnClick"] and type(fsObj) == "table" and rawget(fsObj, "_txt") == "+" then
    for k = 1, 7 do f._scripts["OnClick"](f) end
    break
  end
end
assert(findText("7 of 10") and findText("3 of 3") and findText("|cff8fe3a4None|r"), "D-012: Al craftear 7/10 con 6/6/3 mats restantes, To Buy debe seguir None y Materials Ready 3 of 3")
SlashCmdList["WOWAH"]("T2|v1|Alchemy|US PvP Alliance|13463:30|13512:1")
`;
if (lauxlib.luaL_dostring(L2, to_luastring(checkSlash)) !== 0) {
  console.error('[X] Fengari Core.lua slash check failed:', lua.lua_tojsstring(L2, -1));
  process.exit(1);
}
console.log('[OK] probar_addon_charts.mjs: Lua syntax, !WCHART parser, AH cache, TooltipLines, CreatePanel & safeRegisterEvent D-012 passed');

// 7. D-012: fetchJsonWithRetry recuperacion tras 2 fetch failed transitorios + preservacion de err.cause
{
  let calls = 0;
  const delays = [];
  const resOk = await fetchJsonWithRetry('https://wow.czai.dev/api/export/addon?market=demo', {
    retries: 4,
    baseDelayMs: 100,
    timeoutMs: 5000,
    sleepImpl: async ms => {
      delays.push(ms);
    },
    fetchImpl: async () => {
      calls += 1;
      if (calls <= 2) {
        const err = new TypeError('fetch failed');
        err.cause = { code: 'ECONNRESET', message: 'socket hang up' };
        throw err;
      }
      return { ok: true, status: 200, json: async () => ({ items: [[13463, 'Dreamfoil']] }) };
    },
  });
  assert.equal(calls, 3, 'fetchJsonWithRetry debe recuperarse al 3er intento tras 2 fallos');
  assert.deepEqual(delays, [100, 200], 'fetchJsonWithRetry debe aplicar backoff exponencial 100ms, 200ms');
  assert.equal(resOk.items.length, 1);

  let exhaustedErr = null;
  try {
    await fetchJsonWithRetry('https://wow.czai.dev/api/export/addon?market=fail', {
      retries: 2,
      baseDelayMs: 50,
      sleepImpl: async () => {},
      fetchImpl: async () => {
        const err = new TypeError('fetch failed');
        err.cause = { code: 'ETIMEDOUT', message: 'connect ETIMEDOUT' };
        throw err;
      },
    });
  } catch (err) {
    exhaustedErr = err;
  }
  assert.ok(exhaustedErr, 'fetchJsonWithRetry debe lanzar error al agotar intentos');
  assert.equal(exhaustedErr.cause?.code, 'ETIMEDOUT', 'Debe preservar err.cause al agotar intentos');
  const formatted = formatFetchError(exhaustedErr);
  assert.ok(formatted.includes('ETIMEDOUT') && formatted.includes('connect ETIMEDOUT'), `formatFetchError debe incluir cause: ${formatted}`);
  console.log('[OK] D-012 fetchJsonWithRetry + formatFetchError passed');
}

const qaRes = generateQaArtifacts();
console.log('[OK] QA Visual 1:1 exported:', qaRes.pngs, 'PNGs at', qaRes.qaDir);
