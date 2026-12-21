// charts.js -- Native interactive SVG charts for wow.czai.dev (strict CSP, zero inline styles, zero innerHTML).

const SVG_NS = 'http://www.w3.org/2000/svg';

export function svgEl(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v != null) node.setAttribute(k, String(v));
  }
  return node;
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = String(text);
  return node;
}

export function renderSparkline(points) {
  const pts = (Array.isArray(points) ? points : []).map(Number).filter(n => Number.isFinite(n) && n > 0);
  if (pts.length < 2) return el('span', 'muted', '-');
  const w = 72, h = 24, pad = 2;
  const min = Math.min(...pts);
  const max = Math.max(...pts);
  const span = Math.max(1, max - min);
  const xAt = i => pad + (i / (pts.length - 1)) * (w - pad * 2);
  const yAt = v => h - pad - ((v - min) / span) * (h - pad * 2);
  const poly = pts.map((v, i) => `${xAt(i).toFixed(1)},${yAt(v).toFixed(1)}`).join(' ');
  const up = pts[pts.length - 1] >= pts[0];
  const color = up ? 'var(--ok)' : 'var(--danger)';

  const svg = svgEl('svg', { viewBox: `0 0 ${w} ${h}`, class: 'spark-svg', 'aria-hidden': 'true' });
  svg.appendChild(svgEl('polyline', {
    fill: 'none',
    stroke: color,
    'stroke-width': '1.75',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    points: poly,
  }));
  const last = pts[pts.length - 1];
  svg.appendChild(svgEl('circle', {
    cx: xAt(pts.length - 1).toFixed(1),
    cy: yAt(last).toFixed(1),
    r: '2.2',
    fill: color,
  }));
  return svg;
}

export function renderDailyActivityChart(host, tipEl, serie, labels) {
  if (!serie || serie.length < 2) {
    host.replaceChildren(el('p', 'muted', labels.chartEmpty));
    if (tipEl) tipEl.textContent = '';
    return;
  }
  const w = 560, h = 210, padL = 36, padR = 16, padT = 18, padB = 26;
  const goldVals = serie.map(d => Number(d.oro_total || d.indice || 0));
  const salesVals = serie.map(d => Number(d.ventas_totales || 0));
  const minG = Math.min(...goldVals) * 0.9;
  const maxG = Math.max(...goldVals) * 1.08 || 100;
  const maxS = Math.max(...salesVals, 1);

  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const xAt = i => padL + (i / (serie.length - 1)) * plotW;
  const yGold = v => padT + plotH - ((v - minG) / Math.max(1, maxG - minG)) * plotH;
  const barW = Math.max(4, (plotW / serie.length) * 0.55);

  const svg = svgEl('svg', { viewBox: `0 0 ${w} ${h}`, role: 'img', 'aria-label': labels.chartTitle });
  const defs = svgEl('defs');
  const grad = svgEl('linearGradient', { id: 'dailyGoldGrad', x1: '0', y1: '0', x2: '0', y2: '1' });
  grad.append(
    svgEl('stop', { offset: '0%', 'stop-color': 'var(--accent)', 'stop-opacity': '0.24' }),
    svgEl('stop', { offset: '100%', 'stop-color': 'var(--accent)', 'stop-opacity': '0.01' })
  );
  defs.appendChild(grad);
  svg.appendChild(defs);

  for (const f of [0.25, 0.5, 0.75]) {
    const y = (padT + f * plotH).toFixed(1);
    svg.appendChild(svgEl('line', { x1: padL, y1: y, x2: w - padR, y2: y, stroke: 'var(--border)', 'stroke-dasharray': '3 3' }));
  }

  // Sales volume bars (bottom 38% of plot)
  serie.forEach((d, i) => {
    const sv = Number(d.ventas_totales || 0);
    const bh = (sv / maxS) * (plotH * 0.36);
    svg.appendChild(svgEl('rect', {
      x: (xAt(i) - barW / 2).toFixed(1),
      y: (padT + plotH - bh).toFixed(1),
      width: barW.toFixed(1),
      height: bh.toFixed(1),
      rx: '2',
      fill: 'var(--ok)',
      opacity: '0.28',
    }));
  });

  const pts = serie.map((d, i) => `${xAt(i).toFixed(1)},${yGold(Number(d.oro_total || d.indice || 0)).toFixed(1)}`).join(' ');
  const areaPts = `${xAt(0).toFixed(1)},${(padT + plotH).toFixed(1)} ${pts} ${xAt(serie.length - 1).toFixed(1)},${(padT + plotH).toFixed(1)}`;
  svg.appendChild(svgEl('polygon', { fill: 'url(#dailyGoldGrad)', points: areaPts }));
  svg.appendChild(svgEl('polyline', { fill: 'none', stroke: 'var(--accent)', 'stroke-width': '2.4', 'stroke-linejoin': 'round', points: pts }));

  const formatTip = d => {
    const g = Math.round(Number(d.oro_total || 0) / 10000);
    const v = Number(d.ventas_totales || 0);
    const p = Number(d.publicaciones || 0);
    return `${d.dia} · ${g.toLocaleString()}g · ${v.toLocaleString()} ${labels.unitsShort} · ${p.toLocaleString()} ${labels.listingsShort}`;
  };

  if (tipEl && serie.length) tipEl.textContent = formatTip(serie[serie.length - 1]);

  serie.forEach((d, i) => {
    const cx = xAt(i).toFixed(1);
    const cy = yGold(Number(d.oro_total || d.indice || 0)).toFixed(1);
    const hit = svgEl('circle', { cx, cy, r: '10', fill: 'transparent', class: 'scatter-dot', tabindex: '0' });
    const dot = svgEl('circle', { cx, cy, r: '3.2', fill: 'var(--accent)', 'pointer-events': 'none' });
    const show = () => { if (tipEl) tipEl.textContent = formatTip(d); };
    hit.addEventListener('mouseenter', show);
    hit.addEventListener('focus', show);
    hit.addEventListener('click', show);
    svg.append(dot, hit);

    if (i === 0 || i === serie.length - 1 || i === Math.floor(serie.length / 2)) {
      const lbl = svgEl('text', {
        x: cx,
        y: h - 6,
        'text-anchor': 'middle',
        fill: 'currentColor',
        opacity: '0.68',
        'font-size': '11',
      });
      lbl.textContent = String(d.dia || '').slice(5);
      svg.appendChild(lbl);
    }
  });

  host.replaceChildren(svg);
}

export function renderScatterChart(host, tipEl, legendEl, items, labels, onItemClick) {
  const valid = (Array.isArray(items) ? items : []).filter(it => it && it.ventas_24h > 0 && it.delta_7d != null);
  if (valid.length < 3) {
    host.replaceChildren(el('p', 'muted', labels.chartEmpty));
    if (tipEl) tipEl.textContent = '';
    if (legendEl) legendEl.replaceChildren();
    return;
  }

  const w = 560, h = 215, padL = 38, padR = 16, padT = 16, padB = 34;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const clampX = v => Math.max(-60, Math.min(80, Number(v || 0)));
  const xAt = v => padL + ((clampX(v) + 60) / 140) * plotW;
  const maxSqrt = Math.max(...valid.map(d => Math.sqrt(Number(d.ventas_24h || 1))), 2);
  const yAt = v => padT + plotH - (Math.sqrt(Math.max(1, Number(v || 1))) / maxSqrt) * plotH;

  const svg = svgEl('svg', { viewBox: `0 0 ${w} ${h}`, role: 'img', 'aria-label': labels.scatterTitle });

  // Zero delta reference line (fair 7d median)
  const xZero = xAt(0).toFixed(1);
  svg.appendChild(svgEl('line', { x1: xZero, y1: padT, x2: xZero, y2: padT + plotH, stroke: 'var(--border-strong)', 'stroke-dasharray': '4 3' }));
  for (const f of [0.25, 0.5, 0.75]) {
    const y = (padT + f * plotH).toFixed(1);
    svg.appendChild(svgEl('line', { x1: padL, y1: y, x2: w - padR, y2: y, stroke: 'var(--border)' }));
  }

  // Axis labels (>= 11px)
  for (const [val, txt] of [[-55, '-55%'], [0, '0% (7d)'], [70, '+70%']]) {
    const t = svgEl('text', { x: xAt(val).toFixed(1), y: h - 8, 'text-anchor': 'middle', fill: 'currentColor', opacity: '0.78', 'font-size': '13' });
    t.textContent = txt;
    svg.appendChild(t);
  }

  const colorFor = it => {
    if (it.senal === 'VALLE') return 'var(--ok)';
    if (it.senal === 'PICO') return 'var(--warn)';
    return 'var(--accent)';
  };
  const fmtDot = it => `${it.nombre} · ${Number(it.delta_7d).toFixed(1)}% vs 7d · ${it.ventas_24h} ${labels.unitsShort}/24h`;

  if (tipEl && valid[0]) tipEl.textContent = fmtDot(valid[0]);

  for (const it of valid) {
    const cx = xAt(it.delta_7d).toFixed(1);
    const cy = yAt(it.ventas_24h).toFixed(1);
    const r = Math.max(4, Math.min(9, 3.2 + Math.log10(Math.max(10, Number(it.oro_24h || 10000))) * 0.8)).toFixed(1);
    const dot = svgEl('circle', {
      cx,
      cy,
      r,
      fill: colorFor(it),
      opacity: '0.82',
      stroke: 'var(--bg-surface)',
      'stroke-width': '1',
      class: 'scatter-dot',
      tabindex: '0',
    });
    const show = () => { if (tipEl) tipEl.textContent = fmtDot(it); };
    dot.addEventListener('mouseenter', show);
    dot.addEventListener('focus', show);
    dot.addEventListener('click', () => onItemClick(it.item_id));
    svg.appendChild(dot);
  }

  host.replaceChildren(svg);

  if (legendEl) {
    const itemsLeg = [
      ['is-valle', labels.sigValle],
      ['is-pico', labels.sigPico],
      ['is-estable', labels.sigEstable],
    ].map(([cls, txt]) => {
      const span = el('span', 'legend-item');
      span.append(el('span', `legend-dot ${cls}`), document.createTextNode(txt));
      return span;
    });
    legendEl.replaceChildren(...itemsLeg);
  }
}

export function renderMoversAndSectors({ upEl, downEl, secEl, moversUp, moversDown, sectores, labels, sectorLabelFn, moneyNodeFn, deltaNodeFn, onItemClick }) {
  const fillList = (ul, list) => {
    if (!ul) return;
    if (!list || !list.length) {
      ul.replaceChildren(el('li', 'muted', labels.emptyRows));
      return;
    }
    const nodes = list.slice(0, 6).map(it => {
      const li = document.createElement('li');
      const btn = el('button', 'mover-btn');
      btn.type = 'button';
      btn.appendChild(el('span', 'mover-name', it.nombre));
      const meta = el('span', 'mover-meta');
      meta.append(moneyNodeFn(it.precio_min), deltaNodeFn(it.delta_24h));
      btn.appendChild(meta);
      btn.addEventListener('click', () => onItemClick(it.item_id));
      li.appendChild(btn);
      return li;
    });
    ul.replaceChildren(...nodes);
  };

  fillList(upEl, moversUp);
  fillList(downEl, moversDown);

  if (secEl) {
    const topSecs = (sectores || []).slice(0, 6);
    const totalGold = Math.max(1, topSecs.reduce((s, r) => s + Number(r.oro_24h || 0), 0));
    const rows = topSecs.map(s => {
      const pct = Math.max(2, Math.round((Number(s.oro_24h || 0) / totalGold) * 100));
      const g = Math.round(Number(s.oro_24h || 0) / 10000);
      const wrap = el('div', 'sector-bar-row');
      const head = el('div', 'sector-bar-head');
      head.append(el('span', '', sectorLabelFn(s.sector)), el('span', 'mono-num', `${pct}% (${g.toLocaleString()}g)`));
      const track = el('div', 'sector-bar-track');
      const barSvg = svgEl('svg', { viewBox: '0 0 100 6', preserveAspectRatio: 'none', width: '100%', height: '6', 'aria-hidden': 'true' });
      barSvg.appendChild(svgEl('rect', { x: '0', y: '0', width: String(pct), height: '6', rx: '3', fill: 'var(--accent)' }));
      track.appendChild(barSvg);
      wrap.append(head, track);
      return wrap;
    });
    secEl.replaceChildren(...rows);
  }
}

export function renderItemHistoryChart(host, tipEl, historia, med7d, labels, moneyTxtFn) {
  const pts = (Array.isArray(historia) ? historia : []).filter(h => Number(h.minimo || h.normal || 0) > 0);
  if (pts.length < 2) {
    host.replaceChildren(el('p', 'muted', labels.chartEmpty));
    if (tipEl) tipEl.textContent = '';
    return;
  }

  const w = 660, h = 175, padL = 16, padR = 16, padT = 14, padB = 24;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const prices = pts.map(p => Number(p.minimo || p.normal || 0));
  const sales = pts.map(p => Number(p.ventas || 0));
  const med = Number(med7d || 0);
  const allP = med > 0 ? [...prices, med] : prices;
  const minP = Math.min(...allP) * 0.9;
  const maxP = Math.max(...allP) * 1.08 || 100;
  const maxS = Math.max(...sales, 1);

  const xAt = i => padL + (i / (pts.length - 1)) * plotW;
  const yAt = v => padT + plotH - ((v - minP) / Math.max(1, maxP - minP)) * plotH;
  const barW = Math.max(5, (plotW / pts.length) * 0.48);

  const svg = svgEl('svg', { viewBox: `0 0 ${w} ${h}`, role: 'img', 'aria-label': labels.itemChartAria });

  for (const f of [0.25, 0.5, 0.75]) {
    const y = (padT + f * plotH).toFixed(1);
    svg.appendChild(svgEl('line', { x1: padL, y1: y, x2: w - padR, y2: y, stroke: 'var(--border)' }));
  }

  // Sales bars at bottom
  pts.forEach((p, i) => {
    const bh = (Number(p.ventas || 0) / maxS) * (plotH * 0.34);
    svg.appendChild(svgEl('rect', {
      x: (xAt(i) - barW / 2).toFixed(1),
      y: (padT + plotH - bh).toFixed(1),
      width: barW.toFixed(1),
      height: bh.toFixed(1),
      rx: '2',
      fill: 'var(--accent)',
      opacity: '0.25',
    }));
  });

  // 7-day median dashed reference line
  if (med > 0) {
    const ym = yAt(med).toFixed(1);
    svg.appendChild(svgEl('line', { x1: padL, y1: ym, x2: w - padR, y2: ym, stroke: 'var(--warn)', 'stroke-width': '1.5', 'stroke-dasharray': '5 4' }));
  }

  const linePts = pts.map((p, i) => `${xAt(i).toFixed(1)},${yAt(Number(p.minimo || p.normal || 0)).toFixed(1)}`).join(' ');
  svg.appendChild(svgEl('polyline', { fill: 'none', stroke: 'var(--ok)', 'stroke-width': '2.4', 'stroke-linejoin': 'round', points: linePts }));

  const fmtTip = p => `${p.dia} · Min ${moneyTxtFn(p.minimo || p.normal)} · ${p.ventas ?? 0} ${labels.unitsShort} · ${p.publicadas ?? 0} ${labels.listingsShort}`;
  if (tipEl) tipEl.textContent = fmtTip(pts[pts.length - 1]);

  pts.forEach((p, i) => {
    const cx = xAt(i).toFixed(1);
    const cy = yAt(Number(p.minimo || p.normal || 0)).toFixed(1);
    const dot = svgEl('circle', { cx, cy, r: '3', fill: 'var(--ok)', 'pointer-events': 'none' });
    const hit = svgEl('circle', { cx, cy, r: '10', fill: 'transparent', class: 'scatter-dot', tabindex: '0' });
    const show = () => { if (tipEl) tipEl.textContent = fmtTip(p); };
    hit.addEventListener('mouseenter', show);
    hit.addEventListener('focus', show);
    hit.addEventListener('click', show);
    svg.append(dot, hit);

    if (i === 0 || i === pts.length - 1 || i === Math.floor(pts.length / 2)) {
      const lbl = svgEl('text', { x: cx, y: h - 6, 'text-anchor': 'middle', fill: 'currentColor', opacity: '0.7', 'font-size': '11' });
      lbl.textContent = String(p.dia || '').slice(5);
      svg.appendChild(lbl);
    }
  });

  host.replaceChildren(svg);
}

export function renderCompareChart(host, tipEl, legendEl, items, mode, labels, moneyTxtFn) {
  const valid = (Array.isArray(items) ? items : []).filter(it => Array.isArray(it.serie) && it.serie.length >= 2);
  if (!valid.length) {
    host.replaceChildren(el('p', 'muted', labels.chartEmpty));
    if (tipEl) tipEl.textContent = '';
    if (legendEl) legendEl.replaceChildren();
    return;
  }

  const allDates = [...new Set(valid.flatMap(it => it.serie.map(s => s.dia)))].sort();
  const w = 660, h = 230, padL = 42, padR = 16, padT = 18, padB = 26;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const colors = ['var(--accent)', 'var(--ok)', 'var(--warn)', 'var(--danger)'];

  const getVal = pt => mode === 'gold' ? Number(pt.minimo || 0) / 10000 : Number(pt.pct_vs_start || 0);
  const allVals = valid.flatMap(it => it.serie.map(getVal));
  const minV = Math.min(...allVals);
  const maxV = Math.max(...allVals);
  const span = Math.max(1, maxV - minV);

  const xByDia = dia => {
    const idx = allDates.indexOf(dia);
    return padL + (idx / Math.max(1, allDates.length - 1)) * plotW;
  };
  const yAt = v => padT + plotH - ((v - minV) / span) * plotH;

  const svg = svgEl('svg', { viewBox: `0 0 ${w} ${h}`, role: 'img', 'aria-label': labels.compareTitle });
  for (const f of [0, 0.25, 0.5, 0.75, 1]) {
    const y = (padT + f * plotH).toFixed(1);
    svg.appendChild(svgEl('line', { x1: padL, y1: y, x2: w - padR, y2: y, stroke: 'var(--border)' }));
    const valAtY = maxV - f * span;
    const t = svgEl('text', { x: padL - 6, y: Number(y) + 4, 'text-anchor': 'end', fill: 'currentColor', opacity: '0.7', 'font-size': '11' });
    t.textContent = mode === 'gold' ? `${valAtY.toFixed(1)}g` : `${valAtY > 0 ? '+' : ''}${valAtY.toFixed(0)}%`;
    svg.appendChild(t);
  }

  valid.forEach((it, idx) => {
    const col = colors[idx % colors.length];
    const pts = it.serie.map(pt => `${xByDia(pt.dia).toFixed(1)},${yAt(getVal(pt)).toFixed(1)}`).join(' ');
    svg.appendChild(svgEl('polyline', { fill: 'none', stroke: col, 'stroke-width': '2.2', 'stroke-linejoin': 'round', points: pts }));
    it.serie.forEach(pt => {
      const hit = svgEl('circle', {
        cx: xByDia(pt.dia).toFixed(1),
        cy: yAt(getVal(pt)).toFixed(1),
        r: '8',
        fill: 'transparent',
        class: 'scatter-dot',
      });
      const show = () => {
        if (!tipEl) return;
        tipEl.textContent = `${it.nombre} (${pt.dia}) · ${moneyTxtFn(pt.minimo)} (${pt.pct_vs_start > 0 ? '+' : ''}${pt.pct_vs_start}%) · ${pt.ventas ?? 0} ${labels.unitsShort}`;
      };
      hit.addEventListener('mouseenter', show);
      hit.addEventListener('click', show);
      svg.appendChild(hit);
    });
  });

  allDates.forEach((dia, i) => {
    if (i === 0 || i === allDates.length - 1 || i === Math.floor(allDates.length / 2)) {
      const lbl = svgEl('text', { x: xByDia(dia).toFixed(1), y: h - 6, 'text-anchor': 'middle', fill: 'currentColor', opacity: '0.7', 'font-size': '11' });
      lbl.textContent = dia.slice(5);
      svg.appendChild(lbl);
    }
  });

  host.replaceChildren(svg);

  if (legendEl) {
    const leg = valid.map((it, idx) => {
      const span = el('span', 'legend-item');
      span.append(el('span', `legend-dot is-c${idx % 4}`), document.createTextNode(`${it.nombre} (${moneyTxtFn(it.precio_min)})`));
      return span;
    });
    legendEl.replaceChildren(...leg);
  }
}
