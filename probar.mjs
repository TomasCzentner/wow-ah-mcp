// probar.mjs -- Pruebas offline para wow-czai-dev (Multi-AH REST API, Remote MCP, /llms.txt, detector RESET FALSO y guarda anti-PII).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { createHandler } from './src/index.js';
import { evaluarPisoAlcista, evaluarCompresionMargen } from './src/planner.js';
import { generarSqlDesdeFoto, sanearSqlPublico } from './scripts/actualizar_desde_foto.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));

function crearAdapterD1(sqliteDb) {
  return {
    prepare(sql) {
      let args = [];
      const stmt = sqliteDb.prepare(sql);
      return {
        bind(...params) {
          args = params;
          return this;
        },
        async all() {
          return { results: stmt.all(...args) };
        },
        async first() {
          return stmt.get(...args) || null;
        },
        async run() {
          return stmt.run(...args);
        },
      };
    },
  };
}

function poblarBase(db) {
  const schema = fs.readFileSync(path.join(AQUI, 'schema.sql'), 'utf8');
  db.exec(schema);
  const ahora = Math.floor(Date.now() / 1000) - 600;
  db.exec(`
    INSERT INTO markets (market_id, region, ruleset, faction, realm_label, house_id, enabled, publicaciones, items_activos, ultima_foto_t, ultima_hora_iso, updated_at) VALUES
      ('forever-us-alliance-110', 'US', 1, 'Alliance', 'US PvP Alliance (House 110)', 110, 1, 228733, 3, ${ahora}, '${new Date(ahora * 1000).toISOString()}', ${ahora}),
      ('forever-us-horde-113', 'US', 1, 'Horde', 'US PvP Horde (House 113)', 113, 1, 145000, 1, ${ahora}, '${new Date(ahora * 1000).toISOString()}', ${ahora});

    INSERT INTO item_catalogo (item_id, nombre, sector) VALUES
      (13463, 'Dreamfoil', 'Hierbas'),
      (13468, 'Black Lotus', 'Hierbas'),
      (4306, 'Silk Cloth', 'Telas e Hilos');

    INSERT INTO meta_estado (market_id, clave, valor) VALUES
      ('forever-us-alliance-110', 'casa', '110'),
      ('forever-us-alliance-110', 'region', 'us'),
      ('forever-us-alliance-110', 'ruleset', 'pvp'),
      ('forever-us-alliance-110', 'faccion', 'alliance'),
      ('forever-us-alliance-110', 'ultima_foto_t', '${ahora}'),
      ('forever-us-alliance-110', 'ultima_hora_iso', '${new Date(ahora * 1000).toISOString()}'),
      ('forever-us-alliance-110', 'publicaciones', '228733'),
      ('forever-us-alliance-110', 'items_total', '3'),
      ('forever-us-alliance-110', 'fuente', 'Auction data from the Blizzard Entertainment Game Data API'),
      ('forever-us-alliance-110', 'retencion_max_dias', '30');

    INSERT INTO items_mercado VALUES
      ('forever-us-alliance-110', 13463, 'Dreamfoil', 'Hierbas', 6500, 9000, -18.5, -27.8, 120, 45, 5, 292500, 12, 0, 'VALLE', '09-12', '21-24', 9100, 7800, ${ahora}),
      ('forever-us-alliance-110', 13468, 'Black Lotus', 'Hierbas', 580000, 480000, 18.0, 20.8, 14, 6, 1, 3480000, 2, 0, 'PICO', '06-09', '18-21', 490000, 460000, ${ahora}),
      ('forever-us-alliance-110', 4306, 'Silk Cloth', 'Telas e Hilos', 450, 180, 150.0, 150.0, 22, 1, 18, 450, 0, 1, 'RESET_FALSO', '03-06', '15-18', 180, 190, ${ahora}),
      ('forever-us-horde-113', 13463, 'Dreamfoil', 'Hierbas', 7100, 9200, -12.0, -22.8, 90, 32, 3, 227200, 8, 0, 'VALLE', '09-12', '21-24', 9200, 8100, ${ahora});

    INSERT INTO item_historia_dia VALUES
      ('forever-us-alliance-110', 13463, '2026-12-12', 8800, 8200, 9500, 8600, 8400, 110, 40, 4, 352000, '[9000,8800,8600,8200,8500,8800,9100,9400]', '[2,1,3,8,6,5,7,8]'),
      ('forever-us-alliance-110', 13463, '2026-12-13', 7200, 6500, 8100, 8000, 6700, 120, 45, 5, 292500, '[7500,7200,7000,6500,6800,7100,7400,7800]', '[3,2,4,9,7,6,7,7]');

    INSERT INTO mercado_resumen_dia VALUES
      ('forever-us-alliance-110', '2026-12-12', 100.0, 210000, 5000, 45000000, 24),
      ('forever-us-alliance-110', '2026-12-13', 108.5, 228733, 5400, 48825000, 24);
  `);
}

async function main() {
  // 1. Worker REST Multi-AH + /llms.txt + MCP over in-memory SQLite
  const sqliteDb = new DatabaseSync(':memory:');
  poblarBase(sqliteDb);
  const handler = createHandler(crearAdapterD1(sqliteDb));

  const resLlms = await handler(new Request('https://wow.czai.dev/llms.txt'));
  assert.equal(resLlms.status, 200);
  const llmsTxt = await resLlms.text();
  assert.match(llmsTxt, /\/api\/markets/);
  assert.match(llmsTxt, /listar_mercados/);

  const resLlmsFull = await handler(new Request('https://wow.czai.dev/llms-full.txt'));
  assert.equal(resLlmsFull.status, 200);
  const llmsFullTxt = await resLlmsFull.text();
  assert.match(llmsFullTxt, /evaluar_oportunidades_jugador/);
  assert.match(llmsFullTxt, /server-card\.json/);

  const resCard = await handler(new Request('https://wow.czai.dev/.well-known/mcp/server-card.json'));
  assert.equal(resCard.status, 200);
  const card = await resCard.json();
  assert.equal(card.transport.endpoint, 'https://wow.czai.dev/mcp');
  assert.equal(card.capabilities.tools.length, 9);
  assert.ok(card.capabilities.tools.some(t => t.name === 'planificar_profesion'));

  const resMarkets = await handler(new Request('https://wow.czai.dev/api/markets'));
  assert.equal(resMarkets.status, 200);
  const mkts = await resMarkets.json();
  assert.ok(mkts.markets.some(m => m.market_id === 'forever-us-alliance-110' && m.enabled));
  assert.ok(mkts.markets.some(m => m.market_id === 'forever-us-horde-113' && m.enabled));

  const resBadMarket = await handler(new Request('https://wow.czai.dev/api/mercado?market=casa-inexistente'));
  assert.equal(resBadMarket.status, 400);

  const resEstado = await handler(new Request('https://wow.czai.dev/api/estado'));
  assert.equal(resEstado.status, 200);
  const estado = await resEstado.json();
  assert.equal(estado.casa, 110);
  assert.equal(estado.market_id, 'forever-us-alliance-110');
  assert.ok(estado.fuente.includes('Blizzard'));
  assert.ok(estado.retencion_max_dias <= 30);

  const resMercadoHorde = await handler(new Request('https://wow.czai.dev/api/mercado?market=forever-us-horde-113'));
  assert.equal(resMercadoHorde.status, 200);
  const mHorde = await resMercadoHorde.json();
  assert.equal(mHorde.estado.market_id, 'forever-us-horde-113');
  assert.equal(mHorde.valles[0].precio_min, 7100);

  const resMercado = await handler(new Request('https://wow.czai.dev/api/mercado'));
  assert.equal(resMercado.status, 200);
  const mercado = await resMercado.json();
  assert.equal(mercado.valles.length, 1);
  assert.equal(mercado.resets_falsos.length, 1);

  const resBuscar = await handler(new Request('https://wow.czai.dev/api/buscar?q=dream&market=forever-us-alliance-110&limite=abc'));
  assert.equal(resBuscar.status, 200);
  const buscar = await resBuscar.json();
  assert.equal(buscar.items[0].item_id, 13463);

  const resItem = await handler(new Request('https://wow.czai.dev/api/item/13463'));
  assert.equal(resItem.status, 200);
  const item = await resItem.json();
  assert.equal(item.historia.length, 2);
  assert.equal(item.bloques_3h.length, 8);

  // 3. Remote MCP JSON-RPC 2.0 Multi-AH
  const mcpPost = body => handler(new Request('https://wow.czai.dev/mcp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }));

  const rInit = await mcpPost({
    jsonrpc: '2.0',
    id: 1,
    method: 'initialize',
    params: { clientInfo: { name: 'claude-desktop-test', version: '1.2.3' } },
  });
  assert.equal(rInit.status, 200);
  const jInit = await rInit.json();
  assert.equal(jInit.result.serverInfo.name, 'wow-ah-mcp');
  assert.match(jInit.result.instructions, /listar_mercados/);

  const rList = await mcpPost({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
  const jList = await rList.json();
  assert.equal(jList.result.tools.length, 9);
  assert.ok(jList.result.tools.some(t => t.name === 'planificar_profesion'));
  assert.ok(jList.result.tools.some(t => t.name === 'listar_mercados'));
  assert.ok(jList.result.tools.some(t => t.name === 'reportar_feedback'));
  assert.ok(jList.result.tools.some(t => t.name === 'guia_contexto_local'));
  assert.ok(jList.result.tools.some(t => t.name === 'evaluar_oportunidades_jugador'));

  const rListMkt = await mcpPost({ jsonrpc: '2.0', id: 20, method: 'tools/call', params: { name: 'listar_mercados', arguments: {} } });
  const jListMkt = await rListMkt.json();
  assert.equal(jListMkt.result.isError, false);
  assert.ok(jListMkt.result.structuredContent.markets.length >= 2);

  const rBadMcpMkt = await mcpPost({ jsonrpc: '2.0', id: 201, method: 'tools/call', params: { name: 'precio_item', arguments: { query: 'Dreamfoil', market_id: 'invalido' } } });
  assert.equal((await rBadMcpMkt.json()).result.isError, true);

  const rPrompts = await mcpPost({ jsonrpc: '2.0', id: 21, method: 'prompts/list' });
  const jPrompts = await rPrompts.json();
  assert.equal(jPrompts.result.prompts.length, 2);

  const rPromptGet = await mcpPost({ jsonrpc: '2.0', id: 22, method: 'prompts/get', params: { name: 'guia_contexto_local', arguments: { plataforma: 'mac' } } });
  const jPromptGet = await rPromptGet.json();
  assert.match(jPromptGet.result.messages[0].content.text, /_forever_\/WTF/);

  const rGuiaWeb = await mcpPost({ jsonrpc: '2.0', id: 23, method: 'tools/call', params: { name: 'guia_contexto_local', arguments: { plataforma: 'web' } } });
  assert.match((await rGuiaWeb.json()).result.content[0].text, /Web mode/i);

  const rEval = await mcpPost({
    jsonrpc: '2.0', id: 24, method: 'tools/call',
    params: {
      name: 'evaluar_oportunidades_jugador',
      arguments: {
        market_id: 'forever-us-horde-113',
        profesiones: ['Alchemy', 'Tailoring'],
        presupuesto_oro: 10,
        stock: [{ item_id: 13468, nombre: 'Black Lotus', cant: 2 }],
        no_vender: ['Black Lotus'],
      },
    },
  });
  const jEval = await rEval.json();
  assert.equal(jEval.result.isError, false);
  assert.equal(jEval.result.structuredContent.market_id, 'forever-us-horde-113');
  const acciones = jEval.result.structuredContent.acciones;
  assert.ok(acciones.some(a => a.accion === 'COMPRAR' && a.item_id === 13463 && a.precio_actual === 7100));

  const rDel = await handler(new Request('https://wow.czai.dev/mcp', { method: 'DELETE' }));
  assert.equal(rDel.status, 204);
  const rWk = await handler(new Request('https://wow.czai.dev/.well-known/oauth-protected-resource'));
  assert.equal(rWk.status, 404);

  const rPrecio = await mcpPost({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'precio_item', arguments: { query: 'Dreamfoil' } } });
  const jPrecio = await rPrecio.json();
  assert.equal(jPrecio.result.isError, false);
  assert.ok(jPrecio.result.content[0].text.includes('Blizzard'));

  const rTend = await mcpPost({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'tendencia_item', arguments: { item_id: 13463, dias: 7 } } });
  assert.equal((await rTend.json()).result.structuredContent.historia.length, 2);

  const rTop = await mcpPost({ jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'top_mercado', arguments: { tipo: 'reset_falso' } } });
  assert.equal((await rTop.json()).result.structuredContent.items[0].item_id, 4306);

  const rTramos = await mcpPost({ jsonrpc: '2.0', id: 6, method: 'tools/call', params: { name: 'tramos_horarios', arguments: { item_id: 13463 } } });
  assert.equal((await rTramos.json()).result.structuredContent.bloques_3h.length, 8);

  // 4. reportar_feedback: validacion, guardado D1 y rate limit 5/hora
  const mcpPostIp = (ip, body) => handler(new Request('https://wow.czai.dev/mcp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': ip },
    body: JSON.stringify(body),
  }));

  const rBad = await (await mcpPostIp('1.2.3.4', {
    jsonrpc: '2.0', id: 7, method: 'tools/call',
    params: { name: 'reportar_feedback', arguments: { tipo: 'invalido', titulo: 'Corto', descripcion: 'Corto' } },
  })).json();
  assert.equal(rBad.result.isError, true);

  for (let i = 1; i <= 5; i++) {
    const rOk = await (await mcpPostIp('1.2.3.4', {
      jsonrpc: '2.0', id: 10 + i, method: 'tools/call',
      params: {
        name: 'reportar_feedback',
        arguments: {
          tipo: 'bug',
          titulo: `Prueba feedback numero ${i}`,
          descripcion: 'El precio de un item aparece raro al buscarlo desde Claude.',
          pasos_o_contexto: 'precio_item Dreamfoil',
          cliente_ia: 'Claude Desktop',
        },
      },
    })).json();
    assert.equal(rOk.result.isError, false);
    assert.equal(rOk.result.structuredContent.codigo, `FB-${String(i).padStart(4, '0')}`);
  }

  const rRate = await (await mcpPostIp('1.2.3.4', {
    jsonrpc: '2.0', id: 20, method: 'tools/call',
    params: {
      name: 'reportar_feedback',
      arguments: { tipo: 'feature', titulo: 'Sexto reporte bloqueado', descripcion: 'Debe frenarse por el limite de 5 por hora.' },
    },
  })).json();
  assert.equal(rRate.result.isError, true);
  assert.match(rRate.result.content[0].text, /Limite alcanzado/i);

  // 5. Puente opcional a GitHub Issues (mock fetch, sin filtrar URL de repo privado)
  const llamadasGh = [];
  const handlerGh = createHandler(
    crearAdapterD1(sqliteDb),
    null,
    { GITHUB_FEEDBACK_TOKEN: ['gh', 'p_test1234567890'].join(''), GITHUB_FEEDBACK_REPO: 'example-owner/example-private-repo' },
    async (url, opts) => {
      llamadasGh.push({ url, body: JSON.parse(opts.body) });
      return new Response(JSON.stringify({ number: 77, html_url: 'https://github.com/example-owner/example-private-repo/issues/77' }), { status: 201 });
    },
  );
  const rGh = await (await handlerGh(new Request('https://wow.czai.dev/mcp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '5.6.7.8' },
    body: JSON.stringify({
      jsonrpc: '2.0', id: 30, method: 'tools/call',
      params: {
        name: 'reportar_feedback',
        arguments: { tipo: 'feature', titulo: 'Add profession filter', descripcion: 'Filter craftable recipes by profession from MCP.' },
      },
    }),
  }))).json();
  assert.equal(rGh.result.isError, false);
  assert.equal(rGh.result.structuredContent.sincronizado_github, true);
  assert.equal(rGh.result.structuredContent.github_issue_num, 77);
  assert.ok(!JSON.stringify(rGh).includes('example-private-repo'), 'Must not leak private repo name');
  assert.equal(llamadasGh.length, 1);

  // 6. Telemetria anonima mcp_uso (sin guardar IP cruda, solo initialize con throttle 60s)
  const usos = sqliteDb.prepare('SELECT evento, tool, client_name, client_version, ip_hash FROM mcp_uso ORDER BY id ASC').all();
  assert.equal(usos.length, 1);
  assert.equal(usos[0].evento, 'initialize');
  assert.equal(usos[0].client_name, 'claude-desktop-test');
  assert.ok(usos[0].ip_hash && usos[0].ip_hash !== 'local' && usos[0].ip_hash !== '1.2.3.4');

  // 7. actualizar_desde_foto.mjs (delta-only Multi-AH + prueba negativa PII)
  const tNow = Math.floor(Date.now() / 1000);
  const fotoFixture = {
    v: 2, casa: 113, t: tNow, publicaciones: 5,
    it: [13463, 0],
    un: [6100, 200],
    b: [1, 2],
    c: [3, 2],
  };
  const upd = generarSqlDesdeFoto(fotoFixture);
  assert.equal(upd.items, 1);
  assert.equal(upd.market_id, 'forever-us-horde-113');
  assert.match(upd.sql, /INSERT INTO items_mercado/);
  assert.match(upd.sql, /ON CONFLICT\(market_id, item_id\) DO UPDATE/);
  assert.match(upd.sql, /WHERE items_mercado\.actualizado_t <= excluded\.actualizado_t;/);
  assert.match(upd.sql, /DELETE FROM item_historia_dia WHERE market_id = 'forever-us-horde-113'/);
  // Regresion P0-1: item activo sin cambios de precio/stock conserva publicadas > 0
  sqliteDb.exec(upd.sql);
  const updSame = generarSqlDesdeFoto({ ...fotoFixture, t: tNow + 3600 });
  sqliteDb.exec(updSame.sql);
  const dreamHorde = sqliteDb.prepare("SELECT publicadas, actualizado_t FROM items_mercado WHERE market_id = 'forever-us-horde-113' AND item_id = 13463").get();
  assert.equal(dreamHorde.publicadas, 5);
  assert.equal(dreamHorde.actualizado_t, tNow + 3600);
  // 8. Red Team adversarial regression tests
  const rBadBody = await handler(new Request('https://wow.czai.dev/mcp', { method: 'POST', body: '[{"jsonrpc":"2.0","id":1,"method":"ping"}]' }));
  assert.equal(rBadBody.status, 400);
  const rToStr = await mcpPost({ jsonrpc: '2.0', id: 80, method: 'tools/call', params: { name: 'precio_item', arguments: { query: { toString: 1 }, market_id: { toString: 1 } } } });
  assert.equal(rToStr.status, 200);
  assert.equal((await rToStr.json()).result.isError, true);
  const rStockNull = await mcpPost({ jsonrpc: '2.0', id: 81, method: 'tools/call', params: { name: 'evaluar_oportunidades_jugador', arguments: { stock: [null, 123, {}], no_vender: [null, {}], limite: 1.5 } } });
  assert.equal(rStockNull.status, 200);
  const rTendFloat = await mcpPost({ jsonrpc: '2.0', id: 82, method: 'tools/call', params: { name: 'tendencia_item', arguments: { item_id: 13463, dias: 1.5 } } });
  assert.equal(rTendFloat.status, 200);
  const rOversizeSid = await handler(new Request('https://wow.czai.dev/mcp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Mcp-Session-Id': 'a'.repeat(500) },
    body: JSON.stringify({ jsonrpc: '2.0', id: 83, method: 'ping' }),
  }));
  assert.equal(rOversizeSid.headers.get('Mcp-Session-Id'), null);

  // Etapa 2 Hardening: Origin allowlist en /mcp + CORS acotado + q=1char sin scan
  const rEvilOrigin = await handler(new Request('https://wow.czai.dev/mcp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://evil.example' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 84, method: 'ping' }),
  }));
  assert.equal(rEvilOrigin.status, 403);
  const rClaudeOrigin = await handler(new Request('https://wow.czai.dev/mcp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://claude.ai' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 85, method: 'ping' }),
  }));
  assert.equal(rClaudeOrigin.status, 200);
  assert.equal(rClaudeOrigin.headers.get('Access-Control-Allow-Origin'), 'https://claude.ai');
  const rShortQ = await handler(new Request('https://wow.czai.dev/api/buscar?q=a'));
  assert.equal(rShortQ.status, 200);
  assert.equal((await rShortQ.json()).items.length, 0);

  assert.match(upd.sql, /WHERE items_mercado\.actualizado_t <= excluded\.actualizado_t;/);
  assert.match(upd.sql, /DELETE FROM mcp_uso WHERE t < strftime\('%s', 'now', '-30 days'\);/);
  assert.throws(() => sanearSqlPublico('INSERT example-private-char'), /Privacy/i);
  assert.throws(() => generarSqlDesdeFoto({ v: 2, t: 1000, it: [1, 2], un: [100], c: [1, 1] }), /Mismatched column lengths/);
  assert.throws(() => generarSqlDesdeFoto({ v: 2, t: 1000, it: ['1'], un: [100], c: [1] }), /Non-integer value/);
  assert.throws(() => generarSqlDesdeFoto({ v: 2, t: 1e15, it: [1], un: [100], c: [1] }), /Invalid snapshot header metadata/);

  // 9. Telemetria dia-1 (embudo IA + cardinalidad + throttle 30s)
  sqliteDb.exec('DELETE FROM telemetria_diaria;');
  await handler(new Request('https://wow.czai.dev/llms.txt', {
    headers: { 'User-Agent': 'ClaudeBot/1.0', 'CF-Connecting-IP': '203.0.113.10' },
  }));
  await handler(new Request('https://wow.czai.dev/llms.txt', {
    headers: { 'User-Agent': 'ClaudeBot/1.0', 'CF-Connecting-IP': '203.0.113.10' },
  }));
  await handler(new Request('https://wow.czai.dev/.well-known/mcp/server-card.json', {
    headers: { 'User-Agent': 'OAI-SearchBot/1.0', 'CF-Connecting-IP': '203.0.113.11' },
  }));
  await handler(new Request('https://wow.czai.dev/mcp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'User-Agent': 'mcp-client/1.0', 'CF-Connecting-IP': '203.0.113.12' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 90, method: 'initialize', params: { clientInfo: { name: 'codex-test' } } }),
  }));
  await handler(new Request('https://wow.czai.dev/mcp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'User-Agent': 'mcp-client/1.0', 'CF-Connecting-IP': '203.0.113.12' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 91, method: 'tools/list' }),
  }));
  await handler(new Request('https://wow.czai.dev/mcp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'User-Agent': 'mcp-client/1.0', 'CF-Connecting-IP': '203.0.113.12' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 92, method: 'tools/call', params: { name: 'listar_mercados', arguments: {} } }),
  }));
  await handler(new Request('https://wow.czai.dev/mcp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'User-Agent': 'mcp-client/1.0', 'CF-Connecting-IP': '203.0.113.12' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 93, method: 'tools/call', params: { name: 'invented_evil_tool', arguments: {} } }),
  }));

  const telRows = sqliteDb.prepare('SELECT ruta, actor, hits FROM telemetria_diaria ORDER BY ruta ASC').all();
  const telMap = Object.fromEntries(telRows.map(r => [`${r.ruta}|${r.actor}`, r.hits]));
  assert.equal(telMap['llms_txt|claudebot'], 1, '30s throttle must deduplicate repeated llms_txt hits');
  assert.equal(telMap['server_card|oai_searchbot'], 1);
  assert.equal(telMap['mcp_init|mcp_client'], 1);
  assert.equal(telMap['mcp_tools_list|mcp_client'], 1);
  assert.equal(telMap['mcp_call:listar_mercados|mcp_client'], 1);
  assert.ok(!telRows.some(r => String(r.ruta).includes('invented_evil_tool')), 'Unknown tool must not pollute telemetria_diaria');

  // 10. Regresion Fake Reset outlier (+692207% fuera de picos) y 3h intraday blocks en item_historia_dia
  sqliteDb.prepare(`
    INSERT OR REPLACE INTO items_mercado (market_id, item_id, nombre, sector, precio_min, precio_med_7d, delta_24h, delta_7d, publicadas, ventas_24h, vencidas_24h, oro_24h, ventas_4h, reset_falso, senal, actualizado_t)
    VALUES ('forever-us-alliance-110', 12210, 'Tasty Raptor Bites', 'Cocina', 143, 143, 0, 0, 5, 248, 2, 35464, 0, 0, 'ESTABLE', ?)
  `).run(tNow - 3600);
  const updOutlier = generarSqlDesdeFoto({
    v: 2, casa: 110, t: tNow + 60, publicaciones: 5,
    it: [12210],
    un: [989999],
    b: [1],
    c: [5],
  }, { marketId: 'forever-us-alliance-110' });
  sqliteDb.exec(updOutlier.sql);
  const rowOut = sqliteDb.prepare("SELECT reset_falso, senal FROM items_mercado WHERE market_id = 'forever-us-alliance-110' AND item_id = 12210").get();
  assert.equal(rowOut.reset_falso, 1, 'Extreme price spike >= 500% must flag reset_falso=1');
  assert.equal(rowOut.senal, 'RESET_FALSO', 'Extreme price spike must not be PICO');
  const mktOut = await (await handler(new Request('https://wow.czai.dev/api/mercado?market=forever-us-alliance-110'))).json();
  assert.ok(!mktOut.picos.some(x => x.item_id === 12210), 'Outlier must never appear in picos');
  const itemDet = await (await handler(new Request('https://wow.czai.dev/api/item/12210?market=forever-us-alliance-110'))).json();
  assert.ok(itemDet.bloques_3h.some(b => b.precio_min_med === 989999), '3h intraday block must populate from snapshot');

  // 11. Fase 2A: planificar_profesion (T2|v1 + Auctionator Shopping List + guard sin ventas 4h)
  sqliteDb.prepare(`
    INSERT OR REPLACE INTO items_mercado (market_id, item_id, nombre, sector, precio_min, precio_med_7d, delta_24h, delta_7d, publicadas, ventas_24h, vencidas_24h, oro_24h, ventas_4h, reset_falso, senal, actualizado_t)
    VALUES
      ('forever-us-alliance-110', 2589, 'Linen Cloth', 'Telas e Hilos', 22, 20, 0, 10, 5000, 10000, 10, 220000, 500, 0, 'ESTABLE', ?),
      ('forever-us-alliance-110', 2592, 'Wool Cloth', 'Telas e Hilos', 134, 120, 0, 10, 4000, 8000, 10, 1072000, 400, 0, 'ESTABLE', ?),
      ('forever-us-alliance-110', 4306, 'Silk Cloth', 'Telas e Hilos', 193, 150, 0, 20, 3000, 5000, 10, 965000, 300, 0, 'ESTABLE', ?),
      ('forever-us-alliance-110', 1251, 'Linen Bandage', 'Primeros Auxilios', 99999, 100, 0, 99899, 5, 10, 1, 9999, 0, 0, 'ESTABLE', ?)
  `).run(tNow, tNow, tNow, tNow);
  const rPlan = await (await mcpPost({
    jsonrpc: '2.0',
    id: 95,
    method: 'tools/call',
    params: {
      name: 'planificar_profesion',
      arguments: {
        profesion: 'First Aid',
        rango_actual: 1,
        rango_objetivo: 100,
        market_id: 'forever-us-alliance-110',
        stock: [{ item_id: 2589, cant: 10 }],
      },
    },
  })).json();
  assert.equal(rPlan.result.isError, false);
  const scPlan = rPlan.result.structuredContent;
  assert.equal(scPlan.profesion, 'First Aid');
  assert.ok(scPlan.pasos.length >= 1, 'Debe generar pasos de subida');
  assert.ok(scPlan.t2_order_compact.startsWith('T2|v1|First Aid|forever-us-alliance-110|'), 'Debe emitir T2|v1 compacto');
  assert.ok(scPlan.auctionator_shopping_list.includes('"Linen Cloth"'), 'Debe emitir Auctionator Shopping List');
  assert.equal(scPlan.pasos[0].fuente_recupero, 'vendor_sin_vtas4h', 'Con vtas_4h=0 no debe contar ganancia AH inflada');

  // 12. D-012: WowAhCompanion.toc debe declarar Interface 16001 (y coincidir con NQA_QuestTrail.toc en czai)
  const companionTocPath = path.join(AQUI, 'addon', 'WowAhCompanion', 'WowAhCompanion.toc');
  assert.ok(fs.existsSync(companionTocPath), 'Debe existir addon/WowAhCompanion/WowAhCompanion.toc');
  const companionToc = fs.readFileSync(companionTocPath, 'utf8');
  const companionIface = companionToc.match(/^##\s*Interface:\s*(\d+)/m)?.[1];
  assert.equal(companionIface, '16001', 'WowAhCompanion.toc debe usar ## Interface: 16001 para WoW Forever');
  const nqaTocPath = path.resolve(AQUI, '..', '..', 'addon', 'NQA_QuestTrail', 'NQA_QuestTrail.toc');
  if (fs.existsSync(nqaTocPath)) {
    const nqaIface = fs.readFileSync(nqaTocPath, 'utf8').match(/^##\s*Interface:\s*(\d+)/m)?.[1];
    assert.equal(companionIface, nqaIface, 'WowAhCompanion.toc debe coincidir con Interface de NQA_QuestTrail.toc');
  }

  // 13. D-012: WowAhCompanion Core.lua debe normalizar '||' escapado por WoW EditBox en parseT2
  const companionLuaPath = path.join(AQUI, 'addon', 'WowAhCompanion', 'Core.lua');
  const companionLua = fs.readFileSync(companionLuaPath, 'utf8');
  assert.ok(companionLua.includes('string.find(clean, "^T2||")'), 'Core.lua parseT2 debe detectar header escapado T2||');
  assert.ok(companionLua.includes('string.gsub(clean, "||", "|")'), 'Core.lua parseT2 debe desescapar || -> |');
  for (const sym of ['ShowCommodityBuy', 'MultiSearchExact', 'SetDisplayMode', 'SelectRecipe', 'GET_ITEM_INFO_RECEIVED', 'ITEM_DATA_LOAD_RESULT', 'RequestLoadItemDataByID', 'ContinueOnItemLoad', 'CHAT_MSG_LOOT']) {
    assert.ok(companionLua.includes(sym), `Core.lua debe portar integracion 1:1 ${sym}`);
  }
  for (const banned of ['loadstring', 'C_Timer', 'OnUpdate', 'Sniper', 'Tuca']) {
    assert.ok(!companionLua.includes(banned), `Core.lua MIT no debe contener ${banned}`);
  }
  const simularParseT2Lua = (raw) => {
    let clean = String(raw || '').replace(/[\r\n]/g, '').trim();
    if (/^T2\|\|/.test(clean)) clean = clean.replace(/\|\|/g, '|');
    const m = clean.match(/^T2\|(v\d+)\|([^|]*)\|([^|]*)\|([^|]*)\|([^|]*)$/);
    return m ? { ver: m[1], prof: m[2], market: m[3], buyRaw: m[4], craftRaw: m[5] } : null;
  };
  const parsedEscaped = simularParseT2Lua('T2||v1||Alchemy||us-forever-alliance||2447:5,765:5,3371:5||2330:5\n');
  assert.deepEqual(parsedEscaped, {
    ver: 'v1',
    prof: 'Alchemy',
    market: 'us-forever-alliance',
    buyRaw: '2447:5,765:5,3371:5',
    craftRaw: '2330:5',
  }, 'Debe parsear orden pegada en EditBox de WoW con ||');
  const parsedEscapedEmptyBuy = simularParseT2Lua('T2||v1||First Aid||forever-us-alliance-110||||2330:5');
  assert.deepEqual(parsedEscapedEmptyBuy, {
    ver: 'v1',
    prof: 'First Aid',
    market: 'forever-us-alliance-110',
    buyRaw: '',
    craftRaw: '2330:5',
  }, 'Debe preservar campo vacio (|||| -> ||) tras desescapar EditBox');
  const parsedUnescapedEmptyBuy = simularParseT2Lua('T2|v1|First Aid|forever-us-alliance-110||2330:5');
  assert.equal(parsedUnescapedEmptyBuy?.craftRaw, '2330:5', 'Debe seguir parseando orden sin escape con campo vacio');

  // 14. D-012: Senales econometricas validadas (floor_shifted_up & margin_squeezed_draining) sin jerga estadistica
  const histPiso = [
    { dia: '2026-12-09', minimo: 4500 },
    { dia: '2026-12-10', minimo: 4600 },
    { dia: '2026-12-11', minimo: 4400 },
    { dia: '2026-12-12', minimo: 4550 },
    { dia: '2026-12-13', minimo: 5200 },
    { dia: '2026-12-14', minimo: 6900 },
    { dia: '2026-12-15', minimo: 7450 },
  ];
  const sigFloor = evaluarPisoAlcista(histPiso, {
    publicadas: 5000, ventas_4h: 120, ventas_24h: 800, precio_min: 7900, precio_med_7d: 5800,
  });
  assert.equal(sigFloor?.code, 'floor_shifted_up', 'Debe detectar floor_shifted_up con volumen y piso sostenido');
  assert.ok(!/cusum|z_rob|mad|4d\/3d/i.test(sigFloor.message_en + sigFloor.message_es), 'Copy publico sin jerga estadistica');
  const sigFloorFlat = evaluarPisoAlcista(histPiso, {
    publicadas: 50, ventas_4h: 0, ventas_24h: 2, precio_min: 7900, precio_med_7d: 5800,
  });
  assert.equal(sigFloorFlat, null, 'No debe disparar floor_shifted_up sin volumen activo');

  const sigMargin = evaluarCompresionMargen({
    costoMats: 10000,
    item: { precio_min: 9500, precio_med_7d: 10800, ventas_4h: 45, ventas_24h: 300, publicadas: 900, delta_24h: -5 },
  });
  assert.equal(sigMargin?.code, 'margin_squeezed_draining', 'Debe detectar margin_squeezed_draining en consumible con drenaje');
  const sigMarginDump = evaluarCompresionMargen({
    costoMats: 10000,
    item: { precio_min: 6000, precio_med_7d: 6200, ventas_4h: 45, ventas_24h: 300, publicadas: 900, delta_24h: -5 },
    historiaItem: [{ minimo: 6100 }, { minimo: 6000 }, { minimo: 5900 }, { minimo: 6200 }],
  });
  assert.equal(sigMarginDump, null, 'Debe descartar recetas estructuralmente negativas (dumping skill-up)');

  // 15. GOAL-013: Endpoints analiticos (/api/mercado scatter/movers/sparklines, /api/compare, /api/craft-margins, wowah_chart_payload)
  const resMerc = await handler(new Request('https://wow.czai.dev/api/mercado?market=forever-us-alliance-110'));
  assert.equal(resMerc.status, 200);
  const mercBody = await resMerc.json();
  assert.ok(Array.isArray(mercBody.scatter), 'scatter debe ser array');
  assert.ok(Array.isArray(mercBody.movers_up) && Array.isArray(mercBody.movers_down), 'movers_up/down deben ser arrays');
  assert.ok(mercBody.sparklines && typeof mercBody.sparklines === 'object', 'sparklines debe ser objeto');

  const resCmp = await handler(new Request('https://wow.czai.dev/api/compare?market=forever-us-alliance-110&ids=13463,13465&dias=14'));
  assert.equal(resCmp.status, 200);
  const cmpBody = await resCmp.json();
  assert.equal(cmpBody.ok, true);
  assert.ok(Array.isArray(cmpBody.items), '/api/compare debe devolver items');

  const resCmpBad = await handler(new Request('https://wow.czai.dev/api/compare?ids=abc'));
  assert.equal(resCmpBad.status, 400, '/api/compare sin ids numericos debe dar 400');

  const resCraft = await handler(new Request('https://wow.czai.dev/api/craft-margins?market=forever-us-alliance-110'));
  assert.equal(resCraft.status, 200);
  const craftBody = await resCraft.json();
  assert.equal(craftBody.ok, true);
  assert.ok(Array.isArray(craftBody.items), '/api/craft-margins debe devolver items');

  const resItemChart = await handler(new Request('https://wow.czai.dev/api/item/13463?market=forever-us-alliance-110&dias=14'));
  assert.equal(resItemChart.status, 200);
  const itemChartBody = await resItemChart.json();
  assert.ok(String(itemChartBody.wowah_chart_payload || '').startsWith('!WCHART|v1|13463|'), 'wowah_chart_payload debe iniciar con !WCHART|v1|13463|');

  // 16. D-012: Acumulador de ventas en actualizar_desde_foto.mjs + anti-0g en serie_indice + anti-outliers en movers
  const sqlFoto = generarSqlDesdeFoto({
    t: 1797830000,
    casa: 110,
    publicaciones: 120,
    it: [13463, 0],
    un: [5000, 5200],
    c: [30, 10],
  });
  assert.ok(sqlFoto.sql.includes('SUM(oro_ventas)') && sqlFoto.sql.includes('bloques_ventas = json_set'), 'actualizar_desde_foto debe acumular ventas, oro_ventas y bloques_ventas');
  assert.ok(sqlFoto.sql.includes('ventas_4h = CASE'), 'actualizar_desde_foto debe actualizar ventas_4h por delta de publicadas');
  assert.ok((mercBody.serie_indice || []).every(d => Number(d.oro_total || 0) > 0 || Number(d.ventas_totales || 0) > 0), 'serie_indice no debe devolver dias con 0g y 0 ventas');
  assert.ok((mercBody.movers_up || []).every(m => Number(m.delta_24h) <= 300 && Number(m.precio_min) >= 500), 'movers_up debe excluir outliers >300% o <5s');
  assert.ok((mercBody.movers_down || []).every(m => Number(m.delta_24h) >= -85 && Number(m.precio_min) >= 500), 'movers_down debe excluir outliers <-85% o <5s');

  const resExportAddon = await handler(new Request('https://wow.czai.dev/api/export/addon?market=forever-us-alliance-110'));
  assert.equal(resExportAddon.status, 200);
  const expAddonBody = await resExportAddon.json();
  assert.equal(expAddonBody.ok, true);
  assert.equal(expAddonBody.house_id, 110);
  assert.ok(Array.isArray(expAddonBody.items), '/api/export/addon debe devolver items array');
  assert.ok(expAddonBody.items.some(it => Array.isArray(it[8]) && it[8].length === 8 && it[5] !== '-' && it[6] !== '-'), 'D-012: /api/export/addon debe poblar 8 bloques 3h y bestBuy/bestSell desde item_historia_dia');

  // 17. D-012: Prohibido nombres de reinos/terminos ajenos a WoW Forever en /api/markets y /llms.txt
  const badRealmsRe = new RegExp([
    'WoW ' + 'Classic', 'Classic ' + 'AH', 'Classic ' + 'Era', '20th ' + 'Anniversary',
    'Season of ' + 'Discovery', '\\bSo' + 'D\\b',
    'Night' + 'slayer', 'Dream' + 'scythe', 'Spine' + 'shatter', 'Thunder' + 'strike',
    'White' + 'mane', 'Faer' + 'lina', 'Crusader ' + 'Strike', 'Living ' + 'Flame',
  ].join('|'), 'i');
  const resMkts = await handler(new Request('https://wow.czai.dev/api/markets'));
  const mktsTxt = await resMkts.text();
  assert.ok(!badRealmsRe.test(mktsTxt), '/api/markets no debe contener terminos/reinos ajenos a WoW Forever');
  const resLlmsPurge = await handler(new Request('https://wow.czai.dev/llms.txt'));
  const llmsTxtPurge = await resLlmsPurge.text();
  assert.ok(!badRealmsRe.test(llmsTxtPurge), '/llms.txt no debe contener terminos/reinos ajenos a WoW Forever');

  // 18. D-012: Estandar global sin hardcode de TZ local en public/app.js y validacion de formato (Local)
  const appJsTxt = fs.readFileSync(new URL('./public/app.js', import.meta.url), 'utf8');
  assert.ok(appJsTxt.includes('getTimezoneOffset()') && appJsTxt.includes('(Local)'), 'public/app.js debe convertir franjas 3h al huso horario local del navegador');
  const badTzRe = new RegExp(['\\bA' + 'RT\\b', 'UTC' + '-3', 'hora\\s+' + 'AR', 'Argen' + 'tina'].join('|'));
  assert.ok(!badTzRe.test(appJsTxt), 'public/app.js no debe contener hardcodes de geolocalizacion/TZ local');

  console.log('[OK] wow-ah-mcp probar.mjs: all Multi-AH, MCP & Red Team tests passed');
}

main();
