import { MARCAS } from './marcas.js?v=20261201080454';
import { vistaCalc, abrirInversa } from './calc.js?v=20261201080454';
import { factorDe, radioMinDe, anchoValido, anchoMaxPara } from './data-intralox.js?v=20261201080454';
import { vistaIdent } from './identificador.js?v=20261201080454';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const norm = (s) => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const fmt = (v) => (v === null || v === undefined || v === '' ? '–' : v);

const ANGULOS = [15, 30, 45, 60, 75, 90];
const ANG_COD = { 15: 16, 30: 31, 45: 46, 60: 61, 75: 76, 90: 1 };

// Ancho de placa de la cadena para cada versión Magnetflex
const PLACA = {
  C21A: '4.50"', C22A: '4.50"',
  C61: '7.50"', C65: '7.50"', C66: '7.50"', C81: '7.50"', C86: '7.50"', LBP861: '7.50"',
  C91: '10.00"', LBP91: '10.00"', C96: '12.00"', LBP96: '12.00"',
  CB6: 'Chainbelt', CXB6: 'Chainbelt', CC6: 'Chainbelt', CXC6: 'Chainbelt', CC21: 'Chainbelt',
};
const ORDEN_PLACA = ['3.25"', '3.25" y 3.75"', '4.50"', '6.00"', '7.50"', '10.00"', '12.00"', 'Multiflex', 'Chainbelt'];

let M = null;           // datos de la marca activa
let ITEMS = [];         // filas filtrables (Magnetflex + Tab/Bevel)
let CODIGOS = new Map(); // código normalizado -> {item, ver, ang, n}
let tab = 'seleccion';
let modoIdent = false; // pestaña 🎯 Identificar: solo la identificación por medidas, sin importar la marca
const F = { q: '', sistema: new Set(), serie: new Set(), placa: new Set(), tipo: new Set(), material: new Set(), radio: new Set(), pistas: null };

// Serie de una cadena: el nombre sin el ancho de placa
// ("RHMP 325" → RHMP, "981M K 3¼" → 981M, "880 M - K330" → 880 M, "10/60/66 M 31 M" → 10/60/66 M)
function serieDe(nombre) {
  let s = String(nombre).replace(/\s*\([^)]*\)/g, '').trim();
  s = s.replace(/\s*-?\s*K\s?\d[\d,.]*\s*[¼½¾"]?$/, '');          // K325, K 3¼, K 83,8, - K750, K 10"
  s = s.replace(/-\d+(\.\d+)?IN$/, '');                                // RHMP-3.25IN
  s = s.replace(/\s(31|42|72|75|84)\s[A-Z]{1,2}$/, '');                 // código de ancho de las cadenas de acero Rexnord
  const w = s.match(/^(.*?)\s(325|330|450|750|1000|1200|84)(\s.*)?$/);  // ancho en el nombre (RHMP 325, HDFM 750 LF/SG)
  if (w && /[A-Z]/.test(w[1])) s = w[1] + (/LBP/.test(w[3] || '') ? ' LBP' : '');
  s = s.replace(/\s(BO|BOT|K)$/, '');                                   // variantes de la misma serie (880 TAB BO, 1700 TAB K)
  return s.trim();
}
const ordenNatural = (a, b) => a.localeCompare(b, 'es', { numeric: true });
let sel = null;         // { item, ver, ang, n }

// ---------- Modelo ----------
function mfCodigo(v, ang, n) {
  if (!v.prefijo) return null;
  return `${v.prefijo}.${String(ANG_COD[ang] + n - 1).padStart(2, '0')}`;
}
// Cada fila (item) guarda su marca en item.M, así las funciones sirven para cualquier marca.
function codigoDe(item, ver, ang, n) {
  if (item.kind === 'tab') return item.t.codigos[ang]?.[n - 1] ?? null;
  const v = (item.M || M).versiones[ver];
  if (v.codigos) return v.codigos[ang]?.[n - 1] ?? null;
  return mfCodigo(v, ang, n);
}
function specsDe(item, ver) {
  if (item.kind === 'tab') return item.t;
  return (item.M || M).versiones[ver];
}
const placaDe = (item, ver) => (item.kind === 'tab' ? item.t.placa : (item.M || M).versiones[ver]?.placa || PLACA[ver] || '3.25"');
const nombreMag = (Mx = M) => Mx?.nombreMag || 'Magnetflex';
const todasCadenas = (v) => [...v.acero, ...v.plastico, ...(v.cadenas || [])];

// Índice por marca: se arma una vez y se guarda
const CACHE = new Map();
function indice(Mx) {
  if (!CACHE.has(Mx.id)) {
    const prevM = M, prevI = ITEMS, prevC = CODIGOS;
    M = Mx; construir();
    CACHE.set(Mx.id, { ITEMS, CODIGOS });
    M = prevM; ITEMS = prevI; CODIGOS = prevC;
  }
  return CACHE.get(Mx.id);
}

function construir() {
  ITEMS = []; CODIGOS = new Map();
  if (!M) return;
  M.seleccion.forEach((r, i) => {
    const vs = r.versiones.map((id) => M.versiones[id]);
    ITEMS.push({
      kind: 'mf', M, key: `s${i}`, row: r, grupo: r.grupo, versiones: r.versiones, sistema: 'Magnetflex',
      placa: vs[0].placa || PLACA[r.versiones[0]] || '3.25"', R: r.R,
      materiales: new Set(vs.map((v) => v.material.replace(' (CIP)', ''))),
      tipos: new Set(vs.flatMap((v) => [v.acero.length ? 'Acero' : null, v.plastico.length ? 'Plástico' : null]).filter(Boolean)),
      maxPistas: Math.max(...vs.map((v) => v.anchos.length)),
      texto: norm([r.cadena, r.etiqueta, ...vs.flatMap(todasCadenas)].join('|')),
      series: new Set(vs.flatMap(todasCadenas).map(serieDe)),
    });
  });
  // Versiones que tienen página pero no fila en la tabla de selección
  const enTabla = new Set(M.seleccion.flatMap((r) => r.versiones));
  Object.entries(M.versiones).filter(([id]) => !enTabla.has(id)).forEach(([id, v]) => {
    ITEMS.push({
      kind: 'mf', M, key: `x${id}`, row: { grupo: 'gotras', cadena: v.acero.length ? 'Steel/Plastic' : 'Plastic', R: v.R, P: v.P, B: v.B, L: v.L, H: v.H, versiones: [id], etiqueta: id, pagTabla: null },
      grupo: 'gotras', versiones: [id], sistema: 'Magnetflex', placa: v.placa || PLACA[id] || '3.25"', R: v.R,
      materiales: new Set([v.material]), tipos: new Set([v.acero.length ? 'Acero' : null, v.plastico.length ? 'Plástico' : null].filter(Boolean)),
      maxPistas: v.anchos.length, texto: norm([id, ...v.acero, ...v.plastico].join('|')), series: new Set(todasCadenas(v).map(serieDe)),
    });
  });
  M.tab.forEach((t) => {
    ITEMS.push({
      kind: 'tab', M, key: `t${t.id}`, t, versiones: [t.id], sistema: t.sistema, placa: t.placa, R: t.R,
      materiales: new Set(['PE maquinado']), tipos: new Set([t.acero.length ? 'Acero' : null, t.plastico.length ? 'Plástico' : null].filter(Boolean)),
      maxPistas: t.anchos.length, texto: norm([t.id, t.familia, ...t.acero, ...t.plastico].join('|')), series: new Set([...t.acero, ...t.plastico].map(serieDe)),
    });
  });
  // Índice de códigos para buscar por número de parte
  for (const it of ITEMS) for (const ver of it.versiones) for (const ang of ANGULOS) {
    const n = it.kind === 'tab' ? it.t.anchos.length : M.versiones[ver].anchos.length;
    for (let k = 1; k <= n; k++) { const c = codigoDe(it, ver, ang, k); if (c && !CODIGOS.has(norm(c))) CODIGOS.set(norm(c), { item: it, ver, ang, n: k, codigo: c }); }
  }
}

function pasaFiltros(it) {
  if (F.sistema.size && !F.sistema.has(it.sistema)) return false;
  if (F.placa.size && !F.placa.has(it.placa)) return false;
  if (F.radio.size && !F.radio.has(it.R)) return false;
  if (F.tipo.size && ![...F.tipo].some((t) => it.tipos.has(t))) return false;
  if (F.material.size && ![...F.material].some((m) => it.materiales.has(m))) return false;
  if (F.pistas && it.maxPistas < F.pistas) return false;
  if (F.serie.size && ![...F.serie].some((s) => it.series?.has(s))) return false;
  if (F.q) {
    const hit = buscarCodigo(F.q);
    if (hit) return hit.item === it;
    if (!it.texto.includes(norm(F.q))) return false;
  }
  return true;
}
function buscarCodigo(q) {
  const k = norm(q);
  if (k.length < 5) return null;
  return CODIGOS.get(k) || null;
}

// ---------- Filtros ----------
function chips(el, valores, set, etiqueta = (v) => v) {
  el.innerHTML = valores.map((v, i) => `<button data-i="${i}" class="${set.has(v) ? 'on' : ''}">${esc(etiqueta(v))}</button>`).join('');
  el.onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const v = valores[+b.dataset.i]; set.has(v) ? set.delete(v) : set.add(v);
    b.classList.toggle('on'); render();
  };
}
function pintarFiltros() {
  const uniq = (f) => [...new Set(ITEMS.map(f))];
  chips($('fSistema'), ['Magnetflex', 'Tab', 'Bevel'].filter((s) => ITEMS.some((i) => i.sistema === s)), F.sistema, (s) => (s === 'Magnetflex' ? nombreMag() : s));
  chips($('fPlaca'), uniq((i) => i.placa).sort((a, b) => ORDEN_PLACA.indexOf(a) - ORDEN_PLACA.indexOf(b)), F.placa);
  // Serie de cadena de la marca activa (en Intralox, serie de banda)
  const series = M.tipo === 'bandas' ? [...new Set(M.bandas.map((b) => b.serie))] : [...new Set(ITEMS.flatMap((i) => [...(i.series || [])]))].sort(ordenNatural);
  chips($('fSerie'), series, F.serie, (s) => (M.tipo === 'bandas' ? `Serie ${s}` : s));
  $('fSerieTit').textContent = M.tipo === 'bandas' ? 'Serie de banda' : `Serie de cadena · ${M.marca}`;
  chips($('fTipo'), ['Acero', 'Plástico'], F.tipo);
  chips($('fMaterial'), uniq((i) => [...i.materiales]).flat().filter((m, k, a) => a.indexOf(m) === k), F.material, (m) => (m === 'PE maquinado' ? 'PE (Tab/Bevel)' : m));
  chips($('fRadio'), uniq((i) => i.R).sort((a, b) => a - b), F.radio);
  const p = $('fPistas');
  p.innerHTML = [1, 2, 3, 4, 5, 6].map((n) => `<button data-n="${n}" class="${F.pistas === n ? 'on' : ''}">${n}${n === 6 ? '' : '+'}</button>`).join('');
  p.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; const n = +b.dataset.n; F.pistas = F.pistas === n ? null : n; pintarFiltros(); render(); };
  const c = M.catalogo;
  $('fuente').innerHTML = `Fuente: ${esc(M.fabricante)} · ${esc(c.titulo)} · ${esc(c.edicion)}, págs. ${esc(c.paginas)}.<br><a href="${esc(c.archivo)}#page=${(c.pagSeleccion ?? 102) + c.offsetPdf}" target="_blank">Abrir PDF del catálogo</a>`;
}

// ---------- Vistas ----------
function render() {
  const v = $('vista');
  if (modoIdent) { vistaIdent(v, api); return; }
  if (!M) { v.innerHTML = '<p class="nada">Esta marca todavía no tiene catálogo cargado.</p>'; $('det').innerHTML = ''; return; }
  const hit = F.q ? buscarCodigo(F.q) : null;
  // ¿El código es de otra marca? Cambia a esa marca y vuelve a buscar
  if (F.q && !hit) { const otro = api.buscarCodigoTodas(F.q); if (otro && otro.item.M !== M) { usarMarca(otro.item.M.id); return; } }
  $('decodificado').innerHTML = hit ? `<b>${esc(hit.codigo)}</b> = ${esc(hit.ver)} · ${hit.ang}° · ${hit.n} pista${hit.n > 1 ? 's' : ''}` : '';
  if (hit && (!sel || sel.item !== hit.item || sel.ver !== hit.ver || sel.ang !== hit.ang || sel.n !== hit.n)) {
    sel = { item: hit.item, ver: hit.ver, ang: hit.ang, n: hit.n };
    if (hit.item.kind === 'tab' && tab === 'seleccion') tab = 'tab';
    if (hit.item.kind === 'mf' && tab === 'tab') tab = 'seleccion';
  }
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
  if (M.tipo === 'bandas' && tab === 'seleccion') { vistaBandas(v); renderDetalle(); return; }
  ({ seleccion: vistaSeleccion, tab: vistaTab, calc: (el) => vistaCalc(el, api), rectos: vistaRectos, sistema: vistaSistema, paginas: vistaPaginas })[tab](v);
  renderDetalle();
}

function celdaPag(pagReal, pagTabla) {
  if (!pagReal) return `<td>${pagTabla ? esc(pagTabla === 'on request' ? 'Bajo pedido' : pagTabla) : '–'}</td>`;
  const desf = pagTabla && pagTabla !== String(pagReal) ? `<span class="desfase" title="La columna 'See Page' del catálogo dice ${esc(pagTabla)}">tabla dice ${esc(pagTabla)}</span>` : '';
  return `<td><span class="pag" data-pag="${pagReal}">${pagReal}</span>${desf}</td>`;
}

function vistaSeleccion(v) {
  const items = ITEMS.filter((i) => i.kind === 'mf');
  const vis = items.filter(pasaFiltros);
  const grupos = [...M.grupos, { id: 'gotras', titulo: `Otras versiones ${nombreMag()} (tienen página, pero no fila en la tabla)` }];
  let filas = '';
  for (const g of grupos) {
    const gi = vis.filter((i) => i.grupo === g.id);
    if (!gi.length) continue;
    filas += `<tr class="grupo"><td colspan="10">${esc(g.titulo)}</td></tr>`;
    for (const it of gi) {
      const r = it.row; const v0 = M.versiones[r.versiones[0]];
      const chipsV = r.versiones.map((id) => {
        const vv = M.versiones[id];
        return `<span class="ver ${vv.material === 'Combi-X' ? 'x' : ''} ${vv.bajoPedido ? 'np' : ''}">${esc(id)}</span>`;
      }).join('');
      const esSel = sel && sel.item === it;
      filas += `<tr class="fila ${esSel ? 'sel' : ''}" data-key="${it.key}">
        <td class="izq">${esc(r.cadena)}</td><td>${fmt(r.R)}</td><td>${fmt(r.P)}</td><td>${fmt(r.B)}</td><td>${fmt(r.L)}</td><td>${fmt(r.H)}</td>
        <td>${it.maxPistas}</td><td>${[...it.materiales].join(' / ')}</td><td>${chipsV}</td>${celdaPag(v0.pag, r.pagTabla)}</tr>`;
    }
  }
  const texto = M.textoSeleccion || `
        <p><b>Tabla de selección Magnetflex®</b> (catálogo, pág. 102). Lee la tabla de izquierda a derecha: tipo de cadena → radio R → paso entre pistas P → ancho básico B → largo de entrada L → altura total H → versión.</p>
        <p>Haz clic en una fila para ver los códigos por ángulo y número de pistas, el plano de la curva, las cadenas compatibles y el dibujo del catálogo. Todas incluyen zapata guía de retorno, excepto C7. Los insertos son opcionales (M8 o M10 en el retorno, M6 o M8 en la zapata).</p>`;
  v.innerHTML = `
    <div class="intro">
      <div>${texto}
        <p class="conteo">${vis.length} de ${items.length} filas</p>
      </div>
      ${M.img ? `<img src="${M.img}seleccion-dibujo.jpg" alt="Cotas de la tabla de selección: R, α, L, B, P, W y H" />` : ''}
    </div>
    ${vis.length ? `<table class="sel"><thead><tr>
      <th class="izq">Para cadena</th><th>R<small>radio mm</small></th><th>P<small>paso mm</small></th><th>B<small>ancho básico</small></th>
      <th>L<small>entrada mm</small></th><th>H<small>altura mm</small></th><th>Pistas<small>máx.</small></th><th>Material</th><th>Versión</th><th>Pág.</th>
    </tr></thead><tbody>${filas}</tbody></table>` : '<p class="nada">Ninguna curva cumple los filtros.</p>'}`;
  v.querySelectorAll('tr.fila').forEach((tr) => tr.onclick = (e) => {
    if (e.target.classList.contains('pag')) return;
    const it = ITEMS.find((i) => i.key === tr.dataset.key);
    let ver = it.versiones[0];
    if (F.material.size) ver = it.versiones.find((id) => F.material.has(M.versiones[id].material)) || ver;
    elegir(it, ver);
  });
}

// ---------- Bandas radiales (Intralox) ----------
// No hay curvas con código: cada banda tiene un factor de giro (radio interior mínimo = factor × ancho)
const BD = { W: 457, rIn: '', sel: null };
function vistaBandas(v) {
  const W = +BD.W || null, rIn = +BD.rIn || null;
  const series = [...new Set(M.bandas.map((b) => b.serie))].filter((s) => !F.serie.size || F.serie.has(s));
  const fila = (b, i) => {
    const valido = W ? anchoValido(b, W) : true;
    const rMin = W && valido ? radioMinDe(b, W) : null;
    const f = W ? factorDe(b, W) : b.factor ?? b.rangos?.[0].f ?? null;
    const wMax = rIn ? anchoMaxPara(b, rIn) : null;
    const cabe = rIn && W ? (valido && rMin !== null && rMin <= rIn + 0.5) : null;
    const estado = b.consultar && rIn && W ? '<small>consultar</small>' : cabe === null ? '' : cabe ? '<span class="ok-si">✓ cabe</span>' : '<span class="ok-no">✗ no</span>';
    return `<tr class="fila ${BD.sel === i ? 'sel' : ''} ${cabe === false ? 'apagada' : ''}" data-b="${i}">
      <td class="izq"><b>${esc(b.estilo)}</b></td><td>${fmt(b.paso)}</td><td>${fmt(b.anchoMin)}</td><td>${fmt(b.incr)}</td>
      <td>${b.rMin ? `R ${b.rMin}` : b.rMinEje ? `R eje ${b.rMinEje}` : b.rangos ? b.rangos.map((r) => r.f).join(' → ') : b.consultar ? 'consultar' : fmt(f)}</td>
      <td>${W ? (!valido ? '<small>ancho fuera de rango</small>' : rMin === null ? '<small>consultar</small>' : `<b>${Math.round(rMin)}</b>`) : '–'}</td>
      ${rIn ? `<td>${wMax ? Math.round(wMax) : '–'}</td><td>${estado}</td>` : ''}${celdaPag(b.pag)}</tr>`;
  };
  v.innerHTML = `
    <div class="intro"><div>
      <p><b>Bandas radiales Intralox</b> (manual técnico, verano 2026, págs. 343–400). Intralox no tiene curvas maquinadas: la banda gira sobre la estructura, y cada estilo tiene un <b>factor de giro</b>: radio interior mínimo = factor × ancho de la banda, medido desde el borde interior.</p>
      <p>Escribe el ancho de la banda para ver el radio interior mínimo de cada estilo, y el radio interior que tienes en la curva para ver qué bandas caben y con qué ancho máximo.</p>
      <div class="bandas-ent">
        <label>Ancho de la banda (mm)<input id="bdW" inputmode="decimal" value="${esc(BD.W)}" placeholder="ej. 457"></label>
        <label>Radio interior de la curva (mm)<input id="bdR" inputmode="decimal" value="${esc(BD.rIn)}" placeholder="opcional"></label>
      </div>
    </div></div>
    ${series.map((s) => `<div class="familia">Serie ${s}</div><table class="sel"><thead><tr><th class="izq">Estilo</th><th>Paso<small>mm</small></th><th>Ancho mín.<small>mm</small></th><th>Incremento<small>mm</small></th><th>Factor de giro</th><th>R int. mín.<small>con ${W || '–'} mm</small></th>${rIn ? `<th>Ancho máx.<small>con R ${rIn}</small></th><th>¿Cabe?</th>` : ''}<th>Pág.</th></tr></thead>
      <tbody>${M.bandas.map((b, i) => (b.serie === s ? fila(b, i) : '')).join('')}</tbody></table>`).join('')}`;
  const re = () => { const a = document.activeElement?.id; vistaBandas(v); renderDetalle(); if (a) { const x = $(a); x.focus(); x.setSelectionRange?.(x.value.length, x.value.length); } };
  $('bdW').oninput = (e) => { BD.W = e.target.value.replace(',', '.'); re(); };
  $('bdR').oninput = (e) => { BD.rIn = e.target.value.replace(',', '.'); re(); };
  v.querySelectorAll('tr.fila').forEach((tr) => tr.onclick = (e) => {
    if (e.target.classList.contains('pag')) return;
    BD.sel = +tr.dataset.b; vistaBandas(v); renderDetalle(); if (esMovil()) verMovil('detalle');
  });
}
function renderDetalleBanda() {
  const d = $('det');
  const b = M.bandas[BD.sel];
  if (!b) { d.innerHTML = `<div class="vacio"><h2>Elige una banda</h2><p class="hint">Haz clic en un estilo de la tabla para ver su radio mínimo y el dibujo de la curva.</p></div>`; return; }
  let W = +BD.W || b.anchoMin || 305;
  if (!anchoValido(b, W)) W = b.anchoMin || W;
  const rMin = radioMinDe(b, W), f = factorDe(b, W);
  const anchos = [];
  if (b.incr && b.anchoMin) for (let w = b.anchoMin, k = 0; w <= (b.anchoMax || b.anchoMaxGiro || 914) + 0.1 && k < 8; w += b.incr * Math.max(1, Math.round(76.2 / b.incr)), k++) anchos.push(Math.round(w));
  d.innerHTML = `
    <div class="det-head"><h2>Intralox · Serie ${esc(b.serie)} · ${esc(b.estilo)}</h2><span class="tag">Banda radial</span></div>
    <div class="dims">${[['Paso', b.paso], ['Ancho mín.', b.anchoMin], ['Incremento', b.incr], ['Ancho', W], ['R int. mín.', rMin ? Math.round(rMin) : null]].map(([k, v]) => `<div><b>${fmt(v)}</b><span>${k} mm</span></div>`).join('')}</div>
    <div class="codigo"><div><div class="num">${rMin ? `R int ≥ ${Math.round(rMin)} mm` : 'Consultar'}</div>
      <div class="sub">${f ? `factor ${f} × ${Math.round(W)} mm` : b.rMin ? 'radio mínimo fijo' : 'radio mínimo al centro'} · R exterior ≥ ${rMin ? Math.round(rMin + W) : '–'} mm</div></div></div>
    ${anchos.length ? `<div class="cfg-lbl">Radio mínimo según el ancho</div><table class="matriz"><thead><tr><th>Ancho</th>${anchos.map((w) => `<th>${w}</th>`).join('')}</tr></thead><tbody><tr><th>R int.</th>${anchos.map((w) => `<td class="${Math.abs(w - W) < 1 ? 'on' : ''}">${Math.round(radioMinDe(b, w))}</td>`).join('')}</tr></tbody></table>` : ''}
    ${rMin ? plano({ R: rMin + W / 2, P: 0, B: W, n: 1, W, ang: 90, L: 0 }) : ''}
    ${b.notas.length ? `<h3>Notas</h3><ul class="notas">${b.notas.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
    <p class="hint">El dibujo muestra la curva más cerrada posible a 90° con el ancho elegido. Para velocidad, carga y tramos rectos antes y después del giro, ver las directrices de diseño de la serie.</p>
    <h3>Ficha del manual</h3><a class="pdf-link" href="${esc(M.catalogo.archivo)}#page=${b.pag}" target="_blank">Abrir la página ${b.pag} del PDF ↗</a>`;
}

function vistaTab(v) {
  const items = ITEMS.filter((i) => i.kind === 'tab');
  if (!items.length) { v.innerHTML = `<p class="nada">Las curvas Tab y Bevel de ${esc(M.marca)} todavía no están cargadas. Por ahora solo las magnéticas.</p>`; return; }
  const vis = items.filter(pasaFiltros);
  const fams = [...new Set(vis.map((i) => i.t.familia))];
  let html = `<div class="intro"><div>
      <p><b>Curvas Tab y Bevel</b> (págs. 120–125). Perfiles maquinados en polietileno de alto grado que retienen la cadena mecánicamente. Son una solución económica cuando la estabilidad del producto, la limpieza y la facilidad de instalación no son lo principal. Hay para TableTop®, Multiflex y PlateTop.</p>
      <p>Aquí los códigos no siguen un patrón: se transcribieron uno por uno del catálogo. Cada código incluye la parte superior y la inferior.</p>
      <p class="conteo">${vis.length} de ${items.length} versiones</p></div></div>`;
  if (!vis.length) html += '<p class="nada">Ninguna curva cumple los filtros.</p>';
  for (const f of fams) {
    html += `<div class="familia">${esc(f)}</div><table class="sel"><thead><tr><th class="izq">Versión</th><th>Placa</th><th>E / paso</th><th>B</th><th>R</th><th>W 1 pista</th><th>W 2</th><th>W 3</th><th class="izq">Cadenas</th><th>Pág.</th></tr></thead><tbody>`;
    for (const it of vis.filter((i) => i.t.familia === f)) {
      const t = it.t;
      html += `<tr class="fila ${sel && sel.item === it ? 'sel' : ''}" data-key="${it.key}"><td class="izq"><span class="ver">${esc(t.id)}</span></td><td>${esc(t.placa)}</td><td>${fmt(t.P)}</td><td>${t.B}</td><td>${t.R}</td>
        <td>${fmt(t.anchos[0])}</td><td>${fmt(t.anchos[1])}</td><td>${fmt(t.anchos[2])}</td><td class="izq">${esc([...t.acero, ...t.plastico].join(', '))}</td>${celdaPag(t.pag)}</tr>`;
    }
    html += '</tbody></table>';
  }
  v.innerHTML = html;
  v.querySelectorAll('tr.fila').forEach((tr) => tr.onclick = (e) => {
    if (e.target.classList.contains('pag')) return;
    const it = ITEMS.find((i) => i.key === tr.dataset.key); elegir(it, it.versiones[0]);
  });
}

function vistaRectos(v) {
  if (!M.rectos.length) { v.innerHTML = `<p class="nada">Los tramos rectos de ${esc(M.marca)} todavía no están cargados.</p>`; return; }
  const q = norm(F.q);
  const filas = M.rectos.filter((r) => !q || norm(r.tipo + r.codigo + r.cadenas).includes(q));
  v.innerHTML = `<div class="intro"><div><p><b>Tramos rectos</b> para Tab y Bevel (págs. 126–127). Largo estándar de 2 m; otros largos bajo pedido.</p></div></div>
    <table class="sel"><thead><tr><th class="izq">Familia</th><th class="izq">Tipo</th><th>Código</th><th>B mm</th><th class="izq">Cadenas</th><th></th></tr></thead><tbody>
    ${filas.map((r, i) => `<tr><td class="izq">${esc(r.familia)}</td><td class="izq">${esc(r.tipo)}</td><td><b>${esc(r.codigo)}</b></td><td>${r.B}</td><td class="izq">${esc(r.cadenas)}</td>
      <td><button class="ghost" data-i="${M.rectos.indexOf(r)}">+ Lista</button></td></tr>`).join('')}
    </tbody></table>`;
  v.querySelectorAll('button[data-i]').forEach((b) => b.onclick = () => {
    const r = M.rectos[+b.dataset.i];
    agregar(r.codigo, `Tramo recto ${r.tipo}, B=${r.B} mm, 2 m (${r.cadenas})`);
  });
}

function vistaSistema(v) {
  if (!M.materiales) { v.innerHTML = `<div class="prosa">${M.sistemaHtml || ''}<p class="hint">Fuente: ${esc(M.catalogo.titulo)} · ${esc(M.catalogo.edicion)}.</p></div>`; return; }
  const m = M.materiales;
  const maxPv = Math.max(...m.pv.map((p) => p.f));
  v.innerHTML = `<div class="prosa">
    <h3>Sistema Magnetflex® (pág. 100)</h3>
    <p>Sistema de curvas <b>combi</b> para cadenas plásticas y de acero. Dos imanes unidos por una placa de acero cubren casi toda la base de la curva y forman un campo magnético amplio: sujetan igual de bien cadenas plásticas con pernos de acero que cadenas de acero. Si la cadena se levanta (suciedad, vidrio roto), la fuerza de sujeción baja poco y la cadena sigue corriendo sin atascarse.</p>
    <p>Los imanes van a <b>ángulos fijos</b>, no a distancias fijas, para no crear pulsaciones. La cadena va plana, sin inclinarse, lo que evita que se volteen productos en curvas de varias pistas y a alta velocidad. La pista es abierta y rectangular: la cadena se instala desde arriba y se levanta para limpiar sin desarmarla.</p>
    <p><b>Montaje:</b> la parte superior y la de retorno se entregan atornilladas entre sí con insertos, o por separado para montarlas contra un travesaño (lo más común en curvas de varias pistas). <b>Zapata guía de retorno:</b> pieza maquinada que lleva la cadena al nivel del retorno. El retorno puede ir a un solo nivel (≈ 55 mm de alto) o <b>escalonado</b> (≈ 63 mm) cuando el paso entre pistas es muy chico: las pistas impares van en un nivel y las pares en otro.</p>
    <p><b>Curva CIP:</b> versión con boquillas y tubos de rociado, abierta por dentro para limpiar en sitio; se integra a un sistema CIP existente.</p>
    <h3>Materiales (pág. 101)</h3>
    <p>Magnetflex se fabrica en cinco materiales. Esta es la matriz de aplicación del catálogo:</p>
    <table class="sel mat-tabla"><thead><tr><th class="izq">Material</th>${m.aplicaciones.map((a) => `<th>${esc(a)}</th>`).join('')}</tr></thead>
    <tbody>${m.filas.map((f) => `<tr><td class="izq"><b>${esc(f.material)}</b></td>${f.v.map((x) => `<td class="${x === 2 ? 'm2' : x === 1 ? 'm1' : ''}"></td>`).join('')}</tr>`).join('')}</tbody></table>
    <div class="leyenda"><span><i style="background:#0f8a63"></i>Mejor opción</span><span><i style="background:#d9661f"></i>Opcional</span></div>
    <ul class="notas">${m.filas.map((f) => `<li><b>${esc(f.material)}:</b> ${esc(f.desc)}</li>`).join('')}<li>${esc(m.extra)}</li></ul>
    <h3>Límite PV (tirón máximo de cadena a 40 m/min, aprox. de la gráfica)</h3>
    <div class="pv">${m.pv.map((p) => `<div><span>${esc(p.m)}</span><i style="width:${(p.f / maxPv) * 100}%"></i><b>≈ ${p.f} N</b></div>`).join('')}</div>
    <h3>Combi-X New Generation</h3>
    <p><b>Retorno tubular Non Marking:</b> sección de retorno con tubos de acero inoxidable que se combina con la parte superior Magnetflex estándar. Reduce el desgaste abrasivo de la superficie de la cadena, para manejo óptimo del producto a alta velocidad.</p>
    <h3>Curva especial</h3>
    <p>Si ninguna versión estándar sirve, Rexnord fabrica curvas a medida en pocos días hábiles. Necesita estos seis datos:</p>
    <div class="especial">
      <label>1. Ancho básico B (mm)<input id="eB" value="100"></label>
      <label>2. Radio R (mm)<input id="eR" value="500"></label>
      <label>3. Largo de entrada L (mm)<input id="eL" value="100"></label>
      <label>4. Paso P (mm)<input id="eP" value="85"></label>
      <label>5. Ángulo α (°)<input id="eA" value="90"></label>
      <label>6. Número de pistas<input id="eN" value="2"></label>
    </div>
    <p><button id="eCopiar">Copiar solicitud de curva especial</button></p>
  </div>`;
  $('eCopiar').onclick = () => {
    const g = (id) => $(id).value.trim();
    copiar(`Solicitud de curva Magnetflex especial\n1. Ancho básico B: ${g('eB')} mm\n2. Radio R: ${g('eR')} mm\n3. Largo de entrada L: ${g('eL')} mm\n4. Paso P: ${g('eP')} mm\n5. Ángulo: ${g('eA')}°\n6. Número de pistas: ${g('eN')}`);
  };
}

const PAGINAS = Array.from({ length: 28 }, (_, i) => 100 + i);
const TEMA_PAG = (p) => (p <= 101 ? 'Introducción y materiales' : p === 102 ? 'Tabla de selección' : p <= 119 ? 'Magnetflex' : p <= 123 ? 'Tab' : p <= 125 ? 'Bevel' : 'Tramos rectos');
function vistaPaginas(v) {
  if (!M.paginaImg) {
    const c = M.catalogo;
    v.innerHTML = `<p class="conteo">Páginas ${esc(c.paginas)} del ${esc(c.edicion)}. Todavía no hay imágenes de las páginas de esta marca: cada enlace abre el PDF en esa página.</p>
      <div class="paginas-lista">${(M.paginas || []).map(([p, t]) => `<a href="${esc(c.archivo)}#page=${p + c.offsetPdf}" target="_blank">Pág. ${p}<small>${esc(t === 'Versión' ? versionEnPag(p) : t)}</small></a>`).join('')}</div>`;
    return;
  }
  v.innerHTML = `<p class="conteo">Páginas ${esc(M.catalogo.paginas)} del catálogo ${esc(M.catalogo.edicion)}. Haz clic para ampliar.</p>
    <div class="paginas">${PAGINAS.map((p) => `<figure data-pag="${p}"><img loading="lazy" src="${M.paginaImg(p)}" alt="Página ${p}"><figcaption>Pág. ${p} · ${TEMA_PAG(p)}</figcaption></figure>`).join('')}</div>`;
  v.querySelectorAll('figure').forEach((f) => f.onclick = () => abrirPagina(+f.dataset.pag));
}

const versionEnPag = (p) => Object.entries(M.versiones).filter(([, v]) => v.pag === p).map(([id]) => id).join(', ') || 'Versión';

// ---------- Detalle ----------
function elegir(item, ver) {
  const s = specsDe(item, ver);
  const n = Math.min(sel?.n || F.pistas || 1, s.anchos.length);
  sel = { item, ver, ang: sel?.ang || 90, n: Math.max(1, F.pistas ? Math.min(F.pistas, s.anchos.length) : n) };
  render();
  if (esMovil()) verMovil('detalle');
}

// ---------- Celular: una sección a la vez (Buscar · Curvas · Campo · Detalle) ----------
const esMovil = () => matchMedia('(max-width: 820px)').matches;
function marcarNav() {
  const v = document.body.dataset.vista || 'centro';
  document.querySelectorAll('#movilNav button').forEach((b) => b.classList.toggle('on', modoIdent ? b.dataset.v === 'ident'
    : b.dataset.v === v && (v !== 'centro' || (b.dataset.t === 'calc') === (tab === 'calc'))));
}
function verMovil(v, t) {
  document.body.dataset.vista = v;
  if (t && t !== tab) { tab = t; render(); }
  marcarNav();
  (v === 'centro' ? $('vista') : v === 'filtros' ? $('filtros') : $('detalle')).scrollTop = 0;
  window.scrollTo(0, 0);
}

function renderDetalle() {
  if (M.tipo === 'bandas') return renderDetalleBanda();
  const d = $('det');
  if (!sel) {
    d.innerHTML = `<div class="vacio"><h2>Elige una curva</h2><p class="hint">Haz clic en una fila de la tabla, o escribe un código (ej. 704.06.33) o una cadena (ej. RHMP 325) en el buscador.</p></div>`;
    return;
  }
  const { item, ver } = sel;
  const s = specsDe(item, ver);
  const esTab = item.kind === 'tab';
  const W = s.anchos[sel.n - 1];
  const cod = codigoDe(item, ver, sel.ang, sel.n);
  const P = esTab ? s.P : s.P;
  const titulo = esTab ? `${s.sistema} · ${s.id}` : `${M.marca} · ${nombreMag()} · ${ver}`;
  const tags = esTab ? [`<span class="tag">${esc(s.familia)}</span>`, `<span class="tag">Placa ${esc(s.placa)}</span>`] : [
    `<span class="tag ${s.material === 'Combi-X' ? 'x' : ''}">${esc(s.material)}</span>`,
    `<span class="tag">Placa ${esc(placaDe(item, ver))}</span>`,
    s.guia === null || s.guia === undefined ? '' : s.guia ? '<span class="tag">Con zapata guía</span>' : '<span class="tag warn">Sin zapata guía</span>',
    s.bajoPedido ? '<span class="tag warn">Bajo pedido</span>' : '',
    s.fueraDeTabla ? '<span class="tag warn">No está en la tabla</span>' : '',
  ];
  const variantes = !esTab && item.versiones.length > 1
    ? `<div class="variantes">${item.versiones.map((id) => `<button data-ver="${id}" class="${id === ver ? 'on' : ''}">${id} · ${M.versiones[id].material}</button>`).join('')}</div>` : '';

  const dims = esTab
    ? [['R', s.R], ['E paso', s.P], ['B', s.B], ['W', W], ['Pistas', `${sel.n}/${s.anchos.length}`]]
    : [['R', s.R], ['P', s.P], ['B', s.B], ['L', s.L], ['H', s.H]];

  const masPistas = s.masPistas || (esTab ? '' : `Más de ${s.anchos.length} pistas bajo pedido.`);
  const matriz = s.bajoPedido ? `<p class="hint">Sin códigos publicados: se cotiza bajo pedido con ${esc(M.marca)}.</p>` : `
    <table class="matriz"><thead><tr><th>Ángulo</th>${s.anchos.map((a, i) => `<th>${i + 1}<br><small>${a} mm</small></th>`).join('')}</tr></thead><tbody>
    ${ANGULOS.map((a) => `<tr><th>${a}°</th>${s.anchos.map((_, i) => { const c = codigoDe(item, ver, a, i + 1); return `<td data-a="${a}" data-n="${i + 1}" class="${a === sel.ang && i + 1 === sel.n ? 'on' : ''}">${esc(c || '–')}</td>`; }).join('')}</tr>`).join('')}
    </tbody></table>`;

  const pagLink = s.pag ? `<span class="pag" data-pag="${s.pag}">Catálogo pág. ${s.pag}</span>` : 'Sin página en el catálogo';
  const img = !esTab && s.img ? `<img class="recorte" src="${M.img}${s.img}" data-pag="${s.pag}" alt="Dibujo del catálogo, versión ${esc(ver)}" />`
    : M.paginaImg && s.pag ? `<img class="recorte" src="${M.paginaImg(s.pag)}" data-pag="${s.pag}" alt="Página ${s.pag} del catálogo" />`
    : s.pag ? `<a class="pdf-link" href="${esc(M.catalogo.archivo)}#page=${s.pag + M.catalogo.offsetPdf}" target="_blank">Abrir la página ${s.pag} del PDF ↗</a>` : '';

  d.innerHTML = `
    <div class="det-head"><h2>${esc(titulo)}</h2>${tags.join('')}</div>
    ${variantes}
    <div class="dims">${dims.map(([k, v]) => `<div><b>${fmt(v)}</b><span>${k}${k === 'Pistas' ? '' : ' mm'}</span></div>`).join('')}</div>

    <div class="cfg-lbl">Ángulo α</div>
    <div class="chips" id="cAng">${ANGULOS.map((a) => `<button data-a="${a}" class="${a === sel.ang ? 'on' : ''}">${a}°</button>`).join('')}</div>
    <div class="cfg-lbl">Número de pistas</div>
    <div class="chips" id="cN">${s.anchos.map((a, i) => `<button data-n="${i + 1}" class="${i + 1 === sel.n ? 'on' : ''}">${i + 1} · ${a} mm</button>`).join('')}</div>

    <div class="codigo">
      <div><div class="num">${esc(cod || 'Bajo pedido')}</div>
      <div class="sub">${esc(esTab ? s.id : ver)} · ${sel.ang}° · ${sel.n} pista${sel.n > 1 ? 's' : ''} · W = ${W} mm</div></div>
      <div class="acc">${cod ? '<button id="cCopiar">Copiar</button><button id="cAgregar">+ Lista</button>' : ''}</div>
    </div>
    <button id="cCampo" class="ghost full-w">📏 Medidas para verificar en campo</button>

    ${plano({ R: s.R, P: P || 0, B: s.B, n: sel.n, W, ang: sel.ang, L: s.L || 0 })}

    <h3>Códigos por ángulo y pistas</h3>
    ${matriz}
    ${masPistas ? `<p class="hint">${esc(masPistas)}</p>` : ''}

    <h3>Cadenas compatibles</h3>
    ${s.acero.length ? `<div class="hint">Acero</div><ul class="cadenas">${s.acero.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>` : ''}
    ${s.plastico.length ? `<div class="hint">Plástico</div><ul class="cadenas">${s.plastico.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>` : ''}
    ${s.cadenas?.length ? `<div class="hint">Material no confirmado</div><ul class="cadenas">${s.cadenas.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>` : ''}
    ${s.notas.length ? `<h3>Notas</h3><ul class="notas">${s.notas.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}

    <h3>Dibujo del catálogo · ${pagLink}</h3>
    ${img}`;

  d.querySelectorAll('.variantes button').forEach((b) => b.onclick = () => { sel.ver = b.dataset.ver; render(); });
  $('cAng').onclick = (e) => { const b = e.target.closest('button'); if (b) { sel.ang = +b.dataset.a; render(); } };
  $('cN').onclick = (e) => { const b = e.target.closest('button'); if (b) { sel.n = +b.dataset.n; render(); } };
  d.querySelectorAll('table.matriz td').forEach((td) => td.onclick = () => { sel.ang = +td.dataset.a; sel.n = +td.dataset.n; render(); });
  $('cCampo').onclick = () => { abrirInversa(item.key, ver, sel.ang, sel.n); tab = 'calc'; render(); if (esMovil()) verMovil('centro'); };
  if (cod) {
    const desc = esTab
      ? `Curva ${s.sistema} ${s.id}, ${sel.ang}°, ${sel.n} pista(s), W=${W} mm, R=${s.R} mm`
      : `Curva ${M.marca === 'Rexnord' ? 'Magnetflex' : M.marca + ' magnética'} ${s.material} ${ver}, ${sel.ang}°, ${sel.n} pista(s), W=${W} mm, R=${s.R} mm`;
    $('cCopiar').onclick = () => copiar(cod);
    $('cAgregar').onclick = () => agregar(cod, desc);
  }
}

// Plano en planta de la curva: R al eje de la primera pista, pistas hacia afuera a paso P,
// cuerpo de ancho W (B/2 del borde interior al eje de la primera pista), tramos rectos L en ambos extremos.
function plano({ R, P, B, n, W, ang, L }) {
  const a = (ang * Math.PI) / 180;
  const rIn = R - B / 2, rOut = rIn + W;
  // Coordenadas con y hacia arriba: la curva entra por arriba a la izquierda (dirección +x) y gira en sentido horario.
  const pt = (r, t) => [r * Math.sin(t), r * Math.cos(t)]; // t = 0 en la entrada
  const tan = (t) => [Math.cos(t), -Math.sin(t)];
  const ext = (r, t, d) => { const [x, y] = pt(r, t); const [u, v] = tan(t); return [x + u * d, y + v * d]; };
  const S = ([x, y]) => `${x.toFixed(1)},${(-y).toFixed(1)}`;
  const arc = (r, t0, t1, sweep) => `A ${r} ${r} 0 ${Math.abs(t1 - t0) > Math.PI ? 1 : 0} ${sweep} ${S(pt(r, t1))}`;
  const bodyPath = `M ${S([-L, rOut])} L ${S(pt(rOut, 0))} ${arc(rOut, 0, a, 1)} L ${S(ext(rOut, a, L))} L ${S(ext(rIn, a, L))} L ${S(pt(rIn, a))} ${arc(rIn, a, 0, 0)} L ${S([-L, rIn])} Z`;
  const ejes = Array.from({ length: n }, (_, i) => R + i * P).map((r) =>
    `<path d="M ${S([-L, r])} L ${S(pt(r, 0))} ${arc(r, 0, a, 1)} L ${S(ext(r, a, L))}" class="eje"/>`).join('');
  // Límites
  const pts = [[0, 0], [-L, rOut], [-L, rIn], ext(rOut, a, L), ext(rIn, a, L)];
  for (let k = 0; k <= 24; k++) pts.push(pt(rOut, (a * k) / 24));
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => -p[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const size = Math.max(maxX - minX, maxY - minY);
  const pad = size * 0.14;
  const fs = size * 0.045;
  const extraIzq = fs * 4.2; // espacio para la etiqueta W
  const vb = [minX - pad - extraIzq, minY - pad, maxX - minX + 2 * pad + extraIzq, maxY - minY + 2 * pad];
  const tm = a / 2;
  const [rx, ry] = pt(R, tm);
  const angR = rIn * 0.35;
  const lblA = pt(angR + fs * 1.3, a * 0.25);
  const wy = -(rIn + rOut) / 2;
  return `<svg class="plano" viewBox="${vb.map((x) => x.toFixed(1)).join(' ')}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Plano de la curva">
    <style>
      .cuerpo{fill:rgba(242,169,0,.14);stroke:var(--accent);stroke-width:2;vector-effect:non-scaling-stroke}
      .eje{fill:none;stroke:var(--muted);stroke-dasharray:6 5;stroke-width:1;vector-effect:non-scaling-stroke}
      .cota{stroke:var(--text);stroke-width:1;vector-effect:non-scaling-stroke;fill:none}
      .tx{fill:var(--text);font:600 ${fs.toFixed(1)}px "Segoe UI",sans-serif}
      .tm{fill:var(--muted);font:${(fs * 0.8).toFixed(1)}px "Segoe UI",sans-serif}
    </style>
    <path d="${bodyPath}" class="cuerpo"/>
    ${ejes}
    <circle cx="0" cy="0" r="${(size * 0.008).toFixed(1)}" fill="var(--text)"/>
    <line x1="0" y1="0" x2="${rx.toFixed(1)}" y2="${(-ry).toFixed(1)}" class="cota"/>
    <text x="${(rx * 0.5).toFixed(1)}" y="${(-ry * 0.5 - fs * 0.4).toFixed(1)}" class="tx">R ${R}</text>
    <path d="M ${S(pt(angR, 0))} ${arc(angR, 0, a, 1)}" class="cota"/>
    <text x="${lblA[0].toFixed(1)}" y="${(-lblA[1]).toFixed(1)}" class="tx" text-anchor="middle">${ang}°</text>
    <text x="${(-L - pad * 0.15).toFixed(1)}" y="${(wy + fs * 0.35).toFixed(1)}" class="tx" text-anchor="end">W ${W}</text>
    ${L ? `<text x="${(-L / 2).toFixed(1)}" y="${(-rOut - fs * 0.5).toFixed(1)}" class="tm" text-anchor="middle">L ${L}</text>` : ''}
    <text x="${(minX - pad * 0.8 - extraIzq).toFixed(1)}" y="${(maxY + pad * 0.75).toFixed(1)}" class="tm">Esquema a escala · ${n} pista${n > 1 ? 's' : ''}${P && n > 1 ? ` a ${P} mm` : ''} · cotas en mm</text>
  </svg>`;
}

// ---------- API para la calculadora ----------
const api = {
  get M() { return M; },
  get ITEMS() { return ITEMS; },
  get sel() { return sel; },
  specsDe, codigoDe, plano, esc,
  placaDe, nombreMag,
  seleccionar(item, ver, ang, n) {
    if (item.M && item.M !== M) { usarMarca(item.M.id); item = ITEMS.find((i) => i.key === item.key) || item; }
    sel = { item, ver, ang, n }; render();
    if (esMovil()) verMovil('detalle');
  },
  usarMarca: (id) => usarMarca(id),
  salirIdent: () => salirIdent(),
  // Todas las marcas con catálogo, para identificar una curva sin saber de qué marca es
  get marcas() { return MARCAS.filter((m) => m.data).map((m) => ({ id: m.id, marca: m.nombre, M: m.data, ITEMS: indice(m.data).ITEMS })); },
  buscarCodigoTodas(q) {
    const k = norm(q); if (k.length < 5) return null;
    for (const m of MARCAS.filter((x) => x.data)) { const h = indice(m.data).CODIGOS.get(k); if (h) return h; }
    return null;
  },
  redibujar: () => render(),
  buscarCodigo: (q) => buscarCodigo(q),
  get lista() { return lista; },
  agregar: (codigo, desc, marca) => agregar(codigo, desc, marca),
  copiar: (txt) => copiar(txt),
};

// ---------- Lista para cotizar ----------
const LKEY = 'curvas-lista-v1';
let lista = JSON.parse(localStorage.getItem(LKEY) || '[]');
const guardar = () => { localStorage.setItem(LKEY, JSON.stringify(lista)); pintarLista(); };
function agregar(codigo, desc, marca = M.marca) {
  const ex = lista.find((x) => x.codigo === codigo);
  if (ex) ex.cant += 1; else lista.push({ marca, codigo, desc, cant: 1 });
  guardar(); toast(`Agregado: ${codigo}`);
}
function pintarLista() {
  $('listaN').textContent = lista.reduce((s, x) => s + x.cant, 0);
  const mn = $('movilN'); if (mn) { mn.textContent = $('listaN').textContent; mn.hidden = !lista.length; }
  $('lista').innerHTML = lista.length ? lista.map((x, i) => `<div class="item"><div><b>${esc(x.codigo)}</b><small>${esc(x.marca)} · ${esc(x.desc)}</small></div>
    <input type="number" min="1" value="${x.cant}" data-i="${i}" aria-label="Cantidad"><button data-del="${i}" title="Quitar">✕</button></div>`).join('')
    : '<p class="hint">Agrega curvas con "+ Lista" para armar una cotización.</p>';
  $('lista').querySelectorAll('input').forEach((inp) => inp.onchange = () => { lista[+inp.dataset.i].cant = Math.max(1, +inp.value || 1); guardar(); });
  $('lista').querySelectorAll('button[data-del]').forEach((b) => b.onclick = () => { lista.splice(+b.dataset.del, 1); guardar(); });
}
$('copiarLista').onclick = () => copiar(lista.map((x) => `${x.cant} × ${x.codigo} — ${x.marca}: ${x.desc}`).join('\n') || '');
$('vaciarLista').onclick = () => { lista = []; guardar(); };

// ---------- Utilidades ----------
function copiar(txt) {
  if (!txt) return;
  navigator.clipboard?.writeText(txt).then(() => toast('Copiado'), () => toast('No se pudo copiar'));
}
let tt;
function toast(msg) { const t = $('toast'); t.textContent = msg; t.hidden = false; clearTimeout(tt); tt = setTimeout(() => (t.hidden = true), 1800); }

let pagAbierta = null;
function abrirPagina(p) {
  if (!M.paginaImg) { window.open(`${M.catalogo.archivo}#page=${p + M.catalogo.offsetPdf}`, '_blank'); return; }
  pagAbierta = p;
  $('mImg').src = M.paginaImg(p);
  $('mTitulo').textContent = `${M.marca} · ${M.catalogo.edicion} · pág. ${p} · ${TEMA_PAG(p)}`;
  $('modal').hidden = false;
}
$('mCerrar').onclick = () => ($('modal').hidden = true);
$('modal').onclick = (e) => { if (e.target.id === 'modal') $('modal').hidden = true; };
$('mPrev').onclick = () => pagAbierta > PAGINAS[0] && abrirPagina(pagAbierta - 1);
$('mNext').onclick = () => pagAbierta < PAGINAS.at(-1) && abrirPagina(pagAbierta + 1);
document.addEventListener('keydown', (e) => {
  if ($('modal').hidden) return;
  if (e.key === 'Escape') $('modal').hidden = true;
  if (e.key === 'ArrowLeft') $('mPrev').click();
  if (e.key === 'ArrowRight') $('mNext').click();
});
document.addEventListener('click', (e) => {
  const p = e.target.closest('[data-pag]');
  if (p && (p.classList.contains('pag') || p.classList.contains('recorte'))) abrirPagina(+p.dataset.pag);
});

// ---------- Arranque ----------
$('tabs').onclick = (e) => {
  const b = e.target.closest('button'); if (!b) return;
  tab = b.dataset.tab;
  document.querySelectorAll('#tabs button').forEach((x) => x.classList.toggle('active', x === b));
  render();
};
$('fBuscar').oninput = (e) => { F.q = e.target.value.trim(); render(); };
$('limpiar').onclick = () => {
  F.q = ''; $('fBuscar').value = ''; F.pistas = null;
  ['sistema', 'serie', 'placa', 'tipo', 'material', 'radio'].forEach((k) => F[k].clear());
  pintarFiltros(); render();
};

function entrarIdent() {
  modoIdent = true; document.body.dataset.ident = '1';
  $('marcas').querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.id === 'ident'));
  if (esMovil()) { document.body.dataset.vista = 'centro'; marcarNav(); }
  render(); $('vista').scrollTop = 0; window.scrollTo(0, 0);
}
function salirIdent() {
  modoIdent = false; delete document.body.dataset.ident;
  $('marcas').querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.id === M?.id));
}
function usarMarca(id) {
  if (id === 'ident') return entrarIdent();
  if (modoIdent) salirIdent();
  const m = MARCAS.find((x) => x.id === id);
  if (!m?.data) return;
  if (M !== m.data) F.serie.clear(); // las series son de cada marca
  M = m.data; sel = null; ({ ITEMS, CODIGOS } = indice(M)); pintarFiltros(); render();
  $('marcas').querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.id === id));
}
$('marcas').innerHTML = MARCAS.map((m) => `<button data-id="${m.id}" ${m.data ? '' : 'disabled title="Catálogo pendiente"'}>${esc(m.nombre)}${m.data ? '' : '<small>pronto</small>'}</button>`).join('')
  + '<button data-id="ident" class="ident-btn" title="Identificar una curva por sus medidas, sin importar la marca">🎯 Identificar</button>';
$('marcas').onclick = (e) => { const b = e.target.closest('button'); if (b && !b.disabled) usarMarca(b.dataset.id); };
usarMarca('rexnord');
pintarLista();
document.body.dataset.vista = 'centro';
$('movilNav').onclick = (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.v === 'ident') { entrarIdent(); marcarNav(); return; }
  if (modoIdent) { salirIdent(); render(); } // la barra de abajo regresa a la marca
  verMovil(b.dataset.v, b.dataset.t);
};
// Al cambiar de pestaña arriba, la barra de abajo lo refleja
$('tabs').addEventListener('click', () => setTimeout(marcarNav));

// ---------- Modo claro / oscuro ----------
function pintarTema() {
  const claro = document.documentElement.dataset.tema === 'claro';
  $('tema').textContent = claro ? '🌙' : '☀️';
  $('tema').title = claro ? 'Cambiar a modo oscuro' : 'Cambiar a modo claro';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', claro ? '#ffffff' : '#161b22');
}
$('tema').onclick = () => {
  const nuevo = document.documentElement.dataset.tema === 'claro' ? 'oscuro' : 'claro';
  document.documentElement.dataset.tema = nuevo;
  try { localStorage.setItem('curvas-tema', nuevo); } catch { /* sin almacenamiento */ }
  pintarTema();
};
pintarTema();

// ---------- Sin internet: service worker (solo en https o localhost) ----------
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  // updateViaCache 'none': el navegador busca siempre un sw.js nuevo; al llegar una versión nueva la página se recarga sola
  const habiaControl = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((r) => r.update()).catch((e) => console.warn('Sin modo offline:', e.message));
  let recargado = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!habiaControl || recargado) return; // primera instalación: no hace falta recargar
    recargado = true;
    toast('Hay una versión nueva: actualizando…');
    setTimeout(() => location.reload(), 900);
  });
}
