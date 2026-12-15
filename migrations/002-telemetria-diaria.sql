-- Migracion 002: telemetria agregada diaria sin PII ni IPs en claro (retencion <= 30 dias).
-- Nota D1: sin BEGIN/COMMIT explicitos en archivos ejecutados por wrangler d1 execute.

CREATE TABLE IF NOT EXISTS telemetria_diaria (
  dia TEXT NOT NULL,
  ruta TEXT NOT NULL,
  actor TEXT NOT NULL,
  hits INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (dia, ruta, actor)
);

CREATE INDEX IF NOT EXISTS idx_telemetria_dia ON telemetria_diaria(dia DESC);
