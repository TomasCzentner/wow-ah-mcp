// seed_demo.mjs -- Generates synthetic Multi-AH demo SQL for local or self-hosted D1 testing.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export function buildDemoSql() {
  const now = Math.floor(Date.now() / 1000) - 300;
  const iso = new Date(now * 1000).toISOString();
  const day = iso.slice(0, 10);
  return [
    `INSERT OR REPLACE INTO markets (market_id, region, ruleset, faction, realm_label, house_id, enabled, publicaciones, items_activos, ultima_foto_t, ultima_hora_iso, updated_at) VALUES ('forever-us-alliance-110', 'US', 1, 'Alliance', 'US PvP Alliance (House 110)', 110, 1, 185000, 3, ${now}, '${iso}', ${now});`,
    `INSERT OR REPLACE INTO meta_estado (market_id, clave, valor) VALUES ('forever-us-alliance-110', 'ultima_foto_t', '${now}'), ('forever-us-alliance-110', 'ultima_hora_iso', '${iso}'), ('forever-us-alliance-110', 'publicaciones', '185000'), ('forever-us-alliance-110', 'items_total', '3');`,
    `INSERT OR IGNORE INTO item_catalogo (item_id, nombre, sector) VALUES (13463, 'Dreamfoil', 'Hierbas'), (13468, 'Black Lotus', 'Hierbas'), (4306, 'Silk Cloth', 'Telas e Hilos');`,
    `INSERT OR REPLACE INTO items_mercado (market_id, item_id, nombre, sector, precio_min, precio_med_7d, delta_24h, delta_7d, publicadas, ventas_24h, vencidas_24h, oro_24h, ventas_4h, reset_falso, senal, mejor_compra_bloque, mejor_venta_bloque, sem4d_med, fin3d_med, actualizado_t) VALUES ('forever-us-alliance-110', 13463, 'Dreamfoil', 'Hierbas', 6500, 9000, -18.5, -27.8, 120, 45, 5, 292500, 12, 0, 'VALLE', '09-12', '21-24', 9100, 7800, ${now});`,
    `INSERT OR REPLACE INTO items_mercado (market_id, item_id, nombre, sector, precio_min, precio_med_7d, delta_24h, delta_7d, publicadas, ventas_24h, vencidas_24h, oro_24h, ventas_4h, reset_falso, senal, mejor_compra_bloque, mejor_venta_bloque, sem4d_med, fin3d_med, actualizado_t) VALUES ('forever-us-alliance-110', 13468, 'Black Lotus', 'Hierbas', 580000, 480000, 18.0, 20.8, 14, 6, 1, 3480000, 2, 0, 'PICO', '06-09', '18-21', 490000, 460000, ${now});`,
    `INSERT OR REPLACE INTO items_mercado (market_id, item_id, nombre, sector, precio_min, precio_med_7d, delta_24h, delta_7d, publicadas, ventas_24h, vencidas_24h, oro_24h, ventas_4h, reset_falso, senal, mejor_compra_bloque, mejor_venta_bloque, sem4d_med, fin3d_med, actualizado_t) VALUES ('forever-us-alliance-110', 4306, 'Silk Cloth', 'Telas e Hilos', 450, 180, 150.0, 150.0, 22, 1, 18, 450, 0, 1, 'RESET_FALSO', '03-06', '15-18', 180, 190, ${now});`,
    `INSERT OR REPLACE INTO mercado_resumen_dia (market_id, dia, indice, publicaciones, ventas_totales, oro_total, fotos) VALUES ('forever-us-alliance-110', '${day}', 100.0, 185000, 52, 3772950, 24);`,
  ].join('\n') + '\n';
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const out = path.join(os.tmpdir(), 'wow-ah-mcp-demo.sql');
  fs.writeFileSync(out, buildDemoSql(), 'utf8');
  console.log(`[OK] Synthetic Multi-AH demo SQL written to ${out}`);
}
