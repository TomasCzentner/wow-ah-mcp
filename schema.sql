-- Esquema Cloudflare D1 Multi-AH para wow.czai.dev (datos agregados de subasta, <= 30 dias, cero PII).
-- Nota D1: sin BEGIN/COMMIT explicitos en archivos ejecutados por wrangler d1 execute.

CREATE TABLE IF NOT EXISTS markets (
  market_id TEXT PRIMARY KEY,
  region TEXT NOT NULL,
  ruleset INTEGER NOT NULL,
  faction TEXT NOT NULL,
  realm_label TEXT NOT NULL,
  house_id INTEGER NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1,
  publicaciones INTEGER NOT NULL DEFAULT 0,
  items_activos INTEGER NOT NULL DEFAULT 0,
  ultima_foto_t INTEGER NOT NULL DEFAULT 0,
  ultima_hora_iso TEXT,
  updated_at INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS item_catalogo (
  item_id INTEGER PRIMARY KEY,
  nombre TEXT NOT NULL,
  sector TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS meta_estado (
  market_id TEXT NOT NULL DEFAULT 'forever-us-alliance-110',
  clave TEXT NOT NULL,
  valor TEXT NOT NULL,
  PRIMARY KEY (market_id, clave)
);

CREATE TABLE IF NOT EXISTS items_mercado (
  market_id TEXT NOT NULL DEFAULT 'forever-us-alliance-110',
  item_id INTEGER NOT NULL,
  nombre TEXT NOT NULL,
  sector TEXT NOT NULL,
  precio_min INTEGER NOT NULL,
  precio_med_7d INTEGER,
  delta_24h REAL,
  delta_7d REAL,
  publicadas INTEGER NOT NULL,
  ventas_24h INTEGER NOT NULL,
  vencidas_24h INTEGER NOT NULL,
  oro_24h INTEGER NOT NULL,
  ventas_4h INTEGER NOT NULL,
  reset_falso INTEGER NOT NULL DEFAULT 0,
  senal TEXT NOT NULL,
  mejor_compra_bloque TEXT,
  mejor_venta_bloque TEXT,
  sem4d_med INTEGER,
  fin3d_med INTEGER,
  actualizado_t INTEGER NOT NULL,
  PRIMARY KEY (market_id, item_id)
);

CREATE TABLE IF NOT EXISTS item_historia_dia (
  market_id TEXT NOT NULL DEFAULT 'forever-us-alliance-110',
  item_id INTEGER NOT NULL,
  dia TEXT NOT NULL,
  normal INTEGER,
  minimo INTEGER,
  maximo_min INTEGER,
  apertura INTEGER,
  cierre INTEGER,
  publicadas INTEGER,
  ventas INTEGER,
  vencidas INTEGER,
  oro_ventas INTEGER,
  bloques_min TEXT,
  bloques_ventas TEXT,
  PRIMARY KEY (market_id, item_id, dia)
);

CREATE TABLE IF NOT EXISTS mercado_resumen_dia (
  market_id TEXT NOT NULL DEFAULT 'forever-us-alliance-110',
  dia TEXT NOT NULL,
  indice REAL,
  publicaciones INTEGER,
  ventas_totales INTEGER,
  oro_total INTEGER,
  fotos INTEGER,
  PRIMARY KEY (market_id, dia)
);

CREATE INDEX IF NOT EXISTS idx_items_nombre ON items_mercado(market_id, nombre);
CREATE INDEX IF NOT EXISTS idx_items_sector ON items_mercado(market_id, sector);
CREATE INDEX IF NOT EXISTS idx_items_senal ON items_mercado(market_id, senal);
CREATE INDEX IF NOT EXISTS idx_items_oro ON items_mercado(market_id, oro_24h DESC);
CREATE INDEX IF NOT EXISTS idx_hist_dia ON item_historia_dia(market_id, dia);

CREATE TABLE IF NOT EXISTS feedback_reportes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  creado_t INTEGER NOT NULL,
  tipo TEXT NOT NULL,
  titulo TEXT NOT NULL,
  descripcion TEXT NOT NULL,
  contexto TEXT,
  cliente_ia TEXT,
  contacto TEXT,
  ip_hash TEXT NOT NULL,
  estado TEXT NOT NULL DEFAULT 'nuevo',
  github_issue_num INTEGER,
  github_issue_url TEXT
);

CREATE INDEX IF NOT EXISTS idx_feedback_ip_t ON feedback_reportes(ip_hash, creado_t);
CREATE INDEX IF NOT EXISTS idx_feedback_estado ON feedback_reportes(estado, creado_t DESC);

CREATE TABLE IF NOT EXISTS mcp_uso (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  t INTEGER NOT NULL,
  evento TEXT NOT NULL,
  tool TEXT,
  client_name TEXT,
  client_version TEXT,
  ip_hash TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_mcp_uso_t ON mcp_uso(t DESC);
CREATE INDEX IF NOT EXISTS idx_mcp_uso_ip ON mcp_uso(ip_hash, t DESC);

CREATE TABLE IF NOT EXISTS telemetria_diaria (
  dia TEXT NOT NULL,
  ruta TEXT NOT NULL,
  actor TEXT NOT NULL,
  hits INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (dia, ruta, actor)
);

CREATE INDEX IF NOT EXISTS idx_telemetria_dia ON telemetria_diaria(dia DESC);
