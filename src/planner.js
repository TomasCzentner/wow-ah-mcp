// planner.js -- Deterministic WoW Forever profession leveling & T2 order planner for Remote MCP.
import { PROFS_MAP, getItemMeta, getRecipesForProf, resolveProfId } from './recipes.js';

export function formatPlata(cobre) {
  if (cobre == null || !Number.isFinite(Number(cobre))) return '-';
  const neg = Number(cobre) < 0;
  const n = Math.abs(Math.round(Number(cobre)));
  const g = Math.floor(n / 10000);
  const s = Math.floor((n % 10000) / 100);
  const c = n % 100;
  const out = `${g ? `${g}g ` : ''}${s || g ? `${s}s ` : ''}${c}c`;
  return neg ? `-${out}` : out;
}

export function generarAuctionatorShoppingList(nombreLista, itemsSubasta = []) {
  const safeName = String(nombreLista || 'WoW Forever Plan').replace(/["^\r\n]/g, ' ').trim();
  const names = itemsSubasta
    .map(i => String(i.nombre || '').replace(/["^\r\n]/g, '').trim())
    .filter(Boolean);
  if (!names.length) return '';
  return [safeName, ...names].map(n => `"${n}"`).join('^');
}

export function generarOrdenT2Compacta({ profesion, marketId, comprar = [], pasos = [] }) {
  const safeProf = String(profesion || 'Tailoring').replace(/[|\r\n]/g, '');
  const safeMkt = String(marketId || 'forever-us-alliance-110').replace(/[|\r\n]/g, '');
  const buyStr = comprar.map(c => `${c.item_id}:${c.cantidad}`).join(',');
  const craftStr = pasos.map(p => `${p.spell}:${p.cantidad}`).join(',');
  return `T2|v1|${safeProf}|${safeMkt}|${buyStr}|${craftStr}`;
}

export function evaluarPisoAlcista(historia = [], item = {}) {
  const pub = Number(item?.publicadas || 0);
  const v4 = Number(item?.ventas_4h || 0);
  const v24 = Number(item?.ventas_24h || 0);
  const precioMin = Number(item?.precio_min || 0);
  const med7d = Number(item?.precio_med_7d || 0);
  if (pub < 200 || (v4 <= 0 && v24 < 20) || precioMin <= 0 || med7d <= 0) return null;

  const pts = (Array.isArray(historia) ? historia : [])
    .map(h => Number(h?.minimo || 0))
    .filter(v => v > 0);
  if (pts.length < 7) return null;

  const ult2 = pts.slice(-2);
  if (ult2.some(v => v < med7d) || precioMin < med7d * 1.05) return null;

  const sorted = [...pts].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const p50 = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  const devs = pts.map(v => Math.abs(v - p50)).sort((a, b) => a - b);
  const mad = devs.length % 2 ? devs[mid] : (devs[mid - 1] + devs[mid]) / 2;
  const meanAd = devs.reduce((s, d) => s + d, 0) / devs.length;
  const sigmaRob = mad > 0 ? 1.4826 * mad : (meanAd > 0 ? 1.2533 * meanAd : 0);
  if (sigmaRob <= 0) return null;

  let cusum = 0;
  for (const v of pts.slice(-7)) {
    const z = (v - p50) / sigmaRob;
    cusum = Math.max(0, cusum + z - 0.5);
  }
  const zNow = (precioMin - p50) / sigmaRob;
  const confirmado = cusum >= 3.5 || (zNow >= 1.5 && ult2.every(v => v >= p50));
  if (!confirmado) return null;

  return {
    activo: true,
    code: 'floor_shifted_up',
    label_en: 'Higher price floor',
    label_es: 'Nuevo piso de precio',
    message_en: "Recent daily lows stayed above the 7-day average on active volume. Avoid waiting for last week's lows; look for intraday dips instead.",
    message_es: 'Los mínimos diarios recientes se sostuvieron por encima del promedio de 7 días con buen volumen. No esperes los precios bajos de la semana pasada; busca caídas dentro del día.',
  };
}

export function evaluarCompresionMargen({ costoMats, item, historiaItem = [] } = {}) {
  const costo = Number(costoMats || 0);
  const precioMin = Number(item?.precio_min || 0);
  const med7d = Number(item?.precio_med_7d || 0);
  const v4 = Number(item?.ventas_4h || 0);
  const v24 = Number(item?.ventas_24h || 0);
  const pub = Number(item?.publicadas || 0);
  const d24 = item?.delta_24h != null ? Number(item.delta_24h) : null;
  if (costo <= 0 || precioMin <= 0 || v4 < 20) return null;

  const ventaNeta = Math.round(precioMin * 0.95);
  if (ventaNeta >= costo) return null;

  // Exclude chronically negative recipes (e.g. leveling / skill-up dumping)
  const pts = (Array.isArray(historiaItem) ? historiaItem : [])
    .map(h => Number(h?.minimo || 0))
    .filter(v => v > 0);
  if (pts.length >= 3) {
    const posDias = pts.filter(v => Math.round(v * 0.95) >= costo).length;
    if (posDias / pts.length < 0.30) return null;
  } else if (med7d > 0 && Math.round(med7d * 0.95) < costo * 0.95) {
    return null;
  }

  const draining = (d24 != null && d24 <= 0) || (pub > 0 && v24 >= pub * 0.15);
  if (!draining) return null;

  return {
    activo: true,
    code: 'margin_squeezed_draining',
    label_en: 'Squeezed craft margin (stock draining)',
    label_es: 'Margen comprimido (stock bajando)',
    message_en: 'Crafted price is below current material cost while active listings are selling down. Hold raw materials or wait for a price rebound before crafting.',
    message_es: 'El producto cotiza por debajo del costo actual de sus materiales mientras baja el stock publicado. Conviene guardar los materiales o esperar un rebote antes de fabricar.',
  };
}

export async function planificarProfesion(db, args = {}, marketObj) {
  const profId = resolveProfId(args.profesion);
  if (!profId) {
    return {
      isError: true,
      text: `Unknown profession "${String(args.profesion || '').slice(0, 40)}". Supported: ${Object.values(PROFS_MAP).join(', ')}.`,
    };
  }
  const profName = PROFS_MAP[profId];
  const rangoActual = Math.max(1, Math.min(299, Math.trunc(Number(args.rango_actual ?? 1))));
  const rangoObjetivo = Math.max(rangoActual + 1, Math.min(300, Math.trunc(Number(args.rango_objetivo ?? 300))));
  const soloTrainer = Boolean(args.incluir_solo_trainer);
  const marketId = marketObj.market_id;

  const conocidasSet = new Set(
    (Array.isArray(args.recetas_conocidas) ? args.recetas_conocidas : [])
      .map(v => String(v || '').trim().toLowerCase())
      .filter(Boolean)
  );

  const todasRecetas = getRecipesForProf(profId).filter(
    r => r.grey > rangoActual && r.learn < rangoObjetivo && (!soloTrainer || r.src === 't' || conocidasSet.has(String(r.spell)) || conocidasSet.has(r.nombre.toLowerCase()))
  );

  const idSet = new Set();
  for (const r of todasRecetas) {
    if (r.crea) idSet.add(r.crea);
    if (r.receta) idSet.add(r.receta);
    for (const m of r.mats) idSet.add(m.id);
  }

  const ahMap = new Map();
  const allIds = [...idSet];
  for (let i = 0; i < allIds.length; i += 200) {
    const chunk = allIds.slice(i, i + 200);
    const ph = chunk.map(() => '?').join(',');
    const { results } = await db
      .prepare(`SELECT item_id, precio_min, ventas_4h, ventas_24h, reset_falso, senal FROM items_mercado WHERE market_id = ? AND item_id IN (${ph})`)
      .bind(marketId, ...chunk)
      .all();
    for (const row of results || []) ahMap.set(Number(row.item_id), row);
  }

  const precioCompraMat = id => {
    const meta = getItemMeta(id);
    const ah = ahMap.get(id);
    const vendor = meta?.vendor > 0 ? meta.vendor : null;
    const ahMin = ah?.precio_min > 0 ? Number(ah.precio_min) : null;
    if (vendor != null && ahMin != null) return { precio: Math.min(vendor, ahMin), fuente: vendor <= ahMin ? 'vendor' : 'ah' };
    if (vendor != null) return { precio: vendor, fuente: 'vendor' };
    if (ahMin != null) return { precio: ahMin, fuente: 'ah' };
    return { precio: null, fuente: 'missing' };
  };

  const costoReceta = r => {
    let total = 0;
    for (const m of r.mats) {
      const p = precioCompraMat(m.id);
      if (p.precio == null) return null;
      total += p.precio * m.n;
    }
    return total;
  };

  const recuperoUnitario = (r, cant) => {
    const meta = getItemMeta(r.crea);
    const vendorSell = meta?.sell || 0;
    if (!r.crea || meta?.bop) return { valor: vendorSell, fuente: 'vendor_bop', vtas4h: 0 };
    const ah = ahMap.get(r.crea);
    if (!ah || ah.reset_falso === 1 || ah.senal === 'RESET_FALSO' || Number(ah.ventas_4h || 0) <= 0) {
      return { valor: vendorSell, fuente: 'vendor_sin_vtas4h', vtas4h: Number(ah?.ventas_4h || 0) };
    }
    const v4 = Number(ah.ventas_4h || 0);
    if (cant > v4 * 0.5) {
      // Partial liquidity: value excess crafts at vendor sell to prevent Fake-Gain recommendations
      const vendibles = Math.floor(v4 * 0.5);
      const ahNet = Math.round(Number(ah.precio_min) * 0.95) * (r.qty || 1);
      const avg = Math.round((vendibles * ahNet + Math.max(0, cant - vendibles) * vendorSell) / Math.max(1, cant));
      return { valor: avg, fuente: 'ah_parcial', vtas4h: v4 };
    }
    return { valor: Math.round(Number(ah.precio_min) * 0.95) * (r.qty || 1), fuente: 'ah_liquido', vtas4h: v4 };
  };

  const pasos = [];
  const patronesUsados = new Map();
  let cur = rangoActual;
  let guard = 0;

  while (cur < rangoObjetivo && guard < 40) {
    guard++;
    const metaTramo = Math.min(rangoObjetivo, cur + 15);
    let mejor = null;

    for (const r of todasRecetas) {
      if (r.learn > cur || r.grey <= cur) continue;
      const costU = costoReceta(r);
      if (costU == null) continue;
      let patCost = 0;
      const yaSabida = r.src === 't' || conocidasSet.has(String(r.spell)) || conocidasSet.has(r.nombre.toLowerCase()) || patronesUsados.has(r.receta);
      if (!yaSabida && r.receta > 0) {
        const patAh = ahMap.get(r.receta);
        const patMeta = getItemMeta(r.receta);
        patCost = patAh?.precio_min || patMeta?.vendor || 0;
        if (patCost === 0 && r.src === 'r') continue; // unobtainable / unlisted rare pattern
      }

      const hasta = Math.min(metaTramo, r.grey);
      const pts = Math.max(1, hasta - cur);
      const factor = cur < r.yellow ? 1.0 : cur < Math.floor((r.yellow + r.grey) / 2) ? 1.35 : 2.1;
      const cant = Math.max(1, Math.ceil(pts * factor));
      const rec = recuperoUnitario(r, cant);
      const netoTotal = (costU - rec.valor) * cant + patCost;
      const costoPorPunto = netoTotal / pts;

      if (!mejor || costoPorPunto < mejor.costoPorPunto) {
        mejor = { r, cur, hasta, cant, costU, rec, patCost, yaSabida, costoPorPunto };
      }
    }

    if (!mejor) break;
    if (!mejor.yaSabida && mejor.r.receta > 0) patronesUsados.set(mejor.r.receta, mejor.patCost);
    const marginSignal = evaluarCompresionMargen({
      costoMats: mejor.costU,
      item: ahMap.get(mejor.r.crea),
    });
    pasos.push({
      rango_inicio: mejor.cur,
      rango_fin: mejor.hasta,
      receta: mejor.r.nombre,
      spell: mejor.r.spell,
      crea: mejor.r.crea,
      cantidad: mejor.cant,
      src: mejor.r.src,
      patron_id: mejor.r.receta || null,
      costo_unitario_cobre: mejor.costU,
      recupero_unitario_cobre: mejor.rec.valor,
      fuente_recupero: mejor.rec.fuente,
      ah_vtas_4h: mejor.rec.vtas4h,
      ...(marginSignal ? { margin_signal: marginSignal } : {}),
    });
    cur = mejor.hasta;
  }

  // Aggregate raw mats minus player stock
  const stockMap = new Map();
  for (const s of Array.isArray(args.stock) ? args.stock : []) {
    if (!s || typeof s !== 'object') continue;
    const c = Math.max(0, Math.trunc(Number(s.cant || 0)));
    if (s.item_id) stockMap.set(Number(s.item_id), (stockMap.get(Number(s.item_id)) || 0) + c);
  }

  const reqMats = new Map();
  for (const p of pasos) {
    const rec = todasRecetas.find(x => x.spell === p.spell);
    if (!rec) continue;
    for (const m of rec.mats) {
      reqMats.set(m.id, (reqMats.get(m.id) || 0) + m.n * p.cantidad);
    }
  }
  for (const patId of patronesUsados.keys()) {
    reqMats.set(patId, (reqMats.get(patId) || 0) + 1);
  }

  const comprarSubasta = [];
  const comprarVendedor = [];
  let costoTotal = 0;

  for (const [id, totalReq] of reqMats.entries()) {
    const tiene = stockMap.get(id) || 0;
    const falta = Math.max(0, totalReq - tiene);
    if (falta <= 0) continue;
    const meta = getItemMeta(id);
    const nombre = meta?.nombre || `Item #${id}`;
    const p = precioCompraMat(id);
    const u = p.precio || 0;
    costoTotal += u * falta;
    if (p.fuente === 'vendor') {
      comprarVendedor.push({ item_id: id, nombre, cantidad: falta, precio_vendor_cobre: u });
    } else {
      comprarSubasta.push({ item_id: id, nombre, cantidad: falta, precio_min_cobre: u });
    }
  }

  const recuperoEstimado = pasos.reduce((s, p) => s + p.recupero_unitario_cobre * p.cantidad, 0);
  const costoNeto = costoTotal - recuperoEstimado;
  const presupuestoOro = args.presupuesto_oro != null ? Number(args.presupuesto_oro) : null;
  const presupuestoOk = presupuestoOro == null || (costoTotal / 10000) <= presupuestoOro;

  const auctionatorList = generarAuctionatorShoppingList(`WoW Forever ${profName} ${rangoActual}-${cur}`, comprarSubasta);
  const t2Order = generarOrdenT2Compacta({
    profesion: profName,
    marketId,
    comprar: [...comprarSubasta, ...comprarVendedor],
    pasos,
  });

  const resumenPasos = pasos
    .map(p => `- ${p.rango_inicio}->${p.rango_fin}: ${p.receta} x${p.cantidad} (cost ${formatPlata(p.costo_unitario_cobre)}/ea, recovery ${formatPlata(p.recupero_unitario_cobre)} [${p.fuente_recupero}, 4h=${p.ah_vtas_4h}]${p.margin_signal ? ` | Note: ${p.margin_signal.label_en}` : ''})`)
    .join('\n');

  return {
    isError: false,
    text: `${profName} ${rangoActual}->${cur} (${marketObj.realm_label})\nTotal buy cost: ${formatPlata(costoTotal)} | Estimated recovery: ${formatPlata(recuperoEstimado)} | Net cost: ${formatPlata(costoNeto)}\n\nSteps:\n${resumenPasos || '(no reachable recipes found)'}\n\nAuctionator Shopping List:\n${auctionatorList || '(none)'}\n\nT2 Compact Order:\n${t2Order}`,
    data: {
      market_id: marketId,
      profesion: profName,
      rango_actual: rangoActual,
      rango_alcanzado: cur,
      rango_objetivo: rangoObjetivo,
      costo_total_cobre: costoTotal,
      recupero_estimado_cobre: recuperoEstimado,
      costo_neto_cobre: costoNeto,
      presupuesto_ok: presupuestoOk,
      pasos,
      comprar_subasta: comprarSubasta,
      comprar_vendedor: comprarVendedor,
      auctionator_shopping_list: auctionatorList,
      t2_order_compact: t2Order,
    },
  };
}

export function construirCraftInfo(itemId, priceMap) {
  const targetId = Number(itemId);
  if (!targetId || !priceMap) return null;
  let best = null;
  for (const [profIdStr, profName] of Object.entries(PROFS_MAP)) {
    const recipes = getRecipesForProf(Number(profIdStr));
    for (const r of recipes) {
      if (r.crea !== targetId) continue;
      let costoTotal = 0;
      let completo = true;
      const materiales = [];
      for (const m of r.mats) {
        const meta = getItemMeta(m.id);
        const row = priceMap.get(m.id);
        let unit = 0;
        let fuente = 'ah';
        if (meta && meta.vendor > 0 && (!row || meta.vendor <= row.precio_min)) {
          unit = meta.vendor;
          fuente = 'vendor';
        } else if (row && row.precio_min > 0) {
          unit = row.precio_min;
        } else {
          completo = false;
          break;
        }
        costoTotal += unit * m.n;
        materiales.push({
          item_id: m.id,
          nombre: row?.nombre || meta?.nombre || `Item #${m.id}`,
          qty: m.n,
          precio_unit: unit,
          fuente,
        });
      }
      if (!completo || costoTotal <= 0) continue;
      const outRow = priceMap.get(targetId);
      const ventaBruta = outRow?.precio_min || 0;
      const qtyOut = Math.max(1, r.qty || 1);
      const costoUnit = Math.round(costoTotal / qtyOut);
      const ventaNeta = ventaBruta > 0 ? Math.round(ventaBruta * 0.95) : 0;
      const margenNeto = ventaNeta > 0 ? ventaNeta - costoUnit : null;
      const margenPct = margenNeto != null && costoUnit > 0 ? Math.round((margenNeto / costoUnit) * 1000) / 10 : null;
      if (!best || (margenNeto ?? -Infinity) > (best.margen_neto ?? -Infinity)) {
        best = {
          profesion: profName,
          spell_id: r.spell,
          receta: r.nombre,
          qty_out: qtyOut,
          costo_mats: costoUnit,
          venta_bruta: ventaBruta,
          venta_neta: ventaNeta,
          margen_neto: margenNeto,
          margen_pct: margenPct,
          materiales,
        };
      }
    }
  }
  return best;
}

export async function listarMargenesCrafteo(db, marketId, { prof = null, limite = 40 } = {}) {
  const { results } = await db
    .prepare('SELECT item_id, nombre, sector, precio_min, precio_med_7d, delta_24h, delta_7d, publicadas, ventas_24h, ventas_4h, reset_falso, senal FROM items_mercado WHERE market_id = ?')
    .bind(marketId)
    .all();
  const priceMap = new Map();
  for (const r of results || []) priceMap.set(Number(r.item_id), r);

  const profFilterId = prof ? resolveProfId(prof) : null;
  const seenItems = new Map();
  for (const [profIdStr, profName] of Object.entries(PROFS_MAP)) {
    const pid = Number(profIdStr);
    if (profFilterId && pid !== profFilterId) continue;
    for (const r of getRecipesForProf(pid)) {
      const outRow = priceMap.get(r.crea);
      if (!outRow || outRow.reset_falso || outRow.precio_min <= 0 || outRow.ventas_24h < 2) continue;
      const meta = getItemMeta(r.crea);
      if (meta?.bop) continue;
      const info = construirCraftInfo(r.crea, priceMap);
      if (!info || info.margen_neto == null || info.margen_neto <= 0) continue;
      const prev = seenItems.get(r.crea);
      if (!prev || info.margen_neto > prev.margen_neto) {
        seenItems.set(r.crea, {
          item_id: r.crea,
          nombre: outRow.nombre,
          sector: outRow.sector,
          profesion: profName,
          spell_id: info.spell_id,
          receta: info.receta,
          precio_min: outRow.precio_min,
          precio_med_7d: outRow.precio_med_7d,
          ventas_24h: outRow.ventas_24h,
          ventas_4h: outRow.ventas_4h,
          publicadas: outRow.publicadas,
          delta_24h: outRow.delta_24h,
          delta_7d: outRow.delta_7d,
          senal: outRow.senal,
          costo_mats: info.costo_mats,
          venta_neta: info.venta_neta,
          margen_neto: info.margen_neto,
          margen_pct: info.margen_pct,
          materiales: info.materiales,
        });
      }
    }
  }
  return [...seenItems.values()]
    .sort((a, b) => (b.margen_neto - a.margen_neto) || (b.ventas_24h - a.ventas_24h))
    .slice(0, Math.min(80, Math.max(1, Number(limite) || 40)));
}

export function generarWowAhChartPayload(det) {
  if (!det || !det.item_id) return '';
  const safeName = String(det.nombre || `Item ${det.item_id}`).replace(/[|\r\n]/g, ' ').trim();
  const prices = (det.historia || [])
    .slice(-14)
    .map(h => Math.max(0, Math.round(Number(h.minimo || h.normal || 0))));
  const blocks = (det.bloques_3h || []).map(b => Math.max(0, Math.round(Number(b.precio_min_med || 0))));
  const sig = det.reset_falso ? 'RESET_FALSO' : (det.senal || 'ESTABLE');
  return [
    '!WCHART',
    'v1',
    det.item_id,
    safeName,
    Math.round(Number(det.precio_min || 0)),
    Math.round(Number(det.precio_med_7d || 0)),
    sig,
    det.mejor_compra_bloque || '-',
    det.mejor_venta_bloque || '-',
    prices.join(','),
    blocks.join(','),
  ].join('|');
}
