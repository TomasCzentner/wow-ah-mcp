// markets.js -- Catalogo declarativo de casas de subasta (WoW Forever Multi-AH).
// Los house_id de Blizzard Forever son globales por region/faccion.

export const DEFAULT_MARKET_ID = 'forever-us-alliance-110';

export const MARKETS = [
  {
    market_id: 'forever-us-alliance-110',
    region: 'US',
    ruleset: 1,
    faction: 'Alliance',
    house_id: 110,
    realm_names: 'Nightslayer PvP',
    realm_label: 'US PvP Alliance (House 110)',
    label_en: 'US PvP Alliance (Nightslayer · House 110)',
    label_es: 'US PvP Alianza (Nightslayer · Casa 110)',
    enabled: true,
    is_default: true,
  },
  {
    market_id: 'forever-us-horde-113',
    region: 'US',
    ruleset: 1,
    faction: 'Horde',
    house_id: 113,
    realm_names: 'Nightslayer PvP',
    realm_label: 'US PvP Horde (House 113)',
    label_en: 'US PvP Horde (Nightslayer · House 113)',
    label_es: 'US PvP Horda (Nightslayer · Casa 113)',
    enabled: true,
    is_default: false,
  },
  {
    market_id: 'forever-us-alliance-111',
    region: 'US',
    ruleset: 2,
    faction: 'Alliance',
    house_id: 111,
    realm_names: 'Dreamscythe Normal',
    realm_label: 'US Normal Alliance (House 111)',
    label_en: 'US Normal Alliance (Dreamscythe · House 111)',
    label_es: 'US Normal Alianza (Dreamscythe · Casa 111)',
    enabled: true,
    is_default: false,
  },
  {
    market_id: 'forever-us-horde-114',
    region: 'US',
    ruleset: 2,
    faction: 'Horde',
    house_id: 114,
    realm_names: 'Dreamscythe Normal',
    realm_label: 'US Normal Horde (House 114)',
    label_en: 'US Normal Horde (Dreamscythe · House 114)',
    label_es: 'US Normal Horda (Dreamscythe · Casa 114)',
    enabled: true,
    is_default: false,
  },
  {
    market_id: 'forever-us-neutral-116',
    region: 'US',
    ruleset: 1,
    faction: 'Neutral',
    house_id: 116,
    realm_names: 'Booty Bay / Gadgetzan',
    realm_label: 'US Blackwater Neutral (House 116)',
    label_en: 'US Neutral Blackwater (House 116 · Coming Soon)',
    label_es: 'US Neutral Blackwater (Casa 116 · Proximamente)',
    enabled: false,
    is_default: false,
  },
  {
    market_id: 'forever-eu-alliance-pending',
    region: 'EU',
    ruleset: 1,
    faction: 'Alliance',
    house_id: 0,
    realm_names: 'Spineshatter / Thunderstrike EU',
    realm_label: 'EU PvP Alliance (Coming Soon)',
    label_en: 'EU PvP Alliance (Coming Soon)',
    label_es: 'EU PvP Alianza (Proximamente)',
    enabled: false,
    is_default: false,
  },
];

export const ENABLED_MARKETS = MARKETS.filter(m => m.enabled);

export function getMarketById(id) {
  if (typeof id !== 'string' && id !== undefined && id !== null) return null;
  const clean = String(id || '').trim();
  if (!clean) return MARKETS.find(m => m.market_id === DEFAULT_MARKET_ID);
  return MARKETS.find(m => m.market_id === clean) || null;
}

export function resolveMarketOrDefault(id) {
  if (id === undefined || id === null || id === '') {
    return { ok: true, market: getMarketById(DEFAULT_MARKET_ID) };
  }
  if (typeof id !== 'string') return { ok: false, market: null };
  const clean = id.trim();
  if (!clean) return { ok: true, market: getMarketById(DEFAULT_MARKET_ID) };
  const found = getMarketById(clean);
  if (!found || !found.enabled) return { ok: false, market: null };
  return { ok: true, market: found };
}
