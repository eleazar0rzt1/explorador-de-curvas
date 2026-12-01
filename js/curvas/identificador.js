// 🎯 Identificar curva: medidas que sí se pueden tomar con el transportador en marcha.
//
// - Cinta flexible por el bastidor interior (arco) + distancia de esa cara al centro de la 1ª cadena (d).
// - Cinta flexible por el bastidor exterior (arco) + grosor de la lámina (t) + ancho de la curva (W).
// - Opcional: separación entre las dos cintas en el tramo recto (S) y flexómetros desde los extremos
//   hasta donde se cruzan (centro de giro).
//
// Cada medida se compara con lo que mediría cada curva del catálogo (de todas las marcas) con esos
// bastidores, al ángulo que mejor encaje. El diagrama dibuja lo medido y, con el selector, encima
// las curvas más próximas para ver en qué se diferencian y corregir la forma de medir.
//
// Geometría (igual que el resto del explorador):
//   R = radio al centro de la 1ª cadena · B/2 = borde interior del perfil → centro de la 1ª cadena
//   rIn = R − B/2 · rOut = rIn + W
//   cinta interior: r = R − d          cinta exterior: r = rOut + t
//   separación entre cintas S = (rOut + t) − (R − d) = W + t − B/2 + d

const ANGULOS = [15, 30, 45, 60, 75, 90];
const IN = 25.4;
const SKEY = 'curvas-ident-v1';
const COLORES = ['#f2a900', '#5b9cff', '#3fcf8e', '#e5484d', '#b07cff'];

const E0 = { unidad: 'mm', aIn: '', dIn: '', aOut: '', t: '', W: '', S: '', rcIn: '', rcOut: '', n: '', P: '', ang: '', ver: 3, alcance: 'todas' };
let E = { ...E0 };
try { E = { ...E0, ...(JSON.parse(localStorage.getItem(SKEY) || 'null') || {}) }; } catch { /* nada */ }
const guardar = () => { try { localStorage.setItem(SKEY, JSON.stringify(E)); } catch { /* nada */ } };

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const num = (v) => { const x = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(x) ? x : null; };
const mm = (k) => { const x = num(E[k]); return x === null ? null : E.unidad === 'in' ? x * IN : x; };
const fmt = (v) => (v === null || v === undefined || !Number.isFinite(v) ? '–' : E.unidad === 'in' ? `${(v / IN).toFixed(2)}"` : `${Math.round(v).toLocaleString('es-MX')}`);
const fmtS = (v) => (v === null || v === undefined ? '' : `${v >= 0 ? '+' : '−'}${fmt(Math.abs(v))}`);
const tolL = (v) => Math.max(8, Math.abs(v) * 0.015);
const tolR = (v) => Math.max(10, Math.abs(v) * 0.02);

// ---------------------------------------------------------------- medidas ---
// Qué compara cada medida y qué revisar si no coincide
const MEDIDAS = {
  aIn: { nombre: 'Arco interior (cinta sobre bastidor)', pred: (g) => (g.R - g.d) * g.a, tol: tolL, ang: true,
    tip: 'Revisa que la cinta vaya pegada al bastidor interior y solo en el tramo curvo; un error en la distancia d (cara del bastidor → centro de la 1ª cadena) mueve este valor.' },
  aOut: { nombre: 'Arco exterior (cinta sobre bastidor)', pred: (g) => (g.rOut + g.t) * g.a, tol: tolL, ang: true,
    tip: 'Revisa el grosor de la lámina t y que la cinta no se despegue en uniones o tornillos; mide solo el tramo curvo.' },
  S: { nombre: 'Separación entre las dos cintas', pred: (g) => g.W + g.t - g.B / 2 + g.d, tol: () => 6,
    tip: 'Es el ancho completo por fuera (de cara exterior a cara exterior, con las dos láminas), en el tramo recto y perpendicular a los bastidores. Si la mediste por dentro, súmale el grosor de las dos láminas.' },
  W: { nombre: 'Ancho de la curva W', pred: (g) => g.W, tol: () => 5, tip: 'Mide el perfil plástico de borde a borde en el tramo recto.' },
  rcIn: { nombre: 'Flexómetros: cruce → bastidor interior', pred: (g) => g.R - g.d, tol: tolR,
    tip: 'Los flexómetros deben salir perpendiculares a los tramos rectos, justo donde empieza y termina la curva.' },
  rcOut: { nombre: 'Flexómetros: cruce → bastidor exterior', pred: (g) => g.rOut + g.t, tol: tolR,
    tip: 'Revisa que los flexómetros salgan perpendiculares al bastidor exterior en los puntos donde empieza la curva.' },
  P: { nombre: 'Paso entre cadenas P', pred: (g) => (g.n > 1 ? g.P : null), tol: () => 3, tip: 'Mide de centro a centro de cadenas vecinas en el tramo recto.' },
};

// Lo que se puede calcular sin catálogo
function derivado() {
  const d = mm('dIn'), t = mm('t') ?? 0, aIn = mm('aIn'), aOut = mm('aOut'), S = mm('S');
  const r = {};
  if (aIn && aOut && S && aOut > aIn) { r.a = (aOut - aIn) / S; r.ang = (r.a * 180) / Math.PI; r.rCintaIn = aIn / r.a; }
  if (mm('rcIn')) r.rCintaIn = r.rCintaIn ?? mm('rcIn');
  if (r.rCintaIn && d !== null) r.R = r.rCintaIn + d;
  if (mm('rcOut') && t !== null) r.rOut = mm('rcOut') - t;
  return r;
}

// ------------------------------------------------------------- candidatos ---
function candidatos(api) {
  const out = [];
  const marcas = E.alcance === 'todas' ? api.marcas : api.marcas.filter((x) => x.id === api.M.id);
  for (const mk of marcas) for (const it of mk.ITEMS) for (const ver of it.versiones) {
    const s = api.specsDe(it, ver);
    s.anchos.forEach((W, i) => out.push({ it, ver, s, n: i + 1, W, marca: mk.marca, nombre: it.kind === 'tab' ? s.id : ver }));
  }
  return out;
}

function evaluar(c, a, med) {
  const s = c.s;
  const g = { R: s.R, B: s.B, P: s.P, W: c.W, n: c.n, L: s.L || 0, rIn: s.R - s.B / 2, rOut: s.R - s.B / 2 + c.W, a, ang: a ? (a * 180) / Math.PI : null,
    d: med.dIn ?? s.B / 2, t: med.t ?? 0 };
  let score = 0; const res = [];
  for (const [k, M] of Object.entries(MEDIDAS)) {
    const v = med[k]; if (v === null || v === undefined) continue;
    if (M.ang && !a) continue;
    const p = M.pred(g); if (p === null || p === undefined) continue;
    const tol = M.tol(p); const z = (v - p) / tol; score += z * z;
    res.push({ k, nombre: M.nombre, medido: v, esperado: p, dif: v - p, z, ok: Math.abs(z) <= 1 ? 'si' : Math.abs(z) <= 2.5 ? 'casi' : 'no' });
  }
  return { g, score, res };
}

function identificar(api) {
  const med = Object.fromEntries(['aIn', 'dIn', 'aOut', 't', 'W', 'S', 'rcIn', 'rcOut', 'P'].map((k) => [k, mm(k)]));
  const usa = ['aIn', 'aOut', 'S', 'W', 'rcIn', 'rcOut', 'P'].some((k) => med[k] !== null);
  if (!usa) return { med, grupos: [] };
  const n = num(E.n), angFijo = num(E.ang);
  let cs = candidatos(api);
  if (n) cs = cs.filter((c) => c.n === n);
  const angs = angFijo ? [angFijo] : ANGULOS;
  const res = [];
  for (const c of cs) {
    let mejor = null;
    for (const ang of angs) { const r = evaluar(c, (ang * Math.PI) / 180, med); if (!mejor || r.score < mejor.score) mejor = { ...r, angulo: ang }; }
    res.push({ c, ...mejor });
  }
  res.sort((x, y) => x.score - y.score);
  // Agrupa curvas que miden igual (misma geometría, varias marcas)
  const grupos = [];
  for (const r of res) {
    const k = [r.g.R, r.g.B, r.g.W, r.g.L, r.c.n, r.angulo].join('|');
    let gr = grupos.find((x) => x.k === k);
    if (!gr) { if (grupos.length >= 8) continue; gr = { k, r, nombres: [] }; grupos.push(gr); }
    const nom = `${r.c.marca} ${r.c.nombre}`; if (!gr.nombres.includes(nom)) gr.nombres.push(nom);
    if (grupos.length >= 8 && res.indexOf(r) > 400) break;
  }
  for (const gr of grupos) gr.pct = Math.round(100 * Math.exp(-gr.r.score / 6));
  return { med, grupos };
}

// ------------------------------------------------------------- consejos ---
function consejo(gr) {
  const res = gr.r.res;
  if (!res.length) return '';
  const a1 = res.find((x) => x.k === 'aIn'), a2 = res.find((x) => x.k === 'aOut');
  // Las dos cintas fuera en la misma proporción: suele ser el ángulo o tramo recto incluido
  if (a1 && a2 && Math.abs(a1.z) > 1 && Math.abs(a2.z) > 1 && Math.sign(a1.dif) === Math.sign(a2.dif)) {
    const p1 = a1.medido / a1.esperado - 1, p2 = a2.medido / a2.esperado - 1;
    if (Math.abs(p1 - p2) < 0.02) return `Las dos cintas salen ${p1 > 0 ? 'más largas' : 'más cortas'} en la misma proporción (${(p1 * 100).toFixed(1)} %): probablemente el ángulo no es ${gr.r.angulo}° o ${p1 > 0 ? 'mediste también parte del tramo recto' : 'no mediste todo el tramo curvo'}.`;
  }
  const peor = [...res].sort((x, y) => Math.abs(y.z) - Math.abs(x.z))[0];
  if (Math.abs(peor.z) <= 1) return 'Todas tus medidas caen dentro de tolerancia para esta curva.';
  return `La que más se aleja: <b>${esc(peor.nombre)}</b> (${fmtS(peor.dif)}). ${MEDIDAS[peor.k].tip}`;
}

// ------------------------------------------------------------- diagrama ---
const n1 = (v) => (Math.round(v * 10) / 10).toFixed(1);
function diagrama(base, overlays, med, der, refRes = []) {
  const VW = 760, VH = 620;
  const a = base.a;
  const pt = (r, t) => [r * Math.sin(t), r * Math.cos(t)];
  const recto = (g) => Math.max(g.L, 0.18 * g.rOut);
  const via = (r, aa, L, k = 60) => {
    const ps = [[-L, r]];
    for (let i = 0; i <= k; i++) ps.push(pt(r, (aa * i) / k));
    const [ex, ey] = pt(r, aa); ps.push([ex + Math.cos(aa) * L, ey - Math.sin(aa) * L]);
    return ps;
  };
  const arco = (r, aa, k = 60) => Array.from({ length: k + 1 }, (_, i) => pt(r, (aa * i) / k));
  const rTin = base.R - base.d, rTout = base.rOut + base.t;
  const Lf = recto(base);
  const todos = [[0, 0], ...via(rTout, a, Lf), ...via(Math.max(rTin, 1), a, Lf)];
  for (const o of overlays) todos.push(...via(o.g.rOut, o.g.a, o.g.L), ...via(o.g.rIn, o.g.a, o.g.L));
  const xs = todos.map((p) => p[0]), ys = todos.map((p) => p[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const ml = 110, mr = 40, mt = 50, mb = 30;
  const s = Math.min((VW - ml - mr) / (maxX - minX || 1), (VH - mt - mb) / (maxY - minY || 1));
  const dx = ((VW - ml - mr) - (maxX - minX) * s) / 2, dy = ((VH - mt - mb) - (maxY - minY) * s) / 2;
  const T = ([x, y]) => [ml + dx + (x - minX) * s, mt + dy + (maxY - y) * s];
  const poly = (ps) => ps.map((p) => T(p).map(n1).join(',')).join(' ');
  const tx = (p, t, anchor = 'middle', cls = '') => `<text x="${n1(p[0])}" y="${n1(p[1])}" text-anchor="${anchor}" class="${cls}">${t}</text>`;
  const est = (k) => { const r = refRes.find((x) => x.k === k); return r ? r.ok : ''; };
  const etq = (k, nombre) => {
    const v = med[k]; const r = refRes.find((x) => x.k === k);
    if (v === null || v === undefined) return '';
    return `${nombre} ${fmt(v)}${r ? (r.ok === 'si' ? ' ✓' : ` (${fmt(r.esperado)})`) : ''}`;
  };
  let g = '';
  // Curvas próximas (capa del selector)
  overlays.forEach((o, i) => {
    const col = COLORES[i % COLORES.length];
    g += `<g class="id-cand" style="--c:${col}"><polyline points="${poly(via(o.g.rIn, o.g.a, o.g.L))}"/><polyline points="${poly(via(o.g.rOut, o.g.a, o.g.L))}"/></g>`;
  });
  // Perfil dibujado (con la geometría de base)
  g += `<polygon class="id-perfil" points="${poly([...via(base.rOut, a, base.L), ...via(base.rIn, a, base.L).reverse()])}"/>`;
  for (let i = 0; i < base.n; i++) g += `<polyline class="id-eje" points="${poly(via(base.R + i * (base.P || 0), a, base.L))}"/>`;
  // Bastidores: lámina exterior (grosor t) y cara del bastidor interior
  const tVis = Math.max(base.t, 3 / s);
  g += `<polygon class="id-bast" points="${poly([...via(base.rOut + tVis, a, Lf), ...via(base.rOut, a, Lf).reverse()])}"/>`;
  if (rTin > 0) g += `<polyline class="id-bast-in" points="${poly(via(rTin, a, Lf))}"/>`;
  // Cintas medidas
  if (med.aIn) g += `<polyline class="id-cinta ${est('aIn')}" points="${poly(arco(Math.max(rTin, 1), a))}"/>`;
  if (med.aOut) g += `<polyline class="id-cinta ${est('aOut')}" points="${poly(arco(rTout, a))}"/>`;
  const pmIn = T(pt(Math.max(rTin, 1), a * 0.55)), pmOut = T(pt(rTout, a * 0.4));
  const [cx, cy] = T([0, 0]);
  const unit = (x, y) => { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
  { const [ux, uy] = unit(cx - pmIn[0], cy - pmIn[1]); if (med.aIn) g += tx([pmIn[0] + ux * 16, pmIn[1] + uy * 16 + 4], etq('aIn', 'cinta int'), ux > 0.3 ? 'start' : ux < -0.3 ? 'end' : 'middle', `id-t ${est('aIn')}`); }
  { const [ux, uy] = unit(pmOut[0] - cx, pmOut[1] - cy); if (med.aOut) g += tx([pmOut[0] + ux * 14, pmOut[1] + uy * 14 + 4], etq('aOut', 'cinta ext'), ux > 0.3 ? 'start' : 'end', `id-t ${est('aOut')}`); }
  // Cotas en el tramo recto de entrada: d, t, W y separación S
  const xE = -Lf * 0.55;
  const Y = (r) => T([xE, r])[1], X = T([xE, 0])[0];
  const cotaV = (r1, r2, x, txt, cls = '') => {
    const y1 = Y(r1), y2 = Y(r2);
    return `<g class="id-cota ${cls}"><line x1="${n1(x)}" y1="${n1(y1)}" x2="${n1(x)}" y2="${n1(y2)}"/><line x1="${n1(x - 4)}" y1="${n1(y1)}" x2="${n1(x + 4)}" y2="${n1(y1)}"/><line x1="${n1(x - 4)}" y1="${n1(y2)}" x2="${n1(x + 4)}" y2="${n1(y2)}"/>${tx([x - 6, (y1 + y2) / 2 + 4], txt, 'end')}</g>`;
  };
  if (rTin > 0) g += cotaV(rTin, base.R, X, `d ${fmt(base.d)}`);
  g += cotaV(base.rIn, base.rOut, X - 46, `W ${fmt(base.W)}`, est('W'));
  if (base.t) g += cotaV(base.rOut, rTout, X, `t ${fmt(base.t)}`);
  if (med.S) g += cotaV(rTin, rTout, X - 92, etq('S', 'S'), est('S'));
  // Flexómetros desde los extremos hasta el cruce (centro de giro)
  const flex = med.rcIn || med.rcOut;
  const e0 = T(pt(rTout, 0)), e1 = T(pt(rTout, a));
  g += `<g class="id-flex ${flex ? 'on' : ''}"><line x1="${n1(e0[0])}" y1="${n1(e0[1])}" x2="${n1(cx)}" y2="${n1(cy)}"/><line x1="${n1(e1[0])}" y1="${n1(e1[1])}" x2="${n1(cx)}" y2="${n1(cy)}"/></g>`;
  g += `<path class="id-centro" d="M${n1(cx - 8)},${n1(cy)}H${n1(cx + 8)}M${n1(cx)},${n1(cy - 8)}V${n1(cy + 8)}"/>`;
  if (flex) {
    const lbl = [med.rcIn ? etq('rcIn', 'al bast. int') : '', med.rcOut ? etq('rcOut', 'al bast. ext') : ''].filter(Boolean).join(' · ');
    g += tx([cx + 10, cy - 10], `cruce · ${lbl}`, 'start', 'id-t');
  }
  // Radios desde el centro de giro: cinta interior, centro de la 1ª cadena (R de catálogo) y cinta exterior
  {
    const radios = [
      // [radio, texto, clase, posición angular, punto de la etiqueta sobre la línea, lado]
      [rTin, `r cinta int ${fmt(rTin)}`, 'id-radio', 0.12, 0.45, -1],
      [base.R, `R ${fmt(base.R)}${base.origenR ? ` · ${base.origenR}` : ''}`, 'id-radio fuerte', 0.36, 0.8, 1],
      [rTout, `r cinta ext ${fmt(rTout)}`, 'id-radio', 0.74, 0.55, 1],
    ];
    for (const [r, txt, cls, f, donde, lado] of radios) {
      if (!(r > 0)) continue;
      const th = a * f; const p = T(pt(r, th));
      const [ux, uy] = unit(p[0] - cx, p[1] - cy);
      const lab = T(pt(r * donde, th));
      const nx = -uy * lado, ny = ux * lado; // a un lado de la línea
      g += `<g class="${cls}"><line x1="${n1(cx)}" y1="${n1(cy)}" x2="${n1(p[0])}" y2="${n1(p[1])}"/><polygon points="${n1(p[0])},${n1(p[1])} ${n1(p[0] - ux * 9 + nx * 4)},${n1(p[1] - uy * 9 + ny * 4)} ${n1(p[0] - ux * 9 - nx * 4)},${n1(p[1] - uy * 9 - ny * 4)}"/>
        ${tx([lab[0] + nx * 8, lab[1] + ny * 8 + 4], txt, nx > 0 ? 'start' : 'end', 'id-t id-rt')}</g>`;
    }
  }
  // Ángulo
  const ra = 40 / s; const [a0x, a0y] = T(pt(ra, 0)), [a1x, a1y] = T(pt(ra, a)), al = T(pt(ra + 22 / s, a / 2));
  g += `<path class="id-cota" d="M${n1(a0x)},${n1(a0y)}A40,40 0 0 1 ${n1(a1x)},${n1(a1y)}"/>${tx([al[0], al[1] + 4], `α ${Math.round(base.ang)}°${der.ang ? ` (medido ${der.ang.toFixed(1)}°)` : ''}`, 'start', 'id-t')}`;
  // Leyenda de curvas encimadas
  return `<svg class="id-svg" viewBox="0 0 ${VW} ${VH}" role="img" aria-label="Diagrama de la curva medida">
    <text x="12" y="20" class="id-tit">PLANTA · lo medido${overlays.length ? ' y curvas próximas' : ''}</text>${g}</svg>`;
}

// ---------------------------------------------------------------- vista ---
const campo = (k, label, ayuda) => `<label>${label}<input data-k="${k}" inputmode="decimal" value="${esc(E[k])}" placeholder="${E.unidad}">${ayuda ? `<small>${ayuda}</small>` : ''}</label>`;

export function vistaIdent(v, api) {
  v.innerHTML = `
    <div class="ident">
      <div class="ident-form">
        <div class="ident-head">
          <h2>🎯 Identificar curva</h2>
          <div class="unidades" role="group"><button data-u="mm" class="${E.unidad === 'mm' ? 'on' : ''}">mm</button><button data-u="in" class="${E.unidad === 'in' ? 'on' : ''}">pulg</button></div>
        </div>
        <p class="hint">Para un transportador en marcha: mide por fuera, sobre los bastidores. Se compara con las curvas de <b>todas las marcas</b> y te dice qué tan cerca estás de cada una.</p>
        <h3>Cinta por el bastidor interior</h3>
        <div class="calc-campos">
          ${campo('aIn', 'Arco interior', 'Cinta flexible por la cara exterior del bastidor interior (la que ve al centro de la curva), solo el tramo curvo')}
          ${campo('dIn', 'Cara exterior del bastidor → centro de la 1ª cadena', 'Desde la cara donde pasa la cinta: lámina + holgura + medio ancho de la 1ª pista (d)')}
        </div>
        <h3>Cinta por el bastidor exterior</h3>
        <div class="calc-campos">
          ${campo('aOut', 'Arco exterior', 'Cinta por la cara exterior de la lámina del bastidor exterior, mismo tramo curvo')}
          ${campo('t', 'Grosor de la lámina', 'Del bastidor exterior (t)')}
          ${campo('W', 'Ancho de la curva W', 'Perfil plástico de borde a borde')}
          ${campo('S', 'Separación entre las dos cintas', 'Opcional. Ancho completo por fuera: de cara exterior a cara exterior de los bastidores, incluyendo las dos láminas. En el tramo recto, perpendicular')}
        </div>
        <details class="como" ${E.rcIn || E.rcOut ? 'open' : ''}><summary>Flexómetros desde los extremos (opcional)</summary>
          <p class="hint">Coloca un flexómetro en cada extremo de la curva, perpendicular al tramo recto. Donde se cruzan está el centro de giro.</p>
          <div class="calc-campos">
            ${campo('rcIn', 'Del cruce a la cara del bastidor interior')}
            ${campo('rcOut', 'Del cruce a la cara del bastidor exterior')}
          </div>
        </details>
        <details class="como" ${E.n || E.P || E.ang ? 'open' : ''}><summary>Si lo ves (opcional)</summary>
          <div class="calc-campos">
            <label>Número de pistas<select data-k="n"><option value="">No sé</option>${[1, 2, 3, 4, 5, 6, 7, 8].map((x) => `<option ${String(E.n) === String(x) ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
            ${campo('P', 'Paso entre cadenas P', 'Centro a centro')}
            <label>Ángulo<select data-k="ang"><option value="">Estimarlo</option>${ANGULOS.map((a) => `<option value="${a}" ${String(E.ang) === String(a) ? 'selected' : ''}>${a}°</option>`).join('')}</select></label>
          </div>
        </details>
        <div class="alcance">Comparar con:
          <button data-alc="todas" class="${E.alcance !== 'marca' ? 'on' : ''}">Todas las marcas</button>
          <button data-alc="marca" class="${E.alcance === 'marca' ? 'on' : ''}">Solo ${esc(api.M.marca)}</button></div>
        <div class="btn-grid"><button id="idLimpiar" class="ghost">Limpiar</button><button id="idEjemplo" class="ghost">Cargar ejemplo</button></div>
        <div id="idDerivado"></div>
        <div id="idRes"></div>
      </div>
      <div class="ident-diag">
        <div class="ident-capas">Ver en el dibujo:
          ${[[0, 'Solo lo medido'], [1, 'La más próxima'], [3, '3 más próximas'], [5, '5 más próximas']].map(([k, t]) => `<button data-ver="${k}" class="${E.ver === k ? 'on' : ''}">${t}</button>`).join('')}</div>
        <div id="idSvg"></div>
        <p class="hint">Naranja: tus cintas · gris: bastidores · punteado: centro de cada cadena · colores: curvas del catálogo encimadas, con el mismo centro de giro.</p>
      </div>
    </div>`;
  const pintar = () => { guardar(); pintarRes(v, api); };
  v.querySelectorAll('[data-k]').forEach((x) => x.addEventListener(x.tagName === 'SELECT' ? 'change' : 'input', () => { E[x.dataset.k] = x.value; pintar(); }));
  v.querySelector('.unidades').onclick = (e) => {
    const b = e.target.closest('button'); if (!b || b.dataset.u === E.unidad) return;
    const f = b.dataset.u === 'in' ? 1 / IN : IN;
    for (const k of ['aIn', 'dIn', 'aOut', 't', 'W', 'S', 'rcIn', 'rcOut', 'P']) { const x = num(E[k]); if (x !== null) E[k] = String(Math.round(x * f * 100) / 100); }
    E.unidad = b.dataset.u; guardar(); vistaIdent(v, api);
  };
  v.querySelector('.ident-capas').onclick = (e) => { const b = e.target.closest('button[data-ver]'); if (!b) return; E.ver = +b.dataset.ver; guardar(); vistaIdent(v, api); };
  v.querySelector('.alcance').onclick = (e) => { const b = e.target.closest('button[data-alc]'); if (!b) return; E.alcance = b.dataset.alc; guardar(); vistaIdent(v, api); };
  v.querySelector('#idLimpiar').onclick = () => { E = { ...E0, unidad: E.unidad, ver: E.ver, alcance: E.alcance }; guardar(); vistaIdent(v, api); };
  v.querySelector('#idEjemplo').onclick = () => {
    // Curva tipo C1 / F04 / M1 / K1 de 3 pistas a 90°, medida a mano: bastidor interior con d = 62, lámina de 3 mm
    E = { ...E0, ver: 3, alcance: E.alcance, aIn: '690', dIn: '62', aOut: '1150', t: '3', W: '278', S: '' };
    guardar(); vistaIdent(v, api);
  };
  pintar();
}

function pintarRes(v, api) {
  const { med, grupos } = identificar(api);
  const der = derivado();
  const dEl = v.querySelector('#idDerivado');
  const linea = [];
  if (der.ang) linea.push(`Ángulo por las cintas: <b>${der.ang.toFixed(1)}°</b>`);
  if (der.R) linea.push(`Radio al centro de la 1ª cadena: <b>${fmt(der.R)}</b>`);
  if (der.rCintaIn && !der.R) linea.push(`Radio a la cinta interior: <b>${fmt(der.rCintaIn)}</b> (falta d para el centro de la cadena)`);
  if (mm('aIn') && mm('dIn') === null) linea.push('<span class="calc-warn">Sin la distancia d se supone que la cinta interior va sobre el borde del perfil.</span>');
  dEl.innerHTML = linea.length ? `<p class="hint">${linea.join(' · ')}</p>` : '';

  const res = v.querySelector('#idRes');
  if (!grupos.length) {
    res.innerHTML = '<div class="vacio"><h2>Escribe tus medidas</h2><p class="hint">Con los dos arcos y el ancho de la curva ya hay una buena idea; con d y el grosor de la lámina se afina.</p></div>';
  } else {
    res.innerHTML = `<h3>Curvas más próximas</h3>${grupos.map((gr, i) => {
      const r = gr.r; const col = i < (E.ver || 0) ? COLORES[i % COLORES.length] : 'transparent';
      return `<div class="id-card ${i === 0 ? 'mejor' : ''}" style="--c:${col}">
        <div class="id-card-head"><div><b>${esc(gr.nombres.slice(0, 3).join(' · '))}</b>${gr.nombres.length > 3 ? ` <small>+${gr.nombres.length - 3}</small>` : ''}
          <small>${r.c.n} pista(s) · R ${r.g.R} · B ${r.g.B} · W ${r.g.W} · L ${r.g.L} · ${r.angulo}°${num(E.ang) ? '' : ' estimado'}</small></div>
          <div class="calc-pct" style="--p:${gr.pct}">${gr.pct}%</div></div>
        <table class="calc-det">${r.res.map((x) => `<tr class="${x.ok}"><td>${{ si: '✓', casi: '≈', no: '✗' }[x.ok]}</td><td>${esc(x.nombre)}</td><td>${fmt(x.medido)}</td><td>debería ${fmt(x.esperado)}</td><td class="dif">${fmtS(x.dif)}</td></tr>`).join('')}</table>
        <p class="hint id-tip">${consejo(gr)}</p>
        <div class="calc-card-foot"><span class="calc-cod">${esc(api.codigoDe(r.c.it, r.c.ver, r.angulo, r.c.n) || 'Bajo pedido')}</span><button data-ir="${i}">Ver en el catálogo</button></div>
      </div>`;
    }).join('')}`;
    res.querySelectorAll('[data-ir]').forEach((b) => b.onclick = () => { const r = grupos[+b.dataset.ir].r; api.salirIdent(); api.seleccionar(r.c.it, r.c.ver, r.angulo, r.c.n); });
  }

  // Diagrama: geometría medida (si se puede deducir) o la de la curva más próxima, con los bastidores medidos
  const top = grupos[0]?.r;
  const base = top ? { ...top.g } : { R: 500, B: 100, P: 85, W: mm('W') || 280, n: 1, L: 100, rIn: 450, rOut: 450 + (mm('W') || 280), a: Math.PI / 2, ang: 90, d: mm('dIn') ?? 50, t: mm('t') ?? 0 };
  if (num(E.ang)) { base.ang = num(E.ang); base.a = (base.ang * Math.PI) / 180; }
  base.d = mm('dIn') ?? base.d; base.t = mm('t') ?? base.t;
  base.origenR = top ? `${grupos[0].nombres[0]}` : 'supuesto';
  if (der.R) { base.R = der.R; base.rIn = der.R - base.B / 2; base.origenR = 'calculado de tus medidas'; }
  if (mm('W')) base.W = mm('W');
  base.rOut = base.rIn + base.W;
  if (der.ang && !num(E.ang)) { base.ang = der.ang; base.a = der.a; }
  const overlays = grupos.slice(0, E.ver || 0).map((gr) => ({ g: gr.r.g, res: gr.r.res, pct: gr.pct, titulo: gr.nombres[0] + (gr.nombres.length > 1 ? ` +${gr.nombres.length - 1}` : '') }));
  // Leyenda fuera del dibujo (se lee igual en celular)
  const ley = overlays.length ? `<div class="id-leyenda">${overlays.map((o, i) => `<span><i style="border-color:${COLORES[i % COLORES.length]}"></i>${esc(o.titulo)} · ${o.pct} %</span>`).join('')}</div>` : '';
  v.querySelector('#idSvg').innerHTML = diagrama(base, overlays, med, der, top?.res || []) + ley;
}
