// Diagrama en vivo de una curva, con la misma convención que el dibujo del catálogo:
//  · Planta: tramo recto L, ángulo α, radio R al eje de la pista interior, ancho W.
//  · Sección: ½B (borde interior → eje 1ª pista), paso P, altura H, ancho W.
//
// d = {
//   R, B, P, W, n, ang, L, H,            dimensiones a dibujar (mm, grados)
//   est:  { W: 'si'|'casi'|'no'|'cat', … }  estado de cada cota (colorea la etiqueta)
//   cat:  { W: 278, … }                    valor del catálogo, se muestra cuando no coincide
//   fantasma: { R, B, W, ang, L } | null   contorno de la curva del catálogo, punteado
//   cuerda:    { r, c, f } | null           cuerda y flecha medidas sobre el radio r
//   cuerdaExt: { c, f?, opc? } | null       cuerda de extremo a extremo del borde interior
// }
// Cada cota lleva data-dim (W, B, P, H, R, L, a, n, c, f, ce, arcos) para resaltarla.

const n1 = (v) => (Math.round(v * 10) / 10).toFixed(1);
const fmt = (v) => (v === null || v === undefined || !Number.isFinite(v) ? '?' : (Math.round(v * 10) / 10).toLocaleString('es-MX'));
let uid = 0;

function punta(x, y, ux, uy, sz = 6) {
  const px = -uy, py = ux;
  return `<polygon class="pt" points="${n1(x)},${n1(y)} ${n1(x - ux * sz + px * sz * 0.38)},${n1(y - uy * sz + py * sz * 0.38)} ${n1(x - ux * sz - px * sz * 0.38)},${n1(y - uy * sz - py * sz * 0.38)}"/>`;
}
function etiqueta(nombre, valor, d, dim, sufijo = '') {
  const est = d.est?.[dim] || '';
  const cat = d.cat?.[dim];
  const extra = (est === 'casi' || est === 'no') && cat !== undefined && cat !== null ? ` ≠ ${fmt(cat)}` : '';
  return `${nombre} ${fmt(valor)}${sufijo}${extra}`;
}
// Línea de cota con puntas; (tx, ty) es la posición del texto
function cota(dim, d, x1, y1, x2, y2, txt, tx, ty, anchor = 'middle', puntas = 2, extra = '') {
  const L = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / L, uy = (y2 - y1) / L;
  return `<g class="cota ${d.est?.[dim] || ''}" data-dim="${dim}">${extra}
    <line x1="${n1(x1)}" y1="${n1(y1)}" x2="${n1(x2)}" y2="${n1(y2)}"/>
    ${puntas === 2 ? punta(x1, y1, -ux, -uy) : ''}${punta(x2, y2, ux, uy)}
    <text x="${n1(tx)}" y="${n1(ty)}" text-anchor="${anchor}">${txt}</text></g>`;
}
const ext = (x1, y1, x2, y2) => `<line class="ext" x1="${n1(x1)}" y1="${n1(y1)}" x2="${n1(x2)}" y2="${n1(y2)}"/>`;

// ---------- Planta ----------
function planta(d) {
  const VW = 420, VH = 340;
  const a = (d.ang * Math.PI) / 180;
  const rIn = d.R - d.B / 2, rOut = rIn + d.W;
  const pt = (r, t) => [r * Math.sin(t), r * Math.cos(t)];
  const via = (r, aa, L, k = 48) => {
    const ps = [[-L, r]];
    for (let i = 0; i <= k; i++) ps.push(pt(r, (aa * i) / k));
    const [ex, ey] = pt(r, aa); ps.push([ex + Math.cos(aa) * L, ey - Math.sin(aa) * L]);
    return ps;
  };
  const arco = (r, k = 48) => Array.from({ length: k + 1 }, (_, i) => pt(r, (a * i) / k));

  const f = d.fantasma;
  const fa = f ? (f.ang * Math.PI) / 180 : 0, fIn = f ? f.R - f.B / 2 : 0;
  const todos = [...via(rIn, a, d.L), ...via(rOut, a, d.L), [0, 0]];
  if (f) todos.push(...via(fIn, fa, f.L), ...via(fIn + f.W, fa, f.L));
  if (a < 2.2) todos.push([rOut * Math.tan(a / 2), rOut]); // vértice de las tangentes
  const xs = todos.map((p) => p[0]), ys = todos.map((p) => p[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const ml = 66, mr = 64, mt = 40, mb = 40;
  const s = Math.min((VW - ml - mr) / (maxX - minX || 1), (VH - mt - mb) / (maxY - minY || 1));
  const dx = ((VW - ml - mr) - (maxX - minX) * s) / 2, dy = ((VH - mt - mb) - (maxY - minY) * s) / 2;
  const T = ([x, y]) => [ml + dx + (x - minX) * s, mt + dy + (maxY - y) * s];
  const poly = (ps) => ps.map((p) => T(p).map(n1).join(',')).join(' ');

  let g = '';
  if (f) g += `<polyline class="fant" points="${poly(via(fIn, fa, f.L))}"/><polyline class="fant" points="${poly(via(fIn + f.W, fa, f.L))}"/>`;
  g += `<polygon class="perfil" points="${poly([...via(rOut, a, d.L), ...via(rIn, a, d.L).reverse()])}"/>`;
  g += `<g data-dim="arcos" class="arcos"><polyline points="${poly(arco(rIn))}"/><polyline points="${poly(arco(rOut))}"/></g>`;
  for (let i = 0; i < d.n; i++) g += `<polyline class="eje" data-dim="n" points="${poly(via(d.R + i * d.P, a, d.L))}"/>`;

  // Centro de giro
  const [cx, cy] = T([0, 0]);
  g += `<path class="centro" d="M${n1(cx - 6)},${n1(cy)}H${n1(cx + 6)}M${n1(cx)},${n1(cy - 6)}V${n1(cy + 6)}"/>`;

  // α: radios de referencia y arco junto al centro
  const [r0x, r0y] = T(pt(rIn, 0)), [r1x, r1y] = T(pt(rIn, a));
  const ra = Math.min(Math.max(26, rIn * s * 0.32), 46) / s;
  const [a0x, a0y] = T(pt(ra, 0)), [a1x, a1y] = T(pt(ra, a)), [alx, aly] = T(pt(ra + 16 / s, a / 2));
  g += `<g class="cota ${d.est?.a || ''}" data-dim="a">
    <line class="ref" x1="${n1(cx)}" y1="${n1(cy)}" x2="${n1(r0x)}" y2="${n1(r0y)}"/>
    <line class="ref" x1="${n1(cx)}" y1="${n1(cy)}" x2="${n1(r1x)}" y2="${n1(r1y)}"/>
    <path d="M${n1(a0x)},${n1(a0y)}A${n1(ra * s)},${n1(ra * s)} 0 0 1 ${n1(a1x)},${n1(a1y)}"/>
    <text x="${n1(alx)}" y="${n1(aly + 4)}" text-anchor="start">α ${fmt(d.ang)}°</text></g>`;

  // R: del centro al eje de la pista interior
  const tR = a * 0.27;
  const [rx, ry] = T(pt(d.R, tR));
  const [mx, my] = T(pt(d.R * 0.62, tR));
  g += cota('R', d, cx, cy, rx, ry, etiqueta('R', d.R, d, 'R'), mx + 8 * Math.cos(tR), my + 8 * Math.sin(tR) + 4, 'start', 1);

  // L: sobre el tramo recto de entrada
  const [xL0, yTop] = T([-d.L, rOut]), [xL1] = T([0, rOut]);
  const yl = yTop - 16;
  if (d.L > 0.5) {
    g += cota('L', d, xL0, yl, xL1, yl, etiqueta('L', d.L, d, 'L'), (xL0 + xL1) / 2, yl - 6, 'middle', 2,
      ext(xL0, yTop - 3, xL0, yl - 5) + ext(xL1, yTop - 3, xL1, yl - 5));
  } else {
    g += `<g class="cota ${d.est?.L || ''}" data-dim="L">${ext(xL1, yTop - 3, xL1, yl - 5)}<text x="${n1(xL1)}" y="${n1(yl - 8)}" text-anchor="middle">${etiqueta('L', d.L, d, 'L')}</text></g>`;
  }

  // W: a la izquierda de la entrada
  const [, yIn] = T([-d.L, rIn]);
  const xw = xL0 - 14;
  g += cota('W', d, xw, yIn, xw, yTop, etiqueta('W', d.W, d, 'W'), xw - 5, (yIn + yTop) / 2 + 4, 'end', 2,
    ext(xL0 - 3, yIn, xw - 4, yIn) + ext(xL0 - 3, yTop, xw - 4, yTop));

  // Cuerdas con flecha medidas en cualquier punto del arco (pueden ser varias)
  for (const q of d.cuerdas || []) {
    if (!(q.c > 0 && q.r > 0)) continue;
    const phi = Math.asin(Math.min(1, q.c / (2 * q.r)));
    const p1 = T(pt(q.r, a / 2 - phi)), p2 = T(pt(q.r, a / 2 + phi)), pa = T(pt(q.r, a / 2));
    const pm = [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2];
    const [ux, uy] = unit(cx - pm[0], cy - pm[1]);
    const txt = `c ${fmt(q.c)}${q.f ? ` · f ${fmt(q.f)}` : ''}${q.fEsp !== null && q.fEsp !== undefined ? (q.est === 'si' ? ' ✓' : ` (f ${fmt(q.fEsp)})`) : ''}`;
    g += `<g class="cota medida ${q.est || ''}" data-dim="cuerdas">${ln(p1, p2)}${dosPuntas(p1, p2)}${q.f ? ln(pm, pa) : ''}
      ${tx(pm[0] + ux * 13, pm[1] + uy * 13 + 4, txt, 'middle')}</g>`;
  }
  // Cuerda y flecha medidas (versión anterior, una sola)
  if (d.cuerda && d.cuerda.c > 0 && d.cuerda.r > 0) {
    const { r, c, f: fl } = d.cuerda;
    const phi = Math.asin(Math.min(1, c / (2 * r)));
    const p1 = T(pt(r, a / 2 - phi)), p2 = T(pt(r, a / 2 + phi));
    const pm = [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2], pa = T(pt(r, a / 2));
    const ox = -Math.sin(a / 2) * 12, oy = Math.cos(a / 2) * 12;
    const pc = [p1[0] + (p2[0] - p1[0]) * 0.22, p1[1] + (p2[1] - p1[1]) * 0.22];
    g += cota('c', d, p1[0], p1[1], p2[0], p2[1], `c ${fmt(c)}`, pc[0] + ox, pc[1] + oy + 4, 'middle');
    if (fl > 0) g += cota('f', d, pm[0], pm[1], pa[0], pa[1], `f ${fmt(fl)}`, pa[0] + 6, pa[1] - 6, 'start', 1);
  }
  // Cuerda de extremo a extremo (borde interior)
  if (d.cuerdaExt && d.cuerdaExt.c > 0) {
    const ce = d.cuerdaExt;
    const pm = [(r0x + r1x) / 2, (r0y + r1y) / 2];
    const pa = T(pt(rIn, a / 2));
    g += `<g ${ce.opc ? 'data-opc="1"' : ''} class="cota ${d.est?.ce || ''}" data-dim="ce">
      <line x1="${n1(r0x)}" y1="${n1(r0y)}" x2="${n1(r1x)}" y2="${n1(r1y)}"/>${punta(r0x, r0y, (r0x - r1x) / Math.hypot(r1x - r0x, r1y - r0y), (r0y - r1y) / Math.hypot(r1x - r0x, r1y - r0y))}${punta(r1x, r1y, (r1x - r0x) / Math.hypot(r1x - r0x, r1y - r0y), (r1y - r0y) / Math.hypot(r1x - r0x, r1y - r0y))}
      ${ce.f ? `<line x1="${n1(pm[0])}" y1="${n1(pm[1])}" x2="${n1(pa[0])}" y2="${n1(pa[1])}"/>` : ''}
      <text x="${n1(pm[0] - 6)}" y="${n1(pm[1] + 14)}" text-anchor="end">c ${fmt(ce.c)}${ce.f ? ` · f ${fmt(ce.f)}` : ''}</text></g>`;
  }

  g += capas(d, { T, pt, s, a, rIn, rOut, cx, cy, via });

  return `<svg class="dg-planta" viewBox="0 0 ${VW} ${VH}" role="img" aria-label="Vista en planta de la curva">
    <text class="dg-tit" x="6" y="14">PLANTA</text>${g}</svg>`;
}

// ---------- Capas de "lo que debería medir" ----------
// Se dibujan todas; las apagadas quedan ocultas (data-opc) y aparecen al resaltarlas.
// Las posiciones salen del dibujo; los valores, de d.ref (la curva del catálogo) o del propio dibujo.
export const CAPAS = [
  ['lados', 'Lados'], ['radios', 'Radios'], ['cuerdas', 'Cuerdas y flechas'],
  ['regla', 'Regla'], ['tan', 'Tangentes'], ['huella', 'Huella'],
];
const ordenada = (r, c, x) => Math.sqrt(Math.max(0, r * r - x * x)) - Math.sqrt(Math.max(0, r * r - (c / 2) ** 2));
const unit = (x, y) => { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
const anc = (ux) => (ux > 0.3 ? 'start' : ux < -0.3 ? 'end' : 'middle');
const ln = (p, q, cls = '') => `<line${cls ? ` class="${cls}"` : ''} x1="${n1(p[0])}" y1="${n1(p[1])}" x2="${n1(q[0])}" y2="${n1(q[1])}"/>`;
const tx = (x, y, t, anchor = 'middle', cls = '') => `<text${cls ? ` class="${cls}"` : ''} x="${n1(x)}" y="${n1(y)}" text-anchor="${anchor}">${t}</text>`;
const dosPuntas = (p, q) => { const [ux, uy] = unit(q[0] - p[0], q[1] - p[1]); return punta(p[0], p[1], -ux, -uy, 5) + punta(q[0], q[1], ux, uy, 5); };

function capas(d, k) {
  const { T, pt, s, a, rIn, rOut, cx, cy, via } = k;
  const ref = d.ref || d;
  const aR = (ref.ang * Math.PI) / 180, rInR = ref.R - ref.B / 2, rOutR = rInR + ref.W, LR = ref.L || 0;
  const on = new Set(d.capas || []);
  // Lo que ya se midió en campo: se muestra con su valor y estado, y su capa queda siempre visible
  const MED = d.med || {};
  const fijas = new Set();
  const et = (clave, nombre, esperadoV, capaId) => {
    const q = MED[clave];
    if (!q) return [`${nombre} ${fmt(esperadoV)}`, ''];
    fijas.add(capaId);
    return [`${nombre} ${fmt(q.v)}${q.est === 'si' ? ' ✓' : q.e !== null && q.e !== undefined ? ` ≠ ${fmt(q.e)}` : ''}`, `med ${q.est || ''}`];
  };
  const capa = (id, cont) => `<g class="capa" data-dim="${id}"${on.has(id) || fijas.has(id) ? '' : ' data-opc="1"'}${fijas.has(id) ? ' data-fija="1"' : ''}>${cont}</g>`;
  let out = '';

  // Lados: largo de cada borde, tramo recto de salida y ancho al final
  {
    let c = '';
    // Interior hacia el final del arco y exterior hacia el inicio, para no chocar con R ni las cuerdas
    const pi = T(pt(rIn, a * 0.84)); const [ux, uy] = unit(cx - pi[0], cy - pi[1]);
    { const [t1, k1] = et('aIn', 'arco int', rInR * aR, 'lados'); c += tx(pi[0] + ux * 12, pi[1] + uy * 12 + 2, t1, anc(ux), k1); }
    if (LR > 0.5) c += tx(pi[0] + ux * 12, pi[1] + uy * 12 + 14, `total ${fmt(rInR * aR + 2 * LR)}`, anc(ux), 'peq');
    const po = T(pt(rOut, a * 0.2)); const [vx, vy] = unit(po[0] - cx, po[1] - cy);
    { const [t2, k2] = et('aOut', 'arco ext', rOutR * aR, 'lados'); c += tx(po[0] + vx * 10, po[1] + vy * 10 - 10, t2, anc(vx), k2); }
    if (LR > 0.5) c += tx(po[0] + vx * 10, po[1] + vy * 10 + 2, `total ${fmt(rOutR * aR + 2 * LR)}`, anc(vx), 'peq');
    const dir = [Math.cos(a), -Math.sin(a)];
    const [ix, iy] = pt(rIn, a), [ox, oy] = pt(rOut, a);
    const e1 = T([ix + dir[0] * d.L, iy + dir[1] * d.L]), e2 = T([ox + dir[0] * d.L, oy + dir[1] * d.L]);
    const td = [Math.cos(a), Math.sin(a)]; // dirección de salida en pantalla
    if (d.L > 0.5) {
      const m = T([ox + (dir[0] * d.L) / 2, oy + (dir[1] * d.L) / 2]); const nr = [Math.sin(a), -Math.cos(a)];
      c += tx(m[0] + nr[0] * 10, m[1] + nr[1] * 10 + 4, `L ${fmt(LR)}`, anc(nr[0]));
    }
    const me = [(e1[0] + e2[0]) / 2, (e1[1] + e2[1]) / 2];
    c += tx(me[0] + td[0] * 12, me[1] + td[1] * 12 + 4, `W ${fmt(ref.W)}`, anc(td[0]));
    out += capa('lados', c);
  }

  // Radios: borde interior, eje de cada pista y borde exterior
  {
    let c = '';
    const lista = [[rIn, rInR, 'r int'], ...Array.from({ length: d.n }, (_, i) => [d.R + i * d.P, ref.R + i * (ref.P || 0), `eje ${i + 1}`]), [rOut, rOutR, 'r ext']];
    lista.forEach(([r, v, t], i) => {
      const th = a * (0.4 + (0.55 * i) / (lista.length - 1));
      const p = T(pt(r, th)); const [ux, uy] = unit(p[0] - cx, p[1] - cy);
      c += ln([cx, cy], p) + punta(p[0], p[1], ux, uy, 5);
      const clave = i === 0 ? 'rIn' : i === lista.length - 1 ? 'rOut' : i === 1 ? 'rEje' : null;
      const [tt, kk] = clave ? et(clave, t, v, 'radios') : [`${t} ${fmt(v)}`, ''];
      c += tx(p[0] + ux * 5, p[1] + uy * 5 + (uy < 0 ? -1 : 9), tt, anc(ux), `peq ${kk}`);
    });
    out += capa('radios', c);
  }

  // Cuerdas y flechas de extremo a extremo del arco
  {
    let c = '';
    [[rIn, rInR, 'int'], [d.R, ref.R, 'eje 1'], [rOut, rOutR, 'ext']].forEach(([r, v, t], i) => {
      const p1 = T(pt(r, 0)), p2 = T(pt(r, a)), pa = T(pt(r, a / 2));
      const pm = [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2];
      c += ln(p1, p2) + dosPuntas(p1, p2) + ln(pm, pa, 'fl');
      const cl = i === 0 ? 'ceIn' : i === 2 ? 'ceExt' : null;
      const [tc, kc] = cl ? et(cl, 'c', 2 * v * Math.sin(aR / 2), 'cuerdas') : [`c ${fmt(2 * v * Math.sin(aR / 2))}`, ''];
      const [tf, kf] = cl ? et(cl + 'F', 'f', v * (1 - Math.cos(aR / 2)), 'cuerdas') : [`f ${fmt(v * (1 - Math.cos(aR / 2)))}`, ''];
      const txt = `${t}: ${tc} · ${tf}`; const kt = `peq ${kc || kf}`;
      const [ux, uy] = unit(cx - pm[0], cy - pm[1]);
      if (i === 2) c += tx(pa[0] - ux * 10, pa[1] - uy * 10 + 4, txt, anc(-ux), kt);          // exterior: afuera del arco
      else if (i === 0) c += tx(pm[0] + ux * 11, pm[1] + uy * 11 + 4, txt, 'middle', kt);   // interior: hacia el centro
      else { const pl = [p1[0] + (p2[0] - p1[0]) * 0.2, p1[1] + (p2[1] - p1[1]) * 0.2]; c += tx(pl[0] + ux * 10, pl[1] + uy * 10 + 4, txt, 'middle', kt); }
    });
    out += capa('cuerdas', c);
  }

  // Regla apoyada en el borde interior, con la separación que debe haber cada décimo
  {
    let c = '';
    const Lr = Math.min(d.regla || 1000, 2 * rIn * Math.sin(a / 2) * 0.999);
    const LrR = Math.min(d.regla || 1000, 2 * rInR * Math.sin(aR / 2) * 0.999);
    const phi = Math.asin(Lr / (2 * rIn));
    const p1 = T(pt(rIn, a / 2 - phi)), p2 = T(pt(rIn, a / 2 + phi));
    const pm = [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2];
    const u = unit(p2[0] - p1[0], p2[1] - p1[1]); const nr = [Math.sin(a / 2), -Math.cos(a / 2)];
    c += ln(p1, p2, 'regla');
    for (let i = -5; i <= 5; i++) {
      const x = ((Lr / 2) * i) / 5; const dmm = ordenada(rIn, Lr, Math.abs(x));
      const q = [pm[0] + u[0] * x * s, pm[1] + u[1] * x * s], q2 = [q[0] + nr[0] * dmm * s, q[1] + nr[1] * dmm * s];
      c += ln(q, q2);
      if (i >= 0 && i < 5) c += tx(q[0] - nr[0] * 9, q[1] - nr[1] * 9 + 3, fmt(ordenada(rInR, LrR, ((LrR / 2) * i) / 5)), 'middle', 'peq');
    }
    const pl = [pm[0] - u[0] * Lr * s * 0.22 - nr[0] * 24, pm[1] - u[1] * Lr * s * 0.22 - nr[1] * 24];
    c += tx(pl[0], pl[1], `regla ${fmt(LrR)}`, 'middle', 'peq') + tx(pl[0], pl[1] + 11, `marcas cada ${fmt(LrR / 10)}`, 'middle', 'peq');
    out += capa('regla', c);
  }

  // Tangentes del borde exterior: se prolongan los tramos rectos hasta cruzarse en V
  if (a < 2.2) {
    let c = '';
    const t1 = T(pt(rOut, 0)), t2 = T(pt(rOut, a)), V = T([rOut * Math.tan(a / 2), rOut]), pa = T(pt(rOut, a / 2));
    const TR = rOutR * Math.tan(aR / 2), ER = rOutR * (1 / Math.cos(aR / 2) - 1);
    c += ln(t1, V, 'tl') + ln(t2, V, 'tl') + `<circle cx="${n1(V[0])}" cy="${n1(V[1])}" r="3"/>`;
    c += ln(V, pa) + dosPuntas(V, pa);
    const [tT, kT] = et('T', 'T', TR, 'tan'); const [tE, kE] = et('E', 'E', ER, 'tan');
    c += tx((t1[0] + V[0]) / 2, t1[1] - 6, tT, 'middle', kT);
    const [vx] = unit(V[0] - t2[0], V[1] - t2[1]);
    c += tx((t2[0] + V[0]) / 2 + 8, (t2[1] + V[1]) / 2 + 4, `T ${fmt(TR)}`, 'start');
    c += tx(V[0] + 6, V[1] - 6, 'V', 'start');
    const pe = [(V[0] + pa[0]) / 2, (V[1] + pa[1]) / 2];
    c += tx(pe[0] - 6 * vx, pe[1] + 12, tE, 'end', kE);
    out += capa('tan', c);
  }

  // Huella: rectángulo que ocupa la curva en el piso
  {
    let c = '';
    const ps = [...via(rIn, a, d.L), ...via(rOut, a, d.L)].map(T);
    const xs = ps.map((p) => p[0]), ys = ps.map((p) => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const pr = [...via(rInR, aR, LR), ...via(rOutR, aR, LR)];
    const hx = Math.max(...pr.map((p) => p[0])) - Math.min(...pr.map((p) => p[0]));
    const hy = Math.max(...pr.map((p) => p[1])) - Math.min(...pr.map((p) => p[1]));
    c += `<rect class="hu" x="${n1(x0)}" y="${n1(y0)}" width="${n1(x1 - x0)}" height="${n1(y1 - y0)}"/>`;
    const [tX, kX] = et('X', 'huella', hx, 'huella'); const [tY, kY] = et('Y', '', hy, 'huella');
    c += ln([x0, y1 + 16], [x1, y1 + 16]) + dosPuntas([x0, y1 + 16], [x1, y1 + 16]) + tx((x0 + x1) / 2, y1 + 30, tX, 'middle', kX);
    c += ln([x1 + 16, y0], [x1 + 16, y1]) + dosPuntas([x1 + 16, y0], [x1 + 16, y1]) + tx(x1 + 20, (y0 + y1) / 2 + 4, tY.trim(), 'start', kY);
    out += capa('huella', c);
  }
  return out;
}

// ---------- Sección ----------
function seccion(d) {
  const VW = 360, VH = 280, id = ++uid;
  const Hd = d.H > 0 ? d.H : 90;
  const tp = 4; // espesor de la placa de la cadena
  const nVis = Math.min(d.n, 3), corte = d.n > 3;
  const Wvis = corte ? d.B / 2 + (nVis - 1) * d.P + d.P * 0.55 : d.W;
  const ml = 18, mr = 58, mt = 52, mb = 40;
  const s = Math.min((VW - ml - mr) / Wvis, (VH - mt - mb) / (Hd + tp));
  const dx = ((VW - ml - mr) - Wvis * s) / 2, dy = ((VH - mt - mb) - (Hd + tp) * s) / 2;
  const X = (x) => ml + dx + x * s, Y = (y) => mt + dy + (Hd + tp - y) * s;
  const rect = (x0, y0, x1, y1, cls) => `<rect class="${cls}" x="${n1(X(x0))}" y="${n1(Y(y1))}" width="${n1((x1 - x0) * s)}" height="${n1((y1 - y0) * s)}"/>`;
  const cw = Math.min(d.n > 1 ? d.P * 0.86 : d.B * 0.86, d.B * 0.86);

  let g = `<defs><pattern id="dgHat${id}" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line class="hat" x1="0" y1="0" x2="0" y2="7"/></pattern></defs>`;
  // Cuerpo del perfil (con línea de corte si no caben todas las pistas)
  if (corte) {
    const xr = X(Wvis), z = 6;
    g += `<path class="cuerpo" fill="url(#dgHat${id})" d="M${n1(X(0))},${n1(Y(0))}V${n1(Y(Hd))}H${n1(xr)}l${-z},${n1((Hd * s) / 4)}l${2 * z},${n1((Hd * s) / 4)}l${-2 * z},${n1((Hd * s) / 4)}l${z},${n1((Hd * s) / 4)}Z"/>`;
  } else {
    g += `<rect class="cuerpo" fill="url(#dgHat${id})" x="${n1(X(0))}" y="${n1(Y(Hd))}" width="${n1(d.W * s)}" height="${n1(Hd * s)}"/>`;
  }
  for (let i = 0; i < nVis; i++) {
    const xc = d.B / 2 + i * d.P;
    g += rect(xc - cw * 0.24, Hd * 0.62, xc + cw * 0.24, Hd, 'hueco');        // canal superior
    g += rect(xc - cw * 0.58, Hd * 0.05, xc + cw * 0.58, Hd * 0.44, 'hueco'); // canal de retorno
    g += rect(xc - cw / 2, Hd, xc + cw / 2, Hd + tp, 'cad');                  // placa superior
    g += rect(xc - cw * 0.15, Hd * 0.66, xc + cw * 0.15, Hd, 'cad');          // bisagra superior
    g += rect(xc - cw / 2, Hd * 0.08, xc + cw / 2, Hd * 0.08 + tp, 'cad');    // placa de retorno
    g += rect(xc - cw * 0.15, Hd * 0.08 + tp, xc + cw * 0.15, Hd * 0.36, 'cad');
    g += `<line class="eje" data-dim="n" x1="${n1(X(xc))}" y1="${n1(Y(0) + 10)}" x2="${n1(X(xc))}" y2="${n1(Y(Hd + tp) - 30)}"/>`;
  }

  // ½B y P arriba
  const yc = Y(Hd + tp) - 20;
  g += cota('B', d, X(0), yc, X(d.B / 2), yc, etiqueta('½B', d.B / 2, d, 'B'), X(d.B / 4), yc - 6, 'middle', 2,
    ext(X(0), Y(Hd) - 3, X(0), yc - 5));
  if (d.n > 1) g += cota('P', d, X(d.B / 2), yc, X(d.B / 2 + d.P), yc, etiqueta('P', d.P, d, 'P'), X(d.B / 2 + d.P / 2), yc - 6, 'middle');
  // W abajo
  const yw = Y(0) + 18;
  const wTxt = etiqueta('W', d.W, d, 'W') + (corte ? ` · ${d.n} pistas →` : '');
  g += cota('W', d, X(0), yw, X(Wvis), yw, wTxt, X(Wvis / 2), yw + 15, 'middle', corte ? 1 : 2,
    ext(X(0), Y(0) + 3, X(0), yw + 5) + (corte ? '' : ext(X(Wvis), Y(0) + 3, X(Wvis), yw + 5)));
  // H a la derecha
  const xh = X(Wvis) + 16;
  g += cota('H', d, xh, Y(0), xh, Y(Hd), d.H > 0 ? etiqueta('H', d.H, d, 'H') : 'H ?', xh + 5, (Y(0) + Y(Hd)) / 2 + 4, 'start', 2,
    ext(X(Wvis) + 3, Y(0), xh + 4, Y(0)) + ext(X(Wvis) + 3, Y(Hd), xh + 4, Y(Hd)));

  return `<svg class="dg-seccion" viewBox="0 0 ${VW} ${VH}" role="img" aria-label="Sección transversal del perfil">
    <text class="dg-tit" x="6" y="14">SECCIÓN${corte ? ` (se muestran ${nVis} de ${d.n} pistas)` : ''}</text>${g}</svg>`;
}

// Sanea las dimensiones para que siempre se pueda dibujar algo coherente
function sanear(d) {
  const o = { ...d };
  o.B = o.B > 0 ? o.B : 100;
  o.n = Math.max(1, Math.round(o.n || 1));
  o.P = o.P > 0 ? o.P : o.B;
  o.W = o.W > 0 ? o.W : o.B + (o.n - 1) * o.P;
  o.R = o.R > o.B / 2 + 5 ? o.R : o.B / 2 + 200;
  o.ang = Math.min(180, Math.max(5, o.ang || 90));
  o.L = Math.max(0, o.L || 0);
  return o;
}

export function diagrama(d) {
  const o = sanear(d);
  return `<div class="dg-vistas">${planta(o)}${seccion(o)}</div>`;
}

// Resalta la cota `dim` (o ninguna) dentro de `raiz`
export function resaltar(raiz, dim) {
  raiz?.querySelectorAll('[data-dim]').forEach((e) => e.classList.toggle('hl', !!dim && e.dataset.dim === dim));
}
