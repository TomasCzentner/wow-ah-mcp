import {
  renderSparkline,
  renderDailyActivityChart,
  renderScatterChart,
  renderMoversAndSectors,
  renderItemHistoryChart,
  renderCompareChart,
} from './charts.js';

const urlParams = new URLSearchParams(window.location.search);

function detectInitialLang() {
  const qp = (urlParams.get('lang') || '').toLowerCase();
  if (qp === 'en' || qp === 'es') return qp;
  try {
    const saved = localStorage.getItem('wow-lang');
    if (saved === 'en' || saved === 'es') return saved;
  } catch {}
  return 'en';
}

const state = {
  lang: detectInitialLang(),
  view: window.location.hash === '#guia' ? 'guia' : 'market',
  market: urlParams.get('market') || 'forever-us-alliance-110',
  markets: [],
  mercado: null,
  tab: 'valles',
  q: '',
  sector: '',
  minLiq: 0,
  groupBy: 'flat',
  compareIds: [],
  craftMargins: null,
  itemDays: 30,
  itemIdOpen: null,
  compareDays: 30,
  compareMode: 'pct',
  currentWowahPayload: '',
  client: 'chatgpt',
};

const COPY = {
  en: {
    pageTitle: 'wow.czai.dev · WoW Forever Auction House & Remote MCP',
    navMarket: 'Market',
    navGuia: 'Guide & MCP',
    freshUpdated: m => `Updated ${m} min ago`,
    freshUpToDate: 'Up to date',
    heroTitle: label => `Auction House Pulse · ${label}`,
    heroSub: 'Minimum prices, real 24h sales volume, and alerts when listings spike without genuine demand.',
    kpiPub: 'Active listings',
    kpiPubSub: 'In latest snapshot',
    kpiItems: 'Tracked items',
    kpiItemsSub: 'With active price',
    kpiOro: 'Gold volume (24h)',
    kpiOroSub: n => `${n} units sold`,
    kpiSenales: 'Real dips today',
    kpiSenalesSub: n => `${n} fake reset alerts`,
    searchPh: 'Search item (e.g. Dreamfoil)...',
    allCats: 'All categories',
    radarTitle: 'Market Radar',
    tabs: { valles: 'Dips', picos: 'Peaks', resets: 'Fake Resets', volumen: 'Top Volume', craft: 'Craft Margins' },
    tabDescs: {
      valles: 'Items trading below their 7-day median with active sales.',
      picos: 'Items rising above their 7-day median with confirmed sales.',
      resets: 'Alerts: inflated minimum prices without recent sales support.',
      volumen: 'Items with highest gold turnover in the last 24 hours.',
      craft: 'Profitable profession recipes after the 5% AH cut with active 24h sales.',
    },
    topOf: (shown, total) => `Top ${shown} of ${total} items trading below their 7-day median with active sales.`,
    filteredDesc: 'Filtered results across all tracked items in this auction house.',
    th: { item: 'Item', sector: 'Category', min: 'Min', med: '7-Day Avg', d24: '24h %', d7: '7d %', vta: 'Sold (4h / 24h)', state: 'Status' },
    signals: {
      VALLE: { label: 'Good Buy', title: 'Trading below 7-day typical price with active sales' },
      PICO: { label: 'High Demand', title: 'Trading above 7-day typical price with confirmed sales' },
      RESET_FALSO: { label: 'Fake Reset', title: 'Price spike without real 4h/24h sales' },
      ESTABLE: { label: 'Stable', title: 'Inside normal weekly price range' },
    },
    chartTitle: 'Daily Market Activity',
    chartSub: 'Gold turnover and daily unit sales across the last 30 days.',
    chartEmpty: 'Not enough daily series data yet.',
    scatterTitle: 'Opportunity vs Liquidity',
    scatterSub: '7-day price deviation vs 24h units sold. Click any dot to inspect.',
    moversUpTitle: 'Top Gainers (24h)',
    moversDownTitle: 'Top Crashes (24h)',
    sectorsTitle: 'Category Gold Share (24h)',
    unitsShort: 'sold',
    listingsShort: 'listed',
    liqOpts: ['All liquidity', '10+ sold / 24h', '50+ sold / 24h'],
    groupOpts: ['Flat list', 'Group by category'],
    compareBtn: n => `Compare (${n})`,
    compareTitle: 'Multi-Item Price Comparator',
    compareSub: 'Compare normalized % trajectories or unit gold prices across 2 to 4 items.',
    filtersBtn: 'Filters',
    copyWowah: 'Copy /wowah Chart',
    copiedWowah: 'Copied for /wowah!',
    itemChartAria: 'Item price and sales history chart',
    craftBreakTitle: 'Crafting Margin Breakdown (after 5% AH cut)',
    craftCostLbl: 'Material cost',
    craftNetLbl: 'Net sale (-5%)',
    craftProfitLbl: 'Net profit',
    rawTableSummary: 'Show exact 3-hour table',
    emptyRows: 'No items match this filter yet.',
    noDataYet: 'First hourly snapshot for this house is queued in the edge pipeline.',
    guiaTitle: 'Guide & Remote MCP Integration',
    guiaSub: 'I built this serverless edge market radar and public Remote MCP so any player or AI assistant can separate real auction demand from fake resets across WoW Forever houses.',
    gHowTitle: '1. How Market Intelligence Works',
    gHowItems: [
      '<strong>Real sales vs expirations:</strong> consecutive hourly Blizzard API snapshots track disappearing auctions to estimate real sales separately from expired listings.',
      '<strong>Fake Reset detector:</strong> flags sharp minimum price spikes (+35% in 24h or +45% vs 7d median) when recent sales are near zero, so you avoid overpriced traps.',
      '<strong>Price by time of day:</strong> tracks typical lowest prices and sales across 3-hour blocks and compares Weekdays (Mon-Thu) vs Weekend (Fri-Sun).',
      '<strong>Multi-AH coverage:</strong> switch between US PvP and US Normal Alliance/Horde houses via the top selector, GET /api/markets, or the listar_mercados MCP tool.',
    ],
    gMcpTitle: '2. Connect Remote MCP in 60 Seconds',
    gMcpSub: 'Read-only Streamable HTTP endpoint. Pick your client below.',
    gLocalTitle: '3. Pair With Local Game Data (Read-Only)',
    gLocalSub: 'Your AI assistant combines live cloud market signals with your character SavedVariables (never modifying game files) or 4 quick questions in web chat.',
    gAxTitle: '4. Multi-AH API, /llms.txt & Open Source',
    gDemoVideoLink: 'Watch 55s Demo',
    gAxItems: [
      '<strong>Agent-ready discovery:</strong> /llms.txt exposes REST endpoints, Multi-AH identifiers, and MCP tools for autonomous agents.',
      '<strong>Portable Layer 2 skill:</strong> the wow-ah-copilot skill teaches Claude, Codex, Cursor, Antigravity, and ChatGPT to ask for your house, read Auctionator, Baganator, or WowMcp in read-only mode, and compute net margins after the 5% AH cut.',
      '<strong>Open-source package:</strong> MIT-licensed worker, D1 delta exporter, and portable skills (wow-ah-mcp, publishing soon from AI Labs at czai.dev).',
    ],
    copied: 'Copied to clipboard!',
    copyBtn: 'Copy',
    closeBtn: 'Close',
    dlgLoading: 'Loading...',
    dlgHistLoading: 'Loading item history...',
    dlgPublished: 'Listed now',
    dlgWarnReset: 'FAKE RESET ALERT: minimum price jumped sharply without recent sales support.',
    dlgMin: 'Lowest price now',
    dlgMed: '7-day typical price',
    dlgMedHint: 'Median lowest price over the last 7 days.',
    dlgMinHint: 'Cheapest active buyout right now.',
    dlgSales: 'Real sales (24h)',
    dlgSalesSub: n4 => `${n4} sold in last 4h (excludes expired)`,
    dlgWindows: 'Best hours to buy & sell',
    dlgBuyLbl: 'Cheapest hours',
    dlgSellLbl: 'Peak sell hours',
    dlgWeek: 'Weekdays vs Weekend',
    dlgWeekdayLbl: 'Mon - Thu',
    dlgWeekendLbl: 'Fri - Sun',
    dlgBlocksTitle: 'Price & sales by time of day',
    dlgBlocksSub: 'Typical lowest price and units sold across 3-hour windows (highlights best buy/sell hours).',
    dlgBlockCol: 'Time of day',
    dlgBlockMin: 'Typical lowest price',
    dlgBlockSales: 'Units sold',
    dlgBlocksAccumulating: 'Collecting hourly 3-hour intraday data for this item...',
    powerModeSummary: 'Optional Power Mode: WowAhCompanion In-Game Charts & Checklist (/wowah)',
    powerModeBody: 'No addon is required to use wow.czai.dev or the Remote MCP. For players who want charts and 1:1 click-assist directly inside WoW Forever, the optional MIT addon WowAhCompanion renders native price curves, 7-day medians, 3h sell-window bars, and tooltip enrichment via /wowah (zero memory reading, zero automation).',
    clientNotes: {
      chatgpt: 'ChatGPT Plus: open chatgpt.com on desktop -> Settings -> Apps & Connectors -> Advanced -> enable Developer Mode, then add https://wow.czai.dev/mcp (no OAuth). Note: ChatGPT mobile/chat may tell you MCP is Business-only unless Developer Mode is enabled on web first. On ChatGPT Free, use wow.czai.dev directly or Claude Web/Mobile.',
      'claude-web': 'Claude Web & Mobile: open Settings -> Connectors -> Add custom connector with https://wow.czai.dev/mcp (no OAuth). Zero PC, zero JSON, zero downloads.',
      claude: 'Claude Desktop (optional local JSON): add this server to claude_desktop_config.json.',
      codex: 'Codex CLI / Cursor / VS Code: add the HTTP MCP server URL to your mcp.json config.',
      antigravity: 'Antigravity: register the remote HTTP MCP server and pair it with the portable wow-ah-copilot skill.',
    },
    gNoinstallTitle: 'Web & Mobile: Zero downloads, zero JSON',
    gNoinstallBody: 'On Claude (Web & Mobile) or ChatGPT Plus (Developer Mode on web), paste the URL below into Connectors. No PC, no JSON file, and no skill installation required.',
    localPrompt: 'Use the wow-forever-ah MCP at https://wow.czai.dev/mcp.\n1) Call listar_mercados and match my region/faction.\n2) Call guia_contexto_local for my OS to read SavedVariables strictly read-only.\n3) Call evaluar_oportunidades_jugador with my professions, gold budget, and stock.',
    gTosTitle: 'Blizzard ToS & Privacy Guarantee',
    gTosBody: 'Remote MCP reads public Blizzard Game Data API snapshots only (no Battle.net login, no OAuth). Local SavedVariables integration reads passive addon .lua files under WTF/Account/.../SavedVariables/ strictly read-only, with zero memory injection, automation, or game-file edits.',
    footerApi: 'Auction data from the Blizzard Entertainment Game Data API.',
    footerRet: '30-day rolling retention',
    wtTitle: 'Visual Walkthrough: How It Works',
    wtSub: 'Follow these four visual steps to read the market radar and connect your AI assistant safely.',
    wtSteps: [
      {
        src: '/assets/walkthrough/01-how-radar-works.png',
        title: 'Overview: Read the Market Radar',
        desc: 'Pick your Auction House at the top, check 24h gold volume and real dips, and filter out Fake Resets where prices spike with 0 or 1 sales.',
      },
      {
        src: '/assets/walkthrough/02-step1-connect-mcp.png',
        title: 'Step 1: Connect Your AI in 60 Seconds',
        desc: 'Pick ChatGPT, Claude, Codex/Cursor, or Antigravity, copy the read-only URL, and paste it once. No Battle.net login or OAuth needed.',
      },
      {
        src: '/assets/walkthrough/03-step2-house-and-context.png',
        title: 'Step 2: Link Your House & Character Safely',
        desc: 'Your AI matches your realm and faction via listar_mercados and pairs your local SavedVariables strictly read-only (or 4 quick answers in chat).',
      },
      {
        src: '/assets/walkthrough/04-step3-spot-real-deal.png',
        title: 'Step 3: Check Real Volume & 3h Windows',
        desc: 'Open any item to compare today\'s price against the 7-day median, verify real sales after the 5% AH cut, and see the best 3-hour buy/sell windows.',
      },
    ],
  },
  es: {
    pageTitle: 'wow.czai.dev · Pulso de Subasta WoW Forever y Remote MCP',
    navMarket: 'Mercado',
    navGuia: 'Gu\u00eda y MCP',
    freshUpdated: m => `Foto hace ${m} min`,
    freshUpToDate: 'Al d\u00eda',
    heroTitle: label => `Pulso de Subasta \u00b7 ${label}`,
    heroSub: 'Precios m\u00ednimos, ventas reales en 24h y alertas cuando un precio sube sin demanda detr\u00e1s.',
    kpiPub: 'Publicaciones activas',
    kpiPubSub: 'En la \u00faltima foto',
    kpiItems: '\u00cdtems seguidos',
    kpiItemsSub: 'Con precio vigente',
    kpiOro: 'Oro movido (24h)',
    kpiOroSub: n => `${n} unidades vendidas`,
    kpiSenales: 'Oportunidades hoy',
    kpiSenalesSub: n => `${n} alertas de reset falso`,
    searchPh: 'Buscar \u00edtem (ej. Dreamfoil)...',
    allCats: 'Todos los sectores',
    radarTitle: 'Radar del mercado',
    tabs: { valles: 'Oportunidades', picos: 'En alza', resets: 'Reset falso', volumen: 'M\u00e1s movidos', craft: 'M\u00e1rgenes Craft' },
    tabDescs: {
      valles: '\u00cdtems por debajo de su mediana semanal con demanda activa.',
      picos: '\u00cdtems subiendo de precio con ventas reales confirmadas.',
      resets: 'Alertas: precio inflado sin respaldo de ventas recientes.',
      volumen: '\u00cdtems con mayor movimiento de oro en las \u00faltimas 24 horas.',
      craft: 'Recetas rentables descontando el 5% de comisi\u00f3n AH con ventas reales en 24h.',
    },
    topOf: (shown, total) => `Top ${shown} de ${total} \u00edtems debajo de su mediana semanal con demanda activa.`,
    filteredDesc: 'Resultados filtrados sobre todo el mercado monitoreado.',
    th: { item: '\u00cdtem', sector: 'Categor\u00eda', min: 'M\u00ednimo', med: 'T\u00edpico 7d', d24: '24h %', d7: '7d %', vta: 'Vendidas (4h / 24h)', state: 'Estado' },
    signals: {
      VALLE: { label: 'Oportunidad', title: 'Debajo de su precio t\u00edpico de 7 d\u00edas con ventas reales' },
      PICO: { label: 'En alza', title: 'Arriba de su precio t\u00edpico de 7 d\u00edas con ventas reales' },
      RESET_FALSO: { label: 'Reset falso', title: 'Suba fuerte sin ventas reales en 4h/24h' },
      ESTABLE: { label: 'Estable', title: 'Dentro de su rango semanal habitual' },
    },
    chartTitle: 'Actividad diaria del mercado',
    chartSub: 'Oro movido y ventas diarias estimadas en los \u00faltimos 30 d\u00edas.',
    chartEmpty: 'Sin serie diaria suficiente todav\u00eda.',
    scatterTitle: 'Oportunidad vs Liquidez',
    scatterSub: 'Desv\u00edo vs mediana 7d contra ventas en 24h. Toc\u00e1 cualquier punto.',
    moversUpTitle: 'Mayores subas (24h)',
    moversDownTitle: 'Mayores ca\u00eddas (24h)',
    sectorsTitle: 'Oro movido por categor\u00eda (24h)',
    unitsShort: 'vendidas',
    listingsShort: 'pub.',
    liqOpts: ['Toda liquidez', '10+ vendidas / 24h', '50+ vendidas / 24h'],
    groupOpts: ['Lista plana', 'Agrupar por categor\u00eda'],
    compareBtn: n => `Comparar (${n})`,
    compareTitle: 'Comparador multi-\u00edtem',
    compareSub: 'Compar\u00e1 curvas normalizadas (%) o precio en oro entre 2 y 4 \u00edtems.',
    filtersBtn: 'Filtros',
    copyWowah: 'Copiar gr\u00e1fico /wowah',
    copiedWowah: '\u00a1Copiado para /wowah!',
    itemChartAria: 'Gr\u00e1fico hist\u00f3rico de precio y ventas del \u00edtem',
    craftBreakTitle: 'Desglose de margen de crafteo (-5% AH)',
    craftCostLbl: 'Costo materiales',
    craftNetLbl: 'Venta neta (-5%)',
    craftProfitLbl: 'Ganancia neta',
    rawTableSummary: 'Ver tabla exacta por bloque 3h',
    emptyRows: 'No hay \u00edtems para este filtro.',
    noDataYet: 'La primera foto horaria de esta casa est\u00e1 en cola en el pipeline.',
    guiaTitle: 'Gu\u00eda y Conexi\u00f3n Remote MCP',
    guiaSub: 'Constru\u00ed este radar serverless en el edge y su Remote MCP p\u00fablico para que cualquier jugador o agente IA distinga demanda real de resets falsos en m\u00faltiples casas de WoW Forever.',
    gHowTitle: '1. C\u00f3mo funciona el an\u00e1lisis de mercado',
    gHowItems: [
      '<strong>Ventas reales vs vencimientos:</strong> fotos horarias consecutivas de la API de Blizzard miden salidas reales separ\u00e1ndolas de subastas vencidas.',
      '<strong>Detector de Reset falso:</strong> alerta subas bruscas (+35% en 24h o +45% vs mediana 7d) cuando las ventas recientes son casi nulas.',
      '<strong>Precios por franja horaria:</strong> agrupa precios m\u00ednimos t\u00edpicos y ventas por bloque de 3 horas y compara Semana (Lun a Jue) vs Fin de semana (Vie a Dom).',
      '<strong>Soporte Multi-AH:</strong> cambi\u00e1 entre casas US PvP y US Normal Alianza/Horda desde el selector superior, GET /api/markets o la tool listar_mercados.',
    ],
    gMcpTitle: '2. Conectar Remote MCP en 60 segundos',
    gMcpSub: 'Endpoint Streamable HTTP de solo lectura. Eleg\u00ed tu cliente abajo.',
    gLocalTitle: '3. Cruzar con tus datos locales (Solo lectura)',
    gLocalSub: 'Tu IA combina se\u00f1ales de mercado en la nube con tus SavedVariables locales (sin editar archivos del juego) o con 4 preguntas r\u00e1pidas en chat web.',
    gAxTitle: '4. API Multi-AH, /llms.txt y Open Source',
    gDemoVideoLink: 'Ver demo 55s',
    gAxItems: [
      '<strong>Descubrimiento para agentes:</strong> /llms.txt describe endpoints REST, market_id disponibles y tools MCP.',
      '<strong>Skill portable Capa 2:</strong> wow-ah-copilot ense\u00f1a a Claude, Codex, Cursor, Antigravity y ChatGPT a consultar tu casa, leer Auctionator, Baganator o WowMcp en solo lectura y descontar el 5% de comisi\u00f3n AH.',
      '<strong>Paquete open source:</strong> worker MIT, exportador delta D1 y skills portables (wow-ah-mcp, pr\u00f3ximo a publicar desde AI Labs en czai.dev).',
    ],
    copied: '\u00a1Copiado al portapapeles!',
    copyBtn: 'Copiar',
    closeBtn: 'Cerrar',
    dlgLoading: 'Cargando...',
    dlgHistLoading: 'Consultando historia del \u00edtem...',
    dlgPublished: 'Publicadas ahora',
    dlgWarnReset: 'ALERTA DE RESET FALSO: el m\u00ednimo subi\u00f3 fuerte sin respaldo de ventas recientes.',
    dlgMin: 'Precio m\u00e1s bajo ahora',
    dlgMed: 'Precio t\u00edpico (7 d\u00edas)',
    dlgMedHint: 'Mediana del precio m\u00ednimo en los \u00faltimos 7 d\u00edas.',
    dlgMinHint: 'Compra directa m\u00e1s barata en este momento.',
    dlgSales: 'Ventas reales (24h)',
    dlgSalesSub: n4 => `${n4} vendidas en \u00faltimas 4h (sin vencidas)`,
    dlgWindows: 'Mejores horarios para operar',
    dlgBuyLbl: 'M\u00e1s barato comprar',
    dlgSellLbl: 'Mejor hora vender',
    dlgWeek: 'Semana vs Fin de semana',
    dlgWeekdayLbl: 'Lun a Jue',
    dlgWeekendLbl: 'Vie a Dom',
    dlgBlocksTitle: 'Precio y ventas seg\u00fan la hora',
    dlgBlocksSub: 'Precio m\u00ednimo t\u00edpico y unidades vendidas en franjas de 3 horas (resalta mejor compra/venta).',
    dlgBlockCol: 'Franja horaria',
    dlgBlockMin: 'Precio m\u00ednimo t\u00edpico',
    dlgBlockSales: 'Unidades vendidas',
    dlgBlocksAccumulating: 'Acumulando datos horarios de 3 horas para este \u00edtem...',
    powerModeSummary: 'Modo Avanzado Opcional: Addon WowAhCompanion con Gr\u00e1ficos In-Game (/wowah)',
    powerModeBody: 'No hace falta ning\u00fan addon para usar wow.czai.dev ni el Remote MCP. Para quienes quieran gr\u00e1ficos nativos y checklist 1:1 dentro de WoW Forever, el addon MIT opcional WowAhCompanion dibuja curvas de precio, mediana 7d, barras por franja 3h y datos en tooltip con /wowah (cero lectura de memoria, cero automatizaci\u00f3n).',
    clientNotes: {
      chatgpt: 'ChatGPT Plus: entr\u00e1 a chatgpt.com desde PC -> Settings -> Apps & Connectors -> Advanced -> activ\u00e1 Developer Mode y agreg\u00e1 https://wow.czai.dev/mcp (sin OAuth). Nota: la app m\u00f3vil suele decir que MCP es solo Business/Enterprise si no activaste Developer Mode antes en la web. En ChatGPT Free us\u00e1 wow.czai.dev directo o Claude Web/Mobile.',
      'claude-web': 'Claude Web y M\u00f3vil: abr\u00ed Settings -> Connectors -> Add custom connector con https://wow.czai.dev/mcp (sin OAuth). Cero PC, cero JSON, cero descargas.',
      claude: 'Claude Desktop (JSON opcional en PC): agreg\u00e1 este servidor en claude_desktop_config.json.',
      codex: 'Codex CLI / Cursor / VS Code: agreg\u00e1 el servidor HTTP MCP en tu archivo mcp.json.',
      antigravity: 'Antigravity: registr\u00e1 el servidor HTTP remoto y combinalo con la skill portable wow-ah-copilot.',
    },
    gNoinstallTitle: 'Web y M\u00f3vil: Cero descargas, cero JSON',
    gNoinstallBody: 'En Claude (Web y M\u00f3vil) o ChatGPT Plus (Developer Mode en web), peg\u00e1 la URL de abajo en Connectors. No hace falta PC, archivo JSON ni instalar ninguna skill.',
    localPrompt: 'Usa el MCP wow-forever-ah en https://wow.czai.dev/mcp.\n1) Llama a listar_mercados seg\u00fan mi regi\u00f3n y facci\u00f3n.\n2) Llama a guia_contexto_local para mi sistema y lee SavedVariables en solo lectura.\n3) Llama a evaluar_oportunidades_jugador con mis profesiones, presupuesto y stock.',
    gTosTitle: 'Garant\u00eda de ToS Blizzard y Privacidad',
    gTosBody: 'El Remote MCP consulta \u00fanicamente fotos p\u00fablicas de la API Game Data de Blizzard (sin login de Battle.net ni OAuth). La integraci\u00f3n local lee solo archivos .lua pasivos en WTF/Account/.../SavedVariables/ en modo solo lectura, sin inyecci\u00f3n, automatizaci\u00f3n ni edici\u00f3n del juego.',
    footerApi: 'Datos de subasta de la API oficial de Blizzard Entertainment.',
    footerRet: 'Retenci\u00f3n m\u00f3vil de 30 d\u00edas',
    wtTitle: 'Gu\u00eda visual: As\u00ed funciona paso a paso',
    wtSub: 'Segu\u00ed estos cuatro pasos visuales para leer el radar del mercado y conectar tu asistente IA de forma segura.',
    wtSteps: [
      {
        src: '/assets/walkthrough/01-how-radar-works-es.png',
        title: 'Vista general: Leer el Radar del Mercado',
        desc: 'Eleg\u00ed tu casa de subastas arriba, mir\u00e1 el volumen de oro en 24h y los valles reales, y filtr\u00e1 los Fake Resets donde suben el precio con 0 o 1 venta.',
      },
      {
        src: '/assets/walkthrough/02-step1-connect-mcp-es.png',
        title: 'Paso 1: Conect\u00e1 tu IA en 60 segundos',
        desc: 'Eleg\u00ed ChatGPT, Claude, Codex/Cursor o Antigravity, copi\u00e1 la URL de solo lectura y pegala una vez. Sin login de Battle.net ni OAuth.',
      },
      {
        src: '/assets/walkthrough/03-step2-house-and-context-es.png',
        title: 'Paso 2: Enlaz\u00e1 tu casa y personaje sin riesgo',
        desc: 'Tu IA identifica tu reino y facci\u00f3n con listar_mercados y cruza tus SavedVariables locales en solo lectura (o 4 datos por chat).',
      },
      {
        src: '/assets/walkthrough/04-step3-spot-real-deal-es.png',
        title: 'Paso 3: Valid\u00e1 ventas reales y franjas de 3h',
        desc: 'Abr\u00ed cualquier \u00edtem para comparar el precio de hoy contra el valor t\u00edpico de 7 d\u00edas, confirmar ventas reales tras el 5% del AH y ver los mejores horarios.',
      },
    ],
  },
};

const SECTOR_EN = {
  Hierbas: 'Herbs',
  Alquimia: 'Alchemy',
  'Telas e Hilos': 'Cloth & Thread',
  'Cuero y Pieles': 'Leather & Hides',
  Encantamiento: 'Enchanting',
  'Minerales y Metales': 'Ores & Metals',
  Bolsas: 'Bags',
  'Cocina y Recetas': 'Cooking & Recipes',
  'Equipo y Otros': 'Gear & Other',
};

function sectorLabel(sec) {
  if (state.lang === 'es') return sec;
  return SECTOR_EN[sec] || sec;
}

const CLIENT_SNIPPETS = {
  chatgpt: '1. Open chatgpt.com (desktop) -> Settings -> Apps & Connectors -> Advanced -> Developer Mode\n2. Add Custom Connector:\n   URL: https://wow.czai.dev/mcp\n   Auth: None (Public read-only MCP)',
  'claude-web': 'Connector URL: https://wow.czai.dev/mcp\nAuth: None (Works on Claude Web & Mobile, zero JSON required)',
  claude: '{\n  "mcpServers": {\n    "wow-forever-ah": {\n      "type": "http",\n      "url": "https://wow.czai.dev/mcp"\n    }\n  }\n}',
  codex: '{\n  "mcpServers": {\n    "wow-forever-ah": {\n      "url": "https://wow.czai.dev/mcp"\n    }\n  }\n}',
  antigravity: '{\n  "mcpServers": {\n    "wow-forever-ah": {\n      "serverUrl": "https://wow.czai.dev/mcp"\n    }\n  }\n}',
};

const SVG_NS = 'http://www.w3.org/2000/svg';

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

function svgEl(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
}

function makeChevronSvg(dir) {
  const svg = svgEl('svg', {
    width: '12',
    height: '12',
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': '2.4',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    'aria-hidden': 'true',
  });
  svg.appendChild(svgEl('path', { d: dir === 'up' ? 'm18 15-6-6-6 6' : 'm6 9 6 6 6-6' }));
  return svg;
}

function renderStrongList(listEl, items) {
  const nodes = (items || []).map(raw => {
    const li = document.createElement('li');
    const clean = String(raw || '');
    const m = clean.match(/^<strong>([^<]+)<\/strong>(.*)$/);
    if (m) {
      li.append(el('strong', '', m[1]), document.createTextNode(m[2]));
    } else {
      li.textContent = clean.replace(/<\/?strong>/g, '');
    }
    return li;
  });
  listEl.replaceChildren(...nodes);
}

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
const tabla = document.getElementById('tabla-mercado');
const tbody = document.getElementById('tabla-body');
const sortStatus = document.getElementById('sort-status');
const searchInput = document.getElementById('search-input');
const sectorSelect = document.getElementById('sector-select');
const marketSelect = document.getElementById('market-select');

function t() {
  return COPY[state.lang] || COPY.en;
}

function localeTag() {
  return state.lang === 'es' ? 'es-AR' : 'en-US';
}

function esc(str) {
  return String(str ?? '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[ch]));
}

function syncUrl() {
  const next = new URL(window.location.href);
  next.searchParams.set('lang', state.lang);
  next.searchParams.set('market', state.market);
  next.hash = state.view === 'guia' ? '#guia' : '';
  window.history.replaceState(null, '', next.pathname + next.search + next.hash);
}

function makeCoinSpan(valTxt, dotClass, unit) {
  const sp = el('span', 'coin');
  const dot = el('span', `dot ${dotClass}`);
  dot.setAttribute('aria-hidden', 'true');
  sp.append(document.createTextNode(String(valTxt)), dot, document.createTextNode(unit));
  return sp;
}

function moneyNode(cobres) {
  if (cobres == null || !Number.isFinite(Number(cobres))) return el('span', 'muted', '-');
  const n = Math.round(Number(cobres));
  const g = Math.floor(n / 10000);
  const s = Math.floor((n % 10000) / 100);
  const c = n % 100;
  const wrap = el('span', 'coin-wrap');
  if (g > 0) wrap.appendChild(makeCoinSpan(g.toLocaleString(localeTag()), 'dot-g', 'g'));
  if (s > 0 || g > 0) wrap.appendChild(makeCoinSpan(s, 'dot-s', 's'));
  wrap.appendChild(makeCoinSpan(c, 'dot-c', 'c'));
  return wrap;
}

function formatOroCompactoNode(cobres) {
  if (cobres == null || !Number.isFinite(Number(cobres))) return el('span', 'muted', '-');
  const oro = Math.round(Number(cobres) / 10000);
  const txt = oro >= 10000
    ? `${(oro / 1000).toLocaleString(localeTag(), { maximumFractionDigits: 1 })}k`
    : oro.toLocaleString(localeTag());
  const wrap = el('span', 'coin-wrap');
  wrap.appendChild(makeCoinSpan(txt, 'dot-g', 'g'));
  return wrap;
}

function deltaNode(val) {
  if (val == null || !Number.isFinite(Number(val))) return el('span', 'delta delta-flat', '-');
  const v = Number(val);
  const rounded = Math.round(v * 10) / 10;
  if (rounded > 0) {
    const sp = el('span', 'delta delta-up');
    sp.append(makeChevronSvg('up'), document.createTextNode(`+${rounded}%`));
    return sp;
  }
  if (rounded < 0) {
    const sp = el('span', 'delta delta-down');
    sp.append(makeChevronSvg('down'), document.createTextNode(`${rounded}%`));
    return sp;
  }
  return el('span', 'delta delta-flat', '0%');
}

function currentMarketLabel() {
  const found = state.markets.find(m => m.market_id === state.market);
  if (!found) return state.mercado?.estado?.realm_label || 'US PvP Alliance (House 110)';
  return state.lang === 'es' ? (found.label_es || found.realm_label) : (found.label_en || found.realm_label);
}

function renderMarketsSelect() {
  if (!state.markets.length) return;
  const opts = state.markets.map(m => {
    const label = state.lang === 'es' ? (m.label_es || m.realm_label) : (m.label_en || m.realm_label);
    const suffix = !m.enabled ? '' : (m.has_data ? '' : (state.lang === 'es' ? ' [En cola]' : ' [Queued]'));
    const opt = document.createElement('option');
    opt.value = m.market_id;
    opt.textContent = `${label}${suffix}`;
    if (!m.enabled) opt.disabled = true;
    return opt;
  });
  marketSelect.replaceChildren(...opts);
  marketSelect.value = state.market;
}

function applyLanguageStatic() {
  const c = t();
  document.documentElement.lang = state.lang;
  document.title = c.pageTitle;
  document.getElementById('lang-label').textContent = state.lang === 'en' ? 'EN | ES' : 'ES | EN';

  document.getElementById('nav-market-desk').textContent = c.navMarket;
  document.getElementById('nav-guia-desk').textContent = c.navGuia;
  document.getElementById('nav-market-mob').textContent = c.navMarket;
  document.getElementById('nav-guia-mob').textContent = c.navGuia;

  document.getElementById('hero-title').textContent = c.heroTitle(currentMarketLabel());
  document.getElementById('hero-sub').textContent = c.heroSub;
  document.getElementById('lbl-kpi-pub').textContent = c.kpiPub;
  document.getElementById('sub-kpi-pub').textContent = c.kpiPubSub;
  document.getElementById('lbl-kpi-items').textContent = c.kpiItems;
  document.getElementById('sub-kpi-items').textContent = c.kpiItemsSub;
  document.getElementById('lbl-kpi-oro').textContent = c.kpiOro;
  document.getElementById('lbl-kpi-senales').textContent = c.kpiSenales;

  searchInput.placeholder = c.searchPh;
  if (sectorSelect.options[0]) sectorSelect.options[0].textContent = c.allCats;
  document.getElementById('radar-title').textContent = c.radarTitle;
  document.getElementById('tab-valles-lbl').textContent = c.tabs.valles;
  document.getElementById('tab-picos-lbl').textContent = c.tabs.picos;
  document.getElementById('tab-resets-lbl').textContent = c.tabs.resets;
  document.getElementById('tab-volumen-lbl').textContent = c.tabs.volumen;
  document.getElementById('tab-craft-lbl').textContent = c.tabs.craft;

  const liqSel = document.getElementById('liq-select');
  if (liqSel && c.liqOpts) [...liqSel.options].forEach((o, i) => { if (c.liqOpts[i]) o.textContent = c.liqOpts[i]; });
  const grpSel = document.getElementById('group-select');
  if (grpSel && c.groupOpts) [...grpSel.options].forEach((o, i) => { if (c.groupOpts[i]) o.textContent = c.groupOpts[i]; });
  const cmpOpenBtn = document.getElementById('btn-open-compare');
  if (cmpOpenBtn) cmpOpenBtn.textContent = c.compareBtn(state.compareIds.length);
  const fltBtn = document.getElementById('btn-toggle-filters');
  if (fltBtn) fltBtn.textContent = c.filtersBtn;

  document.getElementById('th-item').textContent = c.th.item;
  document.getElementById('th-sector').textContent = c.th.sector;
  document.getElementById('th-min').textContent = c.th.min;
  document.getElementById('th-med').textContent = c.th.med;
  document.getElementById('th-d24').textContent = c.th.d24;
  document.getElementById('th-d7').textContent = c.th.d7;
  document.getElementById('th-vta').textContent = c.th.vta;
  document.getElementById('th-state').textContent = c.th.state;

  document.getElementById('chart-title').textContent = c.chartTitle;
  document.getElementById('chart-sub').textContent = c.chartSub;
  document.getElementById('scatter-title').textContent = c.scatterTitle;
  document.getElementById('scatter-sub').textContent = c.scatterSub;
  document.getElementById('movers-up-title').textContent = c.moversUpTitle;
  document.getElementById('movers-down-title').textContent = c.moversDownTitle;
  document.getElementById('sectors-title').textContent = c.sectorsTitle;
  document.getElementById('dlg-copy-wowah').textContent = c.copyWowah;
  document.getElementById('cmp-dlg-title').textContent = c.compareTitle;
  document.getElementById('cmp-dlg-sub').textContent = c.compareSub;
  document.getElementById('cmp-dlg-close').textContent = c.closeBtn;

  document.getElementById('guia-title').textContent = c.guiaTitle;
  document.getElementById('guia-sub').textContent = c.guiaSub;
  document.getElementById('g-how-title').textContent = c.gHowTitle;
  renderStrongList(document.getElementById('g-how-list'), c.gHowItems);
  document.getElementById('g-mcp-title').textContent = c.gMcpTitle;
  document.getElementById('g-mcp-sub').textContent = c.gMcpSub;
  document.getElementById('g-local-title').textContent = c.gLocalTitle;
  document.getElementById('g-local-sub').textContent = c.gLocalSub;
  document.getElementById('g-ax-title').textContent = c.gAxTitle;
  renderStrongList(document.getElementById('g-ax-list'), c.gAxItems);
  const demoVideoLink = document.getElementById('g-demo-video-link');
  if (demoVideoLink) demoVideoLink.textContent = c.gDemoVideoLink;
  document.getElementById('btn-copy-client').textContent = c.copyBtn;
  document.getElementById('btn-copy-prompt').textContent = c.copyBtn;
  document.getElementById('dlg-close').textContent = c.closeBtn;
  document.getElementById('local-prompt-code').textContent = c.localPrompt;
  document.getElementById('g-tos-title').textContent = c.gTosTitle;
  document.getElementById('g-tos-body').textContent = c.gTosBody;
  document.getElementById('g-noinstall-title').textContent = c.gNoinstallTitle;
  document.getElementById('g-noinstall-body').textContent = c.gNoinstallBody;
  document.getElementById('power-mode-summary').textContent = c.powerModeSummary;
  document.getElementById('power-mode-body').textContent = c.powerModeBody;
  document.getElementById('footer-api').textContent = c.footerApi;
  document.getElementById('footer-ret').textContent = c.footerRet;
  document.getElementById('wt-dlg-close').textContent = c.closeBtn;

  renderWalkthrough();
  renderClientSnippet();
  renderMarketsSelect();
}

function renderWalkthrough() {
  const c = t();
  document.getElementById('wt-title').textContent = c.wtTitle;
  document.getElementById('wt-sub').textContent = c.wtSub;
  const grid = document.getElementById('wt-grid');
  if (!grid) return;
  const cards = (c.wtSteps || []).map(step => {
    const art = el('article', 'panel wt-card');
    const h3 = el('h3', '', step.title);
    const p = el('p', '', step.desc);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'wt-img-btn';
    btn.setAttribute('aria-label', step.title);
    const img = document.createElement('img');
    img.className = 'wt-img';
    img.src = step.src;
    img.alt = step.title;
    img.loading = 'lazy';
    btn.appendChild(img);
    btn.addEventListener('click', () => {
      const dlg = document.getElementById('walkthrough-dialog');
      document.getElementById('wt-dlg-title').textContent = step.title;
      document.getElementById('wt-dlg-sub').textContent = step.desc;
      const dImg = document.getElementById('wt-dlg-img');
      dImg.src = step.src;
      dImg.alt = step.title;
      dlg.showModal();
    });
    art.append(h3, btn, p);
    return art;
  });
  grid.replaceChildren(...cards);
}

function renderClientSnippet() {
  const c = t();
  document.getElementById('client-note').textContent = c.clientNotes[state.client] || '';
  document.getElementById('mcp-client-code').textContent = CLIENT_SNIPPETS[state.client] || '';
}

function switchView(viewName) {
  state.view = viewName === 'guia' ? 'guia' : 'market';
  document.getElementById('view-market').hidden = state.view !== 'market';
  document.getElementById('view-guia').hidden = state.view !== 'guia';
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.classList.toggle('is-active', btn.dataset.view === state.view);
  });
  syncUrl();
}

function renderMarketChart(serie) {
  const c = t();
  renderDailyActivityChart(
    document.getElementById('market-chart'),
    document.getElementById('market-chart-tip'),
    serie,
    c
  );
}

function moneyText(cobres) {
  if (cobres == null || !Number.isFinite(Number(cobres))) return '-';
  const n = Math.round(Number(cobres));
  const neg = n < 0 ? '-' : '';
  const abs = Math.abs(n);
  const g = Math.floor(abs / 10000);
  const s = Math.floor((abs % 10000) / 100);
  const cc = abs % 100;
  return `${neg}${g ? `${g}g ` : ''}${s || g ? `${s}s ` : ''}${cc}c`;
}

function updateCompareButton() {
  const btn = document.getElementById('btn-open-compare');
  if (!btn) return;
  btn.textContent = t().compareBtn(state.compareIds.length);
  btn.disabled = state.compareIds.length < 2;
}

function toggleCompareItem(itemId) {
  const id = Number(itemId);
  const idx = state.compareIds.indexOf(id);
  if (idx >= 0) state.compareIds.splice(idx, 1);
  else if (state.compareIds.length < 4) state.compareIds.push(id);
  updateCompareButton();
  tbody.querySelectorAll('.cmp-btn').forEach(b => {
    const sel = state.compareIds.includes(Number(b.dataset.itemId));
    b.classList.toggle('is-selected', sel);
    b.textContent = sel ? '-' : '+';
    b.setAttribute('aria-pressed', sel ? 'true' : 'false');
  });
}

function renderRows(items) {
  const c = t();
  const filtered = (items || []).filter(it => (Number(it.ventas_24h || 0) >= state.minLiq));
  if (!filtered.length) {
    const emptyMsg = (state.mercado?.kpis?.items || 0) === 0 ? c.noDataYet : c.emptyRows;
    const tr = document.createElement('tr');
    const td = el('td', 'empty-cell', emptyMsg);
    td.colSpan = 10;
    tr.appendChild(td);
    tbody.replaceChildren(tr);
    return;
  }

  let listToRender = filtered;
  if (state.groupBy === 'sector') {
    listToRender = [...filtered].sort((a, b) => collator.compare(sectorLabel(a.sector), sectorLabel(b.sector)));
  }

  const outRows = [];
  let lastSec = null;
  const sparkMap = state.mercado?.sparklines || {};
  for (const it of listToRender) {
    const secName = sectorLabel(it.sector);
    if (state.groupBy === 'sector' && secName !== lastSec) {
      lastSec = secName;
      const gtr = document.createElement('tr');
      gtr.className = 'group-row';
      const gtd = el('td', '', secName);
      gtd.colSpan = 10;
      gtr.appendChild(gtd);
      outRows.push(gtr);
    }

    const sigKey = it.senal || 'ESTABLE';
    const ui = c.signals[sigKey] || { label: sigKey, title: '' };
    const v24 = (it.ventas_24h ?? 0).toLocaleString(localeTag());
    const tr = document.createElement('tr');

    const th = document.createElement('th');
    th.scope = 'row';
    th.dataset.value = it.nombre;
    const btn = el('button', 'item-btn', it.nombre);
    btn.type = 'button';
    btn.dataset.itemId = String(it.item_id);
    const mobPill = el('span', `sig-pill sig-${sigKey} mob-only`, ui.label);
    mobPill.title = ui.title;
    th.append(btn, mobPill);

    const tdSec = el('td', '', it.profesion ? `${secName} (${it.profesion})` : secName);
    tdSec.dataset.value = secName;

    const tdMin = el('td', 'num-col');
    tdMin.dataset.value = String(it.precio_min ?? 0);
    tdMin.appendChild(moneyNode(it.precio_min));

    const tdMed = el('td', 'num-col');
    if (it.margen_neto != null) {
      tdMed.dataset.value = String(it.margen_neto);
      tdMed.append(document.createTextNode('+'), moneyNode(it.margen_neto));
    } else {
      tdMed.dataset.value = String(it.precio_med_7d ?? 0);
      tdMed.appendChild(moneyNode(it.precio_med_7d));
    }

    const tdD24 = el('td', 'num-col');
    tdD24.dataset.value = String(it.delta_24h ?? 0);
    tdD24.appendChild(deltaNode(it.delta_24h));

    const tdD7 = el('td', 'num-col');
    const d7Val = it.margen_pct != null ? it.margen_pct : it.delta_7d;
    tdD7.dataset.value = String(d7Val ?? 0);
    tdD7.appendChild(deltaNode(d7Val));

    const tdVta = el('td', 'num-col mono-num', `${it.ventas_4h ?? 0} / ${v24}`);
    tdVta.dataset.value = String(it.ventas_24h ?? 0);

    const tdSpark = el('td', 'spark-cell');
    tdSpark.appendChild(renderSparkline(sparkMap[String(it.item_id)]));

    const tdSig = document.createElement('td');
    const deskPill = el('span', `sig-pill sig-${sigKey}`, ui.label);
    deskPill.title = ui.title;
    tdSig.appendChild(deskPill);

    const tdCmp = document.createElement('td');
    const cmpBtn = el('button', 'cmp-btn', state.compareIds.includes(Number(it.item_id)) ? '-' : '+');
    cmpBtn.type = 'button';
    cmpBtn.dataset.itemId = String(it.item_id);
    cmpBtn.setAttribute('aria-label', `${c.compareBtn(0).replace(/\s*\(\d+\)/, '')}: ${it.nombre}`);
    cmpBtn.setAttribute('aria-pressed', state.compareIds.includes(Number(it.item_id)) ? 'true' : 'false');
    if (state.compareIds.includes(Number(it.item_id))) cmpBtn.classList.add('is-selected');
    tdCmp.appendChild(cmpBtn);

    const tdMob2 = el('td', 'mob-line2');
    tdMob2.setAttribute('aria-hidden', 'true');
    const mobPrices = document.createElement('span');
    mobPrices.append(
      document.createTextNode(`${c.th.min} `),
      moneyNode(it.precio_min),
      document.createTextNode(` \u00b7 ${it.margen_neto != null ? c.craftProfitLbl : c.th.med} `),
      moneyNode(it.margen_neto != null ? it.margen_neto : it.precio_med_7d)
    );
    tdMob2.append(mobPrices, deltaNode(d7Val));

    const tdMob3 = el('td', 'mob-line3');
    tdMob3.setAttribute('aria-hidden', 'true');
    tdMob3.append(el('span', '', secName), el('span', 'mono-num', `${c.th.vta}: ${it.ventas_4h ?? 0} / ${v24}`));

    tr.append(th, tdSec, tdMin, tdMed, tdD24, tdD7, tdVta, tdSpark, tdSig, tdCmp, tdMob2, tdMob3);
    outRows.push(tr);
  }
  tbody.replaceChildren(...outRows);
}

function sortRows(rows, index, type, direction) {
  const factor = direction === 'ascending' ? 1 : -1;
  const val = row => row.cells[index]?.dataset.value ?? row.cells[index]?.textContent.trim() ?? '';
  return rows.sort((a, b) => {
    const va = val(a), vb = val(b);
    return factor * (type === 'number' ? Number(va) - Number(vb) : collator.compare(va, vb));
  });
}

function sortBy(button) {
  const th = button.closest('th');
  if (!th || !tbody.rows.length || tbody.rows[0].cells.length < 2) return;
  const direction = th.getAttribute('aria-sort') === 'ascending' ? 'descending' : 'ascending';
  for (const header of tabla.tHead.rows[0].cells) header.removeAttribute('aria-sort');
  th.setAttribute('aria-sort', direction);
  const rows = sortRows([...tbody.rows], th.cellIndex, th.dataset.type || 'text', direction);
  for (const row of rows) {
    if (typeof tbody.moveBefore === 'function') tbody.moveBefore(row, null);
    else tbody.appendChild(row);
  }
  sortStatus.textContent = `${button.textContent.trim()}, ${direction}, ${rows.length}`;
}

tabla.addEventListener('command', event => {
  if (event.command === '--sort') sortBy(event.source);
});
if (!('commandForElement' in HTMLButtonElement.prototype)) {
  for (const button of tabla.tHead.querySelectorAll('button[command="--sort"]')) {
    button.addEventListener('click', () => sortBy(button));
  }
}

async function actualizarVista() {
  const c = t();
  const descEl = document.getElementById('radar-desc');
  if (state.q || state.sector) {
    descEl.textContent = c.filteredDesc;
    const params = new URLSearchParams({ market: state.market, limite: '60' });
    if (state.q) params.set('q', state.q);
    if (state.sector) params.set('sector', state.sector);
    const res = await fetch(`/api/buscar?${params.toString()}`);
    const data = await res.json();
    renderRows(data.items || []);
    return;
  }
  if (state.tab === 'craft') {
    descEl.textContent = c.tabDescs.craft;
    if (!state.craftMargins || state.craftMargins.market_id !== state.market) {
      const res = await fetch(`/api/craft-margins?market=${encodeURIComponent(state.market)}&limite=40`);
      if (res.ok) state.craftMargins = await res.json();
    }
    const items = state.craftMargins?.items || [];
    const cntEl = document.getElementById('cnt-craft');
    if (cntEl) cntEl.textContent = String(items.length);
    renderRows(items);
    return;
  }
  const m = state.mercado;
  if (state.tab === 'valles' && m?.kpis?.valles_count > (m?.valles || []).length) {
    descEl.textContent = c.topOf((m.valles || []).length, m.kpis.valles_count);
  } else {
    descEl.textContent = c.tabDescs[state.tab] || '';
  }
  if (!m) return;
  const map = {
    valles: m.valles,
    picos: m.picos,
    resets: m.resets_falsos,
    volumen: m.top_volumen,
  };
  renderRows(map[state.tab] || []);
}

function shiftTramoBounds(tramo, tzOverride) {
  const m = String(tramo || '').match(/^(\d{1,2})-(\d{1,2})$/);
  if (!m) return null;
  const tz = tzOverride !== undefined ? Number(tzOverride) : (-new Date().getTimezoneOffset() / 60);
  const delta = Math.round(tz - (-3));
  const h1 = ((Number(m[1]) + delta) % 24 + 24) % 24;
  const h2 = ((Number(m[2]) + delta) % 24 + 24) % 24;
  return [String(h1).padStart(2, '0'), String(h2).padStart(2, '0')];
}

function formatTramoLabel(tramo, tzOverride, compact = false) {
  const b = shiftTramoBounds(tramo, tzOverride);
  if (!b) return tramo || '-';
  if (compact) return `${b[0]}-${b[1]}`;
  return `${b[0]}:00-${b[1]}:00 (Local)`;
}

async function abrirFicha(itemId, dias = state.itemDays) {
  state.itemIdOpen = itemId;
  state.itemDays = dias;
  const c = t();
  const dlg = document.getElementById('item-dialog');
  const title = document.getElementById('dlg-item-title');
  const sigHost = document.getElementById('dlg-item-sig');
  const sub = document.getElementById('dlg-item-sub');
  const body = document.getElementById('dlg-body');
  const wh = document.getElementById('dlg-wowhead');
  const copyBtn = document.getElementById('dlg-copy-wowah');
  title.textContent = c.dlgLoading;
  sigHost.replaceChildren();
  body.replaceChildren(el('p', 'muted', c.dlgHistLoading));
  if (copyBtn) {
    copyBtn.textContent = c.copyWowah;
    copyBtn.disabled = true;
  }
  if (!dlg.open) dlg.showModal();

  try {
    const res = await fetch(`/api/item/${itemId}?market=${encodeURIComponent(state.market)}&dias=${dias}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const it = await res.json();
    state.currentWowahPayload = it.wowah_chart_payload || '';
    if (copyBtn) copyBtn.disabled = !state.currentWowahPayload;

    title.textContent = `${it.nombre} (#${it.item_id})`;
    const sigKey = it.reset_falso ? 'RESET_FALSO' : (it.senal || 'ESTABLE');
    const sigUi = c.signals[sigKey] || { label: sigKey, title: '' };
    const pill = el('span', `sig-pill sig-${sigKey}`, sigUi.label);
    pill.title = sigUi.title;
    sigHost.replaceChildren(pill);
    sub.textContent = `${sectorLabel(it.sector)} · ${c.dlgPublished}: ${it.publicadas}`;
    wh.href = typeof it.wowhead_url === 'string' && it.wowhead_url.startsWith('https://www.wowhead.com/')
      ? it.wowhead_url
      : `https://www.wowhead.com/forever/item=${encodeURIComponent(itemId)}`;

    const frag = [];
    if (it.reset_falso) frag.push(el('div', 'warn-banner', c.dlgWarnReset));

    const makeCard = (lbl, valNode, hintText = '') => {
      const box = el('div', 'detail-card');
      box.append(el('span', 'kpi-label', lbl), valNode);
      if (hintText) box.appendChild(el('span', 'kpi-hint', hintText));
      return box;
    };
    const makeRow = (lbl, valNode) => {
      const r = el('div', 'detail-row');
      r.append(el('span', 'detail-row-lbl', lbl), valNode);
      return r;
    };

    const stMin = document.createElement('strong');
    stMin.appendChild(moneyNode(it.precio_min));
    const stMed = document.createElement('strong');
    stMed.appendChild(moneyNode(it.precio_med_7d));

    const primaryGrid = el('div', 'detail-primary');
    primaryGrid.append(
      makeCard(c.dlgMin, stMin, c.dlgMinHint),
      makeCard(c.dlgMed, stMed, c.dlgMedHint),
      makeCard(
        c.dlgSales,
        el('strong', 'mono-num', String(it.ventas_24h ?? 0)),
        c.dlgSalesSub(it.ventas_4h ?? 0)
      )
    );
    frag.push(primaryGrid);

    // Interactive Price + Sales History Chart with 7d/14d/30d window selector
    const winBar = el('div', 'win-bar');
    const winTip = el('div', 'chart-tooltip muted', '');
    const winTabs = el('div', 'win-tabs');
    for (const dOpt of [7, 14, 30]) {
      const wb = el('button', `win-tab${dias === dOpt ? ' is-active' : ''}`, `${dOpt}d`);
      wb.type = 'button';
      wb.addEventListener('click', () => abrirFicha(itemId, dOpt));
      winTabs.appendChild(wb);
    }
    winBar.append(winTip, winTabs);
    const histChartHost = el('div', 'svg-wrap');
    renderItemHistoryChart(histChartHost, winTip, it.historia || [], it.precio_med_7d, c, moneyText);
    frag.push(winBar, histChartHost);

    const winRows = el('div', 'detail-rows');
    winRows.append(
      makeRow(c.dlgBuyLbl, el('span', 'detail-row-val', formatTramoLabel(it.mejor_compra_bloque))),
      makeRow(c.dlgSellLbl, el('span', 'detail-row-val', formatTramoLabel(it.mejor_venta_bloque)))
    );

    const wkVal1 = el('span', 'detail-row-val');
    wkVal1.appendChild(moneyNode(it.sem4d_med));
    const wkVal2 = el('span', 'detail-row-val');
    wkVal2.appendChild(moneyNode(it.fin3d_med));
    const wkRows = el('div', 'detail-rows');
    wkRows.append(makeRow(c.dlgWeekdayLbl, wkVal1), makeRow(c.dlgWeekendLbl, wkVal2));

    const secondaryGrid = el('div', 'detail-secondary');
    secondaryGrid.append(
      makeCard(c.dlgWindows, winRows),
      makeCard(c.dlgWeek, wkRows)
    );
    frag.push(secondaryGrid);

    if (it.craft_info) {
      const ci = it.craft_info;
      const cBox = el('div', 'craft-box');
      const cHead = el('div', 'craft-head');
      cHead.append(
        el('strong', '', `${c.craftBreakTitle}: ${ci.receta} (${ci.profesion})`),
        el('span', `sig-pill ${ci.margen_neto > 0 ? 'sig-VALLE' : 'sig-RESET_FALSO'}`, `${ci.margen_neto > 0 ? '+' : ''}${moneyText(ci.margen_neto)}`)
      );
      const cMats = el('div', 'craft-mats');
      for (const mat of ci.materiales || []) {
        const mr = el('div', 'craft-mat-row');
        mr.append(
          el('span', '', `${mat.qty}x ${mat.nombre} (${mat.fuente})`),
          el('span', '', moneyText(mat.precio_unit * mat.qty))
        );
        cMats.appendChild(mr);
      }
      const cTot = el('div', 'craft-mat-row');
      cTot.append(
        el('strong', '', `${c.craftCostLbl}: ${moneyText(ci.costo_mats)}`),
        el('strong', '', `${c.craftNetLbl}: ${moneyText(ci.venta_neta)}`)
      );
      cMats.appendChild(cTot);
      cBox.append(cHead, cMats);
      frag.push(cBox);
    }

    const bloques = it.bloques_3h || [];
    if (bloques.length) {
      const blkWrap = document.createElement('div');
      blkWrap.appendChild(el('h3', '', c.dlgBlocksTitle));
      blkWrap.appendChild(el('p', 'blk-sub', c.dlgBlocksSub));
      const allEmpty = bloques.every(b => b.precio_min_med == null && Number(b.ventas_acum || 0) === 0);
      if (allEmpty) {
        blkWrap.appendChild(el('p', 'muted', c.dlgBlocksAccumulating));
      } else {
        const hm = el('div', 'heatmap-3h');
        for (const b of bloques) {
          const cell = el('div', 'hm-cell');
          if (it.mejor_compra_bloque && b.tramo === it.mejor_compra_bloque) cell.classList.add('is-buy');
          else if (it.mejor_venta_bloque && b.tramo === it.mejor_venta_bloque) cell.classList.add('is-sell');
          const pEl = el('div', 'hm-price');
          pEl.appendChild(moneyNode(b.precio_min_med));
          cell.append(
            el('div', 'hm-tramo', formatTramoLabel(b.tramo, undefined, true)),
            pEl,
            el('div', 'hm-sales', `${b.ventas_acum ?? 0} ${c.unitsShort}`)
          );
          hm.appendChild(cell);
        }
        blkWrap.appendChild(hm);

        const detTbl = el('details', 'power-mode');
        detTbl.appendChild(el('summary', '', c.rawTableSummary));
        const tblWrap = el('div', 'table-wrapper');
        const tbl = document.createElement('table');
        const thead = document.createElement('thead');
        const htr = document.createElement('tr');
        htr.append(el('th', '', c.dlgBlockCol), el('th', 'num-col', c.dlgBlockMin), el('th', 'num-col', c.dlgBlockSales));
        thead.appendChild(htr);
        const bBody = document.createElement('tbody');
        for (const b of bloques) {
          const btr = document.createElement('tr');
          if (it.mejor_compra_bloque && b.tramo === it.mejor_compra_bloque) btr.classList.add('blk-buy');
          else if (it.mejor_venta_bloque && b.tramo === it.mejor_venta_bloque) btr.classList.add('blk-sell');
          const tdM = el('td', 'num-col');
          tdM.appendChild(moneyNode(b.precio_min_med));
          btr.append(el('td', '', formatTramoLabel(b.tramo)), tdM, el('td', 'num-col mono-num', b.ventas_acum));
          bBody.appendChild(btr);
        }
        tbl.append(thead, bBody);
        tblWrap.appendChild(tbl);
        detTbl.appendChild(tblWrap);
        blkWrap.appendChild(detTbl);
      }
      frag.push(blkWrap);
    }
    body.replaceChildren(...frag);
  } catch (err) {
    title.textContent = `Item #${itemId}`;
    sub.textContent = '';
    body.replaceChildren(el('p', 'muted', err && err.message ? err.message : 'Error loading item'));
  }
}

async function abrirComparador() {
  if (state.compareIds.length < 2) return;
  const c = t();
  const dlg = document.getElementById('compare-dialog');
  const body = document.getElementById('cmp-dlg-body');
  body.replaceChildren(el('p', 'muted', c.dlgLoading));
  if (!dlg.open) dlg.showModal();

  try {
    const res = await fetch(`/api/compare?market=${encodeURIComponent(state.market)}&ids=${state.compareIds.join(',')}&dias=${state.compareDays}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();

    const winBar = el('div', 'win-bar');
    const winTabs = el('div', 'win-tabs');
    for (const dOpt of [7, 14, 30]) {
      const wb = el('button', `win-tab${state.compareDays === dOpt ? ' is-active' : ''}`, `${dOpt}d`);
      wb.type = 'button';
      wb.addEventListener('click', () => { state.compareDays = dOpt; abrirComparador(); });
      winTabs.appendChild(wb);
    }
    const modeTabs = el('div', 'win-tabs');
    for (const [mKey, mLbl] of [['pct', '%'], ['gold', 'Gold']]) {
      const mb = el('button', `win-tab${state.compareMode === mKey ? ' is-active' : ''}`, mLbl);
      mb.type = 'button';
      mb.addEventListener('click', () => { state.compareMode = mKey; abrirComparador(); });
      modeTabs.appendChild(mb);
    }
    winBar.append(winTabs, modeTabs);

    const chartHost = el('div', 'svg-wrap');
    const legendEl = el('div', 'chart-legend');
    const tipEl = el('div', 'chart-tooltip muted', '');
    renderCompareChart(chartHost, tipEl, legendEl, data.items || [], state.compareMode, c, moneyText);
    body.replaceChildren(winBar, chartHost, legendEl, tipEl);
  } catch (err) {
    body.replaceChildren(el('p', 'muted', err && err.message ? err.message : 'Error'));
  }
}

function renderMercadoData(data) {
  const c = t();
  state.mercado = data;
  const est = data.estado || {};
  const freshEl = document.getElementById('freshness-label');
  if (est.antiguedad_min != null) {
    freshEl.replaceChildren(
      el('span', 'fresh-desktop', c.freshUpdated(est.antiguedad_min)),
      el('span', 'fresh-mobile', `${est.antiguedad_min}m`)
    );
  } else {
    freshEl.textContent = c.freshUpToDate;
  }
  document.getElementById('hero-title').textContent = c.heroTitle(currentMarketLabel());
  document.getElementById('kpi-pub').textContent = (data.kpis?.publicaciones || 0).toLocaleString(localeTag());
  document.getElementById('kpi-items').textContent = (data.kpis?.items || 0).toLocaleString(localeTag());
  document.getElementById('kpi-oro').replaceChildren(formatOroCompactoNode(data.kpis?.oro_24h || 0));
  document.getElementById('kpi-oro-sub').textContent = c.kpiOroSub((data.kpis?.ventas_24h || 0).toLocaleString(localeTag()));
  document.getElementById('kpi-senales').textContent = `${data.kpis?.valles_count || 0}`;
  document.getElementById('kpi-senales-sub').textContent = c.kpiSenalesSub(data.kpis?.resets_count || 0);

  document.getElementById('cnt-valles').textContent = (data.valles || []).length;
  document.getElementById('cnt-picos').textContent = (data.picos || []).length;
  document.getElementById('cnt-resets').textContent = (data.resets_falsos || []).length;
  document.getElementById('cnt-volumen').textContent = (data.top_volumen || []).length;

  const secOpts = [el('option', '', c.allCats)];
  secOpts[0].value = '';
  for (const s of data.sectores || []) {
    const opt = document.createElement('option');
    opt.value = s.sector;
    opt.textContent = `${sectorLabel(s.sector)} (${s.items})`;
    secOpts.push(opt);
  }
  sectorSelect.replaceChildren(...secOpts);
  state.sector = '';
  renderMarketChart(data.serie_indice || []);
  renderScatterChart(
    document.getElementById('scatter-chart'),
    document.getElementById('scatter-chart-tip'),
    document.getElementById('scatter-legend'),
    data.scatter || [],
    {
      ...c,
      sigValle: c.signals.VALLE.label,
      sigPico: c.signals.PICO.label,
      sigEstable: c.signals.ESTABLE.label,
    },
    abrirFicha
  );
  renderMoversAndSectors({
    upEl: document.getElementById('movers-up-list'),
    downEl: document.getElementById('movers-down-list'),
    secEl: document.getElementById('sectors-bars'),
    moversUp: data.movers_up || [],
    moversDown: data.movers_down || [],
    sectores: data.sectores || [],
    labels: c,
    sectorLabelFn: sectorLabel,
    moneyNodeFn: moneyNode,
    deltaNodeFn: deltaNode,
    onItemClick: abrirFicha,
  });
  actualizarVista();
  if (!state.craftMargins || state.craftMargins.market_id !== state.market) {
    fetch(`/api/craft-margins?market=${encodeURIComponent(state.market)}&limite=40`)
      .then(r => (r.ok ? r.json() : null))
      .then(cm => {
        if (!cm || cm.market_id !== state.market) return;
        state.craftMargins = cm;
        const cntEl = document.getElementById('cnt-craft');
        if (cntEl) cntEl.textContent = String((cm.items || []).length);
      })
      .catch(() => {});
  }
}

let marketAbort = null;
async function loadMarket(marketId) {
  if (marketAbort) marketAbort.abort();
  marketAbort = new AbortController();
  state.market = marketId;
  syncUrl();
  const mainEl = document.getElementById('view-market');
  mainEl.setAttribute('aria-busy', 'true');
  try {
    const res = await fetch(`/api/mercado?market=${encodeURIComponent(state.market)}`, { signal: marketAbort.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    renderMercadoData(data);
  } finally {
    mainEl.removeAttribute('aria-busy');
  }
}

tbody.addEventListener('click', ev => {
  const cmpBtn = ev.target.closest('.cmp-btn');
  if (cmpBtn) {
    toggleCompareItem(cmpBtn.dataset.itemId);
    return;
  }
  const btn = ev.target.closest('.item-btn');
  if (btn) abrirFicha(btn.dataset.itemId);
});

document.querySelectorAll('.tab:not(.client-tab)').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab:not(.client-tab)').forEach(b => {
      b.classList.remove('is-active');
      b.setAttribute('aria-selected', 'false');
    });
    btn.classList.add('is-active');
    btn.setAttribute('aria-selected', 'true');
    state.tab = btn.dataset.tab;
    state.q = '';
    searchInput.value = '';
    actualizarVista();
  });
});

document.querySelectorAll('.client-tab').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.client-tab').forEach(b => {
      b.classList.remove('is-active');
      b.setAttribute('aria-selected', 'false');
    });
    btn.classList.add('is-active');
    btn.setAttribute('aria-selected', 'true');
    state.client = btn.dataset.client;
    renderClientSnippet();
  });
});

document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.addEventListener('click', () => switchView(btn.dataset.view));
});
document.getElementById('brand-home').addEventListener('click', ev => {
  ev.preventDefault();
  switchView('market');
});

let searchTimer = null;
searchInput.addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    state.q = searchInput.value.trim();
    actualizarVista();
  }, 180);
});
sectorSelect.addEventListener('change', () => {
  state.sector = sectorSelect.value;
  actualizarVista();
  if (!state.craftMargins || state.craftMargins.market_id !== state.market) {
    fetch(`/api/craft-margins?market=${encodeURIComponent(state.market)}&limite=40`)
      .then(r => (r.ok ? r.json() : null))
      .then(cm => {
        if (!cm || cm.market_id !== state.market) return;
        state.craftMargins = cm;
        const cntEl = document.getElementById('cnt-craft');
        if (cntEl) cntEl.textContent = String((cm.items || []).length);
      })
      .catch(() => {});
  }
});
document.getElementById('liq-select')?.addEventListener('change', ev => {
  state.minLiq = Number(ev.target.value || 0);
  actualizarVista();
  if (!state.craftMargins || state.craftMargins.market_id !== state.market) {
    fetch(`/api/craft-margins?market=${encodeURIComponent(state.market)}&limite=40`)
      .then(r => (r.ok ? r.json() : null))
      .then(cm => {
        if (!cm || cm.market_id !== state.market) return;
        state.craftMargins = cm;
        const cntEl = document.getElementById('cnt-craft');
        if (cntEl) cntEl.textContent = String((cm.items || []).length);
      })
      .catch(() => {});
  }
});
document.getElementById('group-select')?.addEventListener('change', ev => {
  state.groupBy = ev.target.value || 'flat';
  actualizarVista();
  if (!state.craftMargins || state.craftMargins.market_id !== state.market) {
    fetch(`/api/craft-margins?market=${encodeURIComponent(state.market)}&limite=40`)
      .then(r => (r.ok ? r.json() : null))
      .then(cm => {
        if (!cm || cm.market_id !== state.market) return;
        state.craftMargins = cm;
        const cntEl = document.getElementById('cnt-craft');
        if (cntEl) cntEl.textContent = String((cm.items || []).length);
      })
      .catch(() => {});
  }
});
document.getElementById('btn-toggle-filters')?.addEventListener('click', ev => {
  const extra = document.getElementById('toolbar-extra');
  if (!extra) return;
  const open = extra.classList.toggle('is-open');
  ev.currentTarget.setAttribute('aria-expanded', open ? 'true' : 'false');
});
document.getElementById('btn-open-compare')?.addEventListener('click', () => abrirComparador());
document.getElementById('dlg-copy-wowah')?.addEventListener('click', async () => {
  if (!state.currentWowahPayload) return;
  await navigator.clipboard.writeText(state.currentWowahPayload);
  document.getElementById('dlg-copy-wowah').textContent = t().copiedWowah;
});
document.getElementById('cmp-dlg-close')?.addEventListener('click', () => document.getElementById('compare-dialog').close());
marketSelect.addEventListener('change', () => {
  loadMarket(marketSelect.value).catch(() => {});
});

document.getElementById('btn-lang').addEventListener('click', () => {
  state.lang = state.lang === 'en' ? 'es' : 'en';
  try { localStorage.setItem('wow-lang', state.lang); } catch {}
  syncUrl();
  applyLanguageStatic();
  if (state.mercado) renderMercadoData(state.mercado);
});

document.getElementById('btn-copy-client').addEventListener('click', async () => {
  await navigator.clipboard.writeText(document.getElementById('mcp-client-code').textContent);
  document.getElementById('guide-copy-status').textContent = t().copied;
});
document.getElementById('btn-copy-prompt').addEventListener('click', async () => {
  await navigator.clipboard.writeText(document.getElementById('local-prompt-code').textContent);
  document.getElementById('prompt-copy-status').textContent = t().copied;
});

document.getElementById('dlg-close').addEventListener('click', () => document.getElementById('item-dialog').close());
document.getElementById('wt-dlg-close').addEventListener('click', () => document.getElementById('walkthrough-dialog').close());
if (!('closedBy' in HTMLDialogElement.prototype)) {
  ['item-dialog', 'walkthrough-dialog'].forEach(id => {
    const dlg = document.getElementById(id);
    if (!dlg) return;
    dlg.addEventListener('click', ev => {
      if (ev.target !== dlg) return;
      const r = dlg.getBoundingClientRect();
      const inside = r.top <= ev.clientY && ev.clientY <= r.top + r.height && r.left <= ev.clientX && ev.clientX <= r.left + r.width;
      if (!inside) dlg.close();
    });
  });
}
document.getElementById('btn-theme').addEventListener('click', () => {
  const root = document.documentElement;
  const cur = root.getAttribute('data-theme');
  const next = cur === 'light' ? 'dark' : 'light';
  root.setAttribute('data-theme', next);
  try { localStorage.setItem('wow-theme', next); } catch {}
});

async function init() {
  try {
    const mRes = await fetch('/api/markets');
    if (mRes.ok) {
      const mData = await mRes.json();
      state.markets = mData.markets || [];
      const valid = state.markets.find(m => m.market_id === state.market && m.enabled);
      if (!valid) state.market = mData.default_market_id || 'forever-us-alliance-110';
    }
  } catch {}
  applyLanguageStatic();
  switchView(state.view);
  await loadMarket(state.market);
}

init().catch(err => {
  const tr = document.createElement('tr');
  const td = el('td', 'empty-cell', `Error: ${err && err.message ? err.message : err}`);
  td.colSpan = 8;
  tr.appendChild(td);
  tbody.replaceChildren(tr);
});
