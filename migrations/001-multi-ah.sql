-- Migracion 001: Multi-AH retrocompatible (sin BEGIN/COMMIT por regla D1 wrangler --file).
-- Preserva todos los datos actuales bajo market_id = 'forever-us-alliance-110'.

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

INSERT OR IGNORE INTO item_catalogo (item_id, nombre, sector)
SELECT item_id, nombre, sector FROM items_mercado;

-- 1. meta_estado -> meta_estado_v2
CREATE TABLE IF NOT EXISTS meta_estado_v2 (
  market_id TEXT NOT NULL DEFAULT 'forever-us-alliance-110',
  clave TEXT NOT NULL,
  valor TEXT NOT NULL,
  PRIMARY KEY (market_id, clave)
);

INSERT OR REPLACE INTO meta_estado_v2 (market_id, clave, valor)
SELECT 'forever-us-alliance-110', clave, valor FROM meta_estado;

DROP TABLE meta_estado;
ALTER TABLE meta_estado_v2 RENAME TO meta_estado;

-- 2. items_mercado -> items_mercado_v2
CREATE TABLE IF NOT EXISTS items_mercado_v2 (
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

INSERT OR REPLACE INTO items_mercado_v2 (
  market_id, item_id, nombre, sector, precio_min, precio_med_7d, delta_24h, delta_7d,
  publicadas, ventas_24h, vencidas_24h, oro_24h, ventas_4h, reset_falso, senal,
  mejor_compra_bloque, mejor_venta_bloque, sem4d_med, fin3d_med, actualizado_t
)
SELECT
  'forever-us-alliance-110', item_id, nombre, sector, precio_min, precio_med_7d, delta_24h, delta_7d,
  publicadas, ventas_24h, vencidas_24h, oro_24h, ventas_4h, reset_falso, senal,
  mejor_compra_bloque, mejor_venta_bloque, sem4d_med, fin3d_med, actualizado_t
FROM items_mercado;

DROP TABLE items_mercado;
ALTER TABLE items_mercado_v2 RENAME TO items_mercado;

CREATE INDEX IF NOT EXISTS idx_items_nombre ON items_mercado(market_id, nombre);
CREATE INDEX IF NOT EXISTS idx_items_sector ON items_mercado(market_id, sector);
CREATE INDEX IF NOT EXISTS idx_items_senal ON items_mercado(market_id, senal);
CREATE INDEX IF NOT EXISTS idx_items_oro ON items_mercado(market_id, oro_24h DESC);

-- 3. item_historia_dia -> item_historia_dia_v2
CREATE TABLE IF NOT EXISTS item_historia_dia_v2 (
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

INSERT OR REPLACE INTO item_historia_dia_v2 (
  market_id, item_id, dia, normal, minimo, maximo_min, apertura, cierre,
  publicadas, ventas, vencidas, oro_ventas, bloques_min, bloques_ventas
)
SELECT
  'forever-us-alliance-110', item_id, dia, normal, minimo, maximo_min, apertura, cierre,
  publicadas, ventas, vencidas, oro_ventas, bloques_min, bloques_ventas
FROM item_historia_dia;

DROP TABLE item_historia_dia;
ALTER TABLE item_historia_dia_v2 RENAME TO item_historia_dia;

CREATE INDEX IF NOT EXISTS idx_hist_dia ON item_historia_dia(market_id, dia);

-- 4. mercado_resumen_dia -> mercado_resumen_dia_v2
CREATE TABLE IF NOT EXISTS mercado_resumen_dia_v2 (
  market_id TEXT NOT NULL DEFAULT 'forever-us-alliance-110',
  dia TEXT NOT NULL,
  indice REAL,
  publicaciones INTEGER,
  ventas_totales INTEGER,
  oro_total INTEGER,
  fotos INTEGER,
  PRIMARY KEY (market_id, dia)
);

INSERT OR REPLACE INTO mercado_resumen_dia_v2 (
  market_id, dia, indice, publicaciones, ventas_totales, oro_total, fotos
)
SELECT
  'forever-us-alliance-110', dia, indice, publicaciones, ventas_totales, oro_total, fotos
FROM mercado_resumen_dia;

DROP TABLE mercado_resumen_dia;
ALTER TABLE mercado_resumen_dia_v2 RENAME TO mercado_resumen_dia;

-- 5. Sembrar catalogo de mercados en tabla markets
INSERT OR REPLACE INTO markets (
  market_id, region, ruleset, faction, realm_label, house_id, enabled,
  publicaciones, items_activos, ultima_foto_t, ultima_hora_iso, updated_at
)
VALUES (
  'forever-us-alliance-110',
  'US',
  1,
  'Alliance',
  'US PvP Alliance (House 110)',
  110,
  1,
  COALESCE((SELECT CAST(valor AS INTEGER) FROM meta_estado WHERE market_id = 'forever-us-alliance-110' AND clave = 'publicaciones'), 0),
  COALESCE((SELECT COUNT(*) FROM items_mercado WHERE market_id = 'forever-us-alliance-110'), 0),
  COALESCE((SELECT CAST(valor AS INTEGER) FROM meta_estado WHERE market_id = 'forever-us-alliance-110' AND clave = 'ultima_foto_t'), 0),
  (SELECT valor FROM meta_estado WHERE market_id = 'forever-us-alliance-110' AND clave = 'ultima_hora_iso'),
  CAST(strftime('%s', 'now') AS INTEGER)
);

INSERT OR IGNORE INTO markets (market_id, region, ruleset, faction, realm_label, house_id, enabled, updated_at) VALUES
('forever-us-horde-113', 'US', 1, 'Horde', 'US PvP Horde (House 113)', 113, 1, 0),
('forever-us-alliance-111', 'US', 2, 'Alliance', 'US Normal Alliance (House 111)', 111, 1, 0),
('forever-us-horde-114', 'US', 2, 'Horde', 'US Normal Horde (House 114)', 114, 1, 0),
('forever-us-neutral-116', 'US', 1, 'Neutral', 'US Blackwater Neutral (House 116)', 116, 0, 0);
