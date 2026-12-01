// Calculadora de curvas en dos sentidos:
//  · "medidas": mides la curva instalada y te dice qué versión del catálogo es.
//  · "curva": eliges una curva del catálogo (o de tu lista) y te dice qué debe medir en campo.
//
// Convención geométrica (igual que el catálogo y el plano del detalle):
//  R  = radio al EJE de la pista interior (la más cercana al centro de la curva)
//  B  = ancho básico; el eje de la pista interior está a B/2 del borde interior
//  P  = paso entre ejes de pistas;  W = B + (n − 1)·P  (ancho total del perfil)
//  L  = tramo recto de entrada en cada extremo;  H = altura total (superior + retorno)

import { diagrama, resaltar, CAPAS } from './diagrama.js?v=20261201080454';
import intralox, { radioMinDe, anchoValido, factorDe } from './data-intralox.js?v=20261201080454';
import { alEstado, entrar as entrarNube, salir as salirNube, recuperar as recuperarNube, sincronizar, estadoActual } from './nube.js?v=20261201080454';
import { leer as leerProyectos, escribir as escribirProyectos, exportar as exportarProyecto, importar as importarProyecto, nuevoId, proyectoActivo, curvaActiva } from './proyectos.js?v=20261201080454';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const ANGULOS = [15, 30, 45, 60, 75, 90];
const IN = 25.4;
// Tolerancias usadas para identificar (y mostradas en el modo inverso)
const TOL = { W: 4, P: 3, margen: 3, L: 8, H: 3 };
const tolR = (r) => Math.max(10, r * 0.02);

// ---------- Geometría ----------
export function geometria({ R, B, P, W, n, ang, L }) {
  const a = (ang * Math.PI) / 180;
  const rIn = R - B / 2, rOut = rIn + W;
  const ejes = Array.from({ length: n }, (_, i) => R + i * (P || 0));
  const cuerda = (r) => 2 * r * Math.sin(a / 2);
  const flecha = (r) => r * (1 - Math.cos(a / 2));
  // Huella en planta, misma orientación que el plano: entra por arriba en dirección +x
  const pt = (r, t) => [r * Math.sin(t), r * Math.cos(t)];
  const ext = (r, t, d) => { const [x, y] = pt(r, t); return [x + Math.cos(t) * d, y - Math.sin(t) * d]; };
  const pts = [[-L, rIn], [-L, rOut], ext(rIn, a, L), ext(rOut, a, L)];
  for (let k = 0; k <= 48; k++) { pts.push(pt(rIn, (a * k) / 48)); pts.push(pt(rOut, (a * k) / 48)); }
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  return {
    rIn, rOut, ejes, margen: B / 2,
    cuerdaIn: cuerda(rIn), flechaIn: flecha(rIn), cuerdaOut: cuerda(rOut), flechaOut: flecha(rOut),
    cuerdaEje: cuerda(R), flechaEje: flecha(R),
    arcoIn: rIn * a, arcoOut: rOut * a, arcosEjes: ejes.map((r) => r * a),
    largoEjes: ejes.map((r) => r * a + 2 * L), // largo de pista por cadena, incluyendo los dos tramos rectos
    huellaX: Math.max(...xs) - Math.min(...xs), huellaY: Math.max(...ys) - Math.min(...ys),
    // Tangentes del borde exterior: vértice V donde se cruzan los bordes rectos prolongados
    tanT: rOut * Math.tan(a / 2), tanE: rOut * (1 / Math.cos(a / 2) - 1),
  };
}
// Radio a partir de cuerda c y flecha f medidas sobre el mismo arco
export const radioCuerdaFlecha = (c, f) => (c > 0 && f > 0 ? (c * c) / (8 * f) + f / 2 : null);
// Con cinta flexible por los dos bordes del arco: la diferencia de largos es W·θ
export function porCinta(aIn, aOut, W) {
  if (!(aIn > 0 && aOut > aIn && W > 0)) return null;
  const t = (aOut - aIn) / W;
  if (t <= 0 || t > Math.PI * 0.75) return null;
  return { rIn: aIn / t, ang: (t * 180) / Math.PI };
}
// Separación regla ↔ arco a una distancia x del centro de una regla de largo c apoyada en el arco
const ordenada = (r, c, x) => Math.sqrt(r * r - x * x) - Math.sqrt(r * r - (c / 2) ** 2);
const angMasCercano = (a) => ANGULOS.reduce((b, x) => (Math.abs(x - a) < Math.abs(b - a) ? x : b));

// ---------- Estado de la calculadora (se guarda en el navegador) ----------
const SKEY = 'curvas-calc-v3';
const M0 = { etiqueta: '', sistema: '', placa: '', tipo: '', material: '', guia: '', ang: '', n: '', W: '', P: '', margen: '', L: '', H: '', notas: '', meds: [] };
const nuevoM = () => JSON.parse(JSON.stringify(M0));
const st = { modo: 'medidas', unidad: 'mm', regla: 1000, m: nuevoM(), curva: null, capas: ['lados'], diagGrande: false, alcance: 'todas' };

// Convierte una captura de la versión anterior (un solo método de radio y de ángulo) a la lista de mediciones
function migrar(o = {}) {
  const m = nuevoM();
  for (const k of ['etiqueta', 'sistema', 'placa', 'tipo', 'material', 'guia', 'n', 'W', 'P', 'margen', 'L', 'H']) if (o[k] !== undefined) m[k] = o[k];
  if (o.angMetodo === 'elegir' && o.ang) m.ang = o.ang;
  const add = (t, v) => m.meds.push({ id: nuevoId(), t, ...v });
  if (o.R && o.rMetodo === 'eje') add('rEje', { R: o.R });
  if (o.R && o.rMetodo === 'borde') add('rBorde', { R: o.R });
  if (o.c && o.rMetodo === 'cuerdaBorde') add('cfIn', { c: o.c, f: o.f });
  if (o.c && o.rMetodo === 'cuerdaEje') add('cfEje', { c: o.c, f: o.f });
  if (o.tT && o.rMetodo === 'tangente') add('tanT', { T: o.tT });
  if (o.tE && o.rMetodo === 'externa') add('tanE', { E: o.tE });
  if ((o.aIn || o.aOut) && (o.rMetodo === 'cinta' || o.angMetodo === 'cinta')) add('arcos', { aIn: o.aIn, aOut: o.aOut });
  if (o.ce && o.angMetodo === 'cuerda') add('ceIn', { c: o.ce });
  return m;
}
try {
  const g = JSON.parse(localStorage.getItem(SKEY) || 'null');
  if (g) Object.assign(st, g, { m: { ...nuevoM(), ...(g.m || {}) } });
  else {
    const g2 = JSON.parse(localStorage.getItem('curvas-calc-v2') || 'null');
    if (g2) { const { m, ...resto } = g2; Object.assign(st, resto, { m: migrar(m) }); }
  }
} catch { /* estado corrupto: se ignora */ }
if (!Array.isArray(st.m.meds)) st.m.meds = [];

let foco = '';
let irAMarca = null; // marca a la que hay que cambiar al abrir una curva de otra marca
const guardarSt = () => { try { localStorage.setItem(SKEY, JSON.stringify(st)); } catch { /* sin espacio */ } };

const num = (v) => { const x = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(x) ? x : null; };
const aMM = (x) => (x === null ? null : st.unidad === 'in' ? x * IN : x);
// Longitud capturada → mm, según la unidad elegida
const mm = (k) => aMM(num(st.m[k]));
const mmMed = (med, k) => aMM(num(med[k]));
const r0 = (x) => (x === null || x === undefined ? '–' : Math.round(x).toLocaleString('es-MX'));
const r1 = (x) => (x === null || x === undefined ? '–' : (Math.round(x * 10) / 10).toLocaleString('es-MX'));
const pulg = (x) => (x === null || x === undefined ? '' : `<small class="in">${(x / IN).toFixed(2)}"</small>`);
const enU = (x) => (x === null || x === undefined ? '–' : st.unidad === 'in' ? `${(x / IN).toFixed(2)}"` : `${r1(x)}`);

// ---------- Tipos de medición ----------
// Cada medición se compara directamente con lo que debería medir cada curva del catálogo.
// ang: true = depende del ángulo (si no lo sabes, se estima el que mejor encaja en cada curva).
const TIPOS = {
  rEje: { nombre: 'Radio al centro de la cadena interior', corto: 'R eje', capa: 'radios', campos: [['R', 'Radio', 'Del centro de giro al centro de la 1ª cadena']] },
  rBorde: { nombre: 'Radio al borde interior', corto: 'R borde int.', capa: 'radios', campos: [['R', 'Radio', 'Del centro de giro al borde interior del perfil']] },
  rExt: { nombre: 'Radio al borde exterior', corto: 'R borde ext.', capa: 'radios', campos: [['R', 'Radio', 'Del centro de giro al borde exterior del perfil']] },
  cfIn: { nombre: 'Cuerda y flecha · borde interior', corto: 'Cuerda/flecha int.', capa: 'cuerdas', campos: [['c', 'Cuerda c', 'Regla o hilo entre dos puntos del arco (cualquier largo)'], ['f', 'Flecha f', 'A la mitad, de la regla al arco']] },
  cfEje: { nombre: 'Cuerda y flecha · centro de la cadena interior', corto: 'Cuerda/flecha eje', capa: 'cuerdas', campos: [['c', 'Cuerda c', 'Entre dos puntos del centro de la cadena'], ['f', 'Flecha f', 'A la mitad']] },
  cfExt: { nombre: 'Cuerda y flecha · borde exterior', corto: 'Cuerda/flecha ext.', capa: 'cuerdas', campos: [['c', 'Cuerda c', 'Entre dos puntos del borde exterior'], ['f', 'Flecha f', 'A la mitad, de la regla al arco']] },
  ceIn: { nombre: 'Cuerda de extremo a extremo · borde interior', corto: 'Cuerda total int.', capa: 'cuerdas', ang: true, campos: [['c', 'Cuerda', 'Entre los puntos donde empieza y termina el arco'], ['f', 'Flecha (opcional)', 'A la mitad de esa cuerda']] },
  ceExt: { nombre: 'Cuerda de extremo a extremo · borde exterior', corto: 'Cuerda total ext.', capa: 'cuerdas', ang: true, campos: [['c', 'Cuerda', 'Entre los puntos donde empieza y termina el arco'], ['f', 'Flecha (opcional)', 'A la mitad de esa cuerda']] },
  arcos: { nombre: 'Largo de arco con cinta flexible', corto: 'Arcos (cinta)', capa: 'lados', ang: true, campos: [['aIn', 'Arco borde interior', 'Solo el tramo curvo'], ['aOut', 'Arco borde exterior', 'Mismos extremos, por fuera']] },
  tanT: { nombre: 'Tangentes · vértice V → inicio del arco (T)', corto: 'Tangente T', capa: 'tan', ang: true, campos: [['T', 'Distancia T', 'Prolonga con hilo los bordes rectos exteriores hasta que se crucen en V']] },
  tanE: { nombre: 'Tangentes · vértice V → mitad del arco (E)', corto: 'Externa E', capa: 'tan', ang: true, campos: [['E', 'Distancia E', 'De V al borde exterior, a la mitad del arco']] },
  huella: { nombre: 'Huella en planta (largo × ancho)', corto: 'Huella', capa: 'huella', ang: true, campos: [['X', 'Largo X', 'Rectángulo que ocupa la curva, en el sentido de entrada'], ['Y', 'Ancho Y', 'Perpendicular a la entrada']] },
};
const TIPO_POR_CAPA = { radios: 'rEje', cuerdas: 'cfIn', lados: 'arcos', tan: 'tanT', huella: 'huella' };
const tolL = (v) => Math.max(10, Math.abs(v) * 0.025); // longitudes que dependen del ángulo
const flechaDe = (r, c) => (c > 0 && c < 2 * r ? r - Math.sqrt(r * r - (c / 2) ** 2) : null);

// Geometría de un candidato a cierto ángulo
function geoDe(c, ang) {
  const s = c.s; const rIn = s.R - s.B / 2, rOut = rIn + c.W, a = ang ? (ang * Math.PI) / 180 : null;
  return { R: s.R, B: s.B, P: s.P, W: c.W, L: s.L || 0, rIn, rOut, a, ang };
}
// Lo que debería medir la curva para cada campo de una medición
function esperado(t, g, med) {
  const a = g.a;
  const radioDe = { cfIn: g.rIn, cfEje: g.R, cfExt: g.rOut, ceIn: g.rIn, ceExt: g.rOut };
  switch (t) {
    case 'rEje': return { R: g.R };
    case 'rBorde': return { R: g.rIn };
    case 'rExt': return { R: g.rOut };
    case 'cfIn': case 'cfEje': case 'cfExt': { const r = radioDe[t]; const c = med ? mmMed(med, 'c') : null; return { r, f: c ? flechaDe(r, c) : null }; }
    case 'ceIn': case 'ceExt': { if (!a) return {}; const r = radioDe[t]; return { c: 2 * r * Math.sin(a / 2), f: r * (1 - Math.cos(a / 2)) }; }
    case 'arcos': return a ? { aIn: g.rIn * a, aOut: g.rOut * a } : {};
    case 'tanT': return a && a < 2.2 ? { T: g.rOut * Math.tan(a / 2) } : {};
    case 'tanE': return a && a < 2.2 ? { E: g.rOut * (1 / Math.cos(a / 2) - 1) } : {};
    case 'huella': { if (!a) return {}; const h = geometria({ R: g.R, B: g.B, P: g.P, W: g.W, n: 1, ang: g.ang, L: g.L }); return { X: h.huellaX, Y: h.huellaY }; }
    default: return {};
  }
}
const llena = (med) => TIPOS[med.t]?.campos.some(([k]) => num(med[k]) !== null);

// Compara las mediciones de la lista con un candidato a un ángulo dado
function evalMeds(meds, c, ang) {
  const g = geoDe(c, ang); const det = []; let score = 0, usados = 0;
  const add = (nombre, medido, cat, tol, clave, extra = '') => {
    usados++;
    if (cat === null || cat === undefined) { score += 0.5; det.push({ nombre, medido, catalogo: '–', ok: 'na', unidad: 'mm', clave, extra }); return; }
    const z = Math.abs(medido - cat) / tol; score += z * z;
    det.push({ nombre, medido, catalogo: cat, ok: z <= 1 ? 'si' : z <= 2.5 ? 'casi' : 'no', unidad: 'mm', clave, extra });
  };
  for (const med of meds) {
    const T = TIPOS[med.t]; if (!T) continue;
    if (T.ang && !ang) continue;
    const e = esperado(med.t, g, med);
    if (med.t.startsWith('cf')) {
      const cM = mmMed(med, 'c'), fM = mmMed(med, 'f');
      if (cM && fM) {
        const rM = radioCuerdaFlecha(cM, fM);
        add(`R por cuerda/flecha (${T.corto.split(' ').pop()})`, rM, e.r, tolR(e.r) * 1.5, med.id + ':f', e.f !== null ? `con c ${r0(cM)} la flecha debería ser ${r1(e.f)}` : 'la cuerda es más larga que el arco');
      }
      continue;
    }
    for (const [k, etq] of T.campos) {
      const v = mmMed(med, k); if (v === null) continue;
      const cat = e[k];
      const tol = med.t.startsWith('r') ? tolR(cat || v) : tolL(cat || v);
      add(`${T.corto} · ${etq.replace(' (opcional)', '')}`, v, cat ?? null, tol, med.id + ':' + k);
    }
  }
  return { score, det, usados };
}

// ---------- Candidatos ----------
// Candidatos de todas las marcas cargadas (o solo de la activa)
function candidatos(api) {
  const out = [];
  const items = st.alcance === 'marca' ? api.ITEMS : api.marcas.flatMap((x) => x.ITEMS);
  for (const it of items) for (const ver of it.versiones) {
    const s = api.specsDe(it, ver);
    const sistema = it.kind === 'tab' ? s.sistema : 'Magnetflex';
    const material = it.kind === 'tab' ? 'PE' : s.material.replace(' (CIP)', '');
    s.anchos.forEach((W, i) => out.push({
      it, ver, s, n: i + 1, W, sistema, material, placa: api.placaDe(it, ver), marca: it.M?.marca || api.M.marca,
      Hs: typeof s.H === 'number' ? [s.H] : typeof s.H === 'string' ? s.H.split('/').map(Number) : [],
    }));
  }
  return out;
}

// Compara todo lo capturado con un candidato. Devuelve puntaje (menor = mejor), desglose y ángulo usado.
function comparar(m, c) {
  const det = []; let score = 0; let usados = 0;
  const add = (nombre, medido, catalogo, tol, clave) => {
    if (medido === null) return;
    usados++;
    if (catalogo === null || catalogo === undefined) { score += 0.5; det.push({ nombre, medido, catalogo: '–', ok: 'na', unidad: 'mm', clave }); return; }
    const z = Math.abs(medido - catalogo) / tol; score += z * z;
    det.push({ nombre, medido, catalogo, ok: z <= 1 ? 'si' : z <= 2.5 ? 'casi' : 'no', unidad: 'mm', clave });
  };
  const cat = (nombre, medido, catalogo, peso = 9) => {
    if (!medido) return;
    usados++;
    const ok = medido === catalogo;
    if (!ok) score += peso;
    det.push({ nombre, medido, catalogo, ok: ok ? 'si' : 'no', unidad: '' });
  };
  const s = c.s;
  cat('Sistema', m.sistema, c.sistema, 25);
  cat('Placa', m.placa, c.placa, 12);
  if (m.tipo && (s.acero.length || s.plastico.length)) cat('Cadena', m.tipo, (m.tipo === 'Acero' ? s.acero.length : s.plastico.length) ? m.tipo : (s.acero.length ? 'Acero' : 'Plástico'));
  if (m.material && c.sistema === 'Magnetflex') cat('Material', m.material, c.material, 6);
  if (m.guia && s.guia !== null && s.guia !== undefined) cat('Zapata guía', m.guia, s.guia ? 'Sí' : 'No', 6);
  add('Ancho total W', mm('W'), c.W, TOL.W, 'W');
  if (c.n > 1) add('Paso P', mm('P'), s.P, TOL.P, 'P');
  add('Borde → eje 1ª pista', mm('margen'), s.B / 2, TOL.margen, 'margen');
  add('Entrada recta L', mm('L'), s.L ?? null, TOL.L, 'L');
  const Hm = mm('H');
  if (Hm !== null) add('Altura H', Hm, c.Hs.length ? c.Hs.reduce((b, h) => (Math.abs(h - Hm) < Math.abs(b - Hm) ? h : b)) : null, TOL.H, 'H');
  // Mediciones de radio, cuerdas, arcos, tangentes y huella; si no sabes el ángulo, se busca el que mejor encaja
  const meds = m.meds.filter(llena);
  const angFijo = num(m.ang);
  const angs = angFijo ? [angFijo] : meds.some((x) => TIPOS[x.t]?.ang) ? ANGULOS : [null];
  let mejor = null;
  for (const a of angs) { const r = evalMeds(meds, c, a); if (!mejor || r.score < mejor.score) mejor = { ...r, ang: a }; }
  score += mejor.score; usados += mejor.usados; det.push(...mejor.det);
  return { score, det, usados, ang: mejor.ang, angAuto: !angFijo && mejor.ang !== null, pct: Math.round(100 * Math.exp(-score / 6)) };
}

function identificar(api) {
  const m = st.m;
  const n = num(m.n);
  let cs = candidatos(api);
  if (n) cs = cs.filter((c) => c.n === n);
  const res = cs.map((c) => ({ c, ...comparar(m, c) })).filter((r) => r.usados > 0);
  res.sort((a, b) => a.score - b.score || a.c.n - b.c.n);
  return res;
}

const nomVer = (c) => (c.sistema === 'Magnetflex' ? c.ver : c.s.id);
const nomSis = (c) => (c.sistema === 'Magnetflex' ? (c.it.M?.nombreMag || 'Magnetflex') : c.sistema);
const descDe = (c, ang) => (c.sistema === 'Magnetflex'
  ? `Curva ${c.marca === 'Rexnord' ? 'Magnetflex' : c.marca + ' magnética'} ${c.s.material} ${c.ver}, ${ang}°, ${c.n} pista(s), W=${c.W} mm, R=${c.s.R} mm`
  : `Curva ${c.s.sistema} ${c.s.id}, ${ang}°, ${c.n} pista(s), W=${c.W} mm, R=${c.s.R} mm`);

// ---------- Vista ----------
// Cuando llegan cambios de otro dispositivo: recarga la curva abierta y redibuja
let raizCalc = null, apiCalc = null;
window.addEventListener('curvas-remoto', () => {
  if (!raizCalc?.isConnected || st.modo !== 'medidas') return;
  const enfocado = document.activeElement?.closest?.('.calc-form');
  db = leerProyectos();
  const c = curvaActiva(db);
  if (c && !enfocado) st.m = { ...nuevoM(), ...JSON.parse(JSON.stringify(c.m || {})) };
  if (!enfocado) vistaCalc(raizCalc, apiCalc);
  else { const b = document.getElementById('calcProy'); if (b) barraProyecto(b, apiCalc, raizCalc); }
});

// Texto del indicador de nube
function textoNube(e) {
  const hora = (t) => new Date(t).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
  if (!e.email) return { ico: '☁', txt: 'Guardar en línea', cls: 'local' };
  if (e.state === 'syncing') return { ico: '⟳', txt: 'Sincronizando…', cls: 'sync' };
  if (e.state === 'offline') return { ico: '📴', txt: e.pend ? `Sin señal · ${e.pend} por subir` : 'Sin señal · todo guardado aquí', cls: 'offline' };
  if (e.state === 'error') return { ico: '⚠', txt: 'Error al sincronizar', cls: 'error' };
  if (e.pend) return { ico: '⏳', txt: `${e.pend} por subir`, cls: 'sync' };
  return { ico: '✓', txt: e.last ? `En la nube · ${hora(e.last)}` : 'En la nube', cls: 'ok' };
}
let quitarOyenteNube = null;

export function vistaCalc(v, api) {
  raizCalc = v; apiCalc = api;
  // Vista "lado a lado": formulario a la izquierda y diagramas apilados en una columna fija a la derecha
  // (en celular no aplica: la pantalla es angosta y el diagrama va arriba)
  const lado = st.diagLado && !st.diagOculto && !matchMedia('(max-width: 820px)').matches;
  const proy = st.modo === 'medidas' ? '<div id="calcProy"></div>' : '';
  const diag = `
    <div class="calc-diag ${st.diagOculto ? 'oculto' : ''}">
      <div class="calc-diag-bar"><b>Diagrama en vivo</b><span id="dgLeyenda"></span>
        <button id="dgLado" class="ghost" title="${st.diagLado ? 'Diagramas arriba, a todo lo ancho' : 'Formulario a la izquierda y diagramas en una columna a la derecha'}">${st.diagLado ? '▭ Arriba' : '◧ Lado a lado'}</button>
        <button id="dgGrande" class="ghost" title="${lado ? 'Columna de diagramas más ancha' : 'Planta a todo lo ancho'}">${st.diagGrande ? '⤡ Normal' : '⤢ Ampliar'}</button>
        <button id="dgToggle" class="ghost">${st.diagOculto ? 'Mostrar ▾' : 'Ocultar ▴'}</button></div>
      <div class="dg-capas" id="dgCapas"><span>Ver en el dibujo:</span>${CAPAS.map(([id, txt]) => `<button data-capa="${id}" class="${st.capas.includes(id) ? 'on' : ''}">${txt}</button>`).join('')}</div>
      <div id="calcDiag" class="${st.diagGrande && !lado ? 'grande' : ''}"></div>
    </div>`;
  v.innerHTML = `
    <div class="calc-modos">
      <button data-modo="medidas" class="${st.modo === 'medidas' ? 'on' : ''}">Medí una curva → ¿cuál es?</button>
      <button data-modo="curva" class="${st.modo === 'curva' ? 'on' : ''}">Tengo una curva → ¿qué debe medir?</button>
    </div>
    ${lado
      ? `<div class="calc-split ${st.diagGrande ? 'ancha' : ''}"><div class="calc-split-izq">${proy}<div id="calcCuerpo"></div></div><div class="calc-split-der">${diag}</div></div>`
      : `${proy}${diag}<div id="calcCuerpo"></div>`}`;
  v.querySelector('#dgToggle').onclick = () => { st.diagOculto = !st.diagOculto; guardarSt(); vistaCalc(v, api); };
  v.querySelector('#dgGrande').onclick = () => { st.diagGrande = !st.diagGrande; guardarSt(); vistaCalc(v, api); };
  v.querySelector('#dgLado').onclick = () => { st.diagLado = !st.diagLado; guardarSt(); vistaCalc(v, api); };
  const capasEl = v.querySelector('#dgCapas');
  capasEl.onclick = (e) => {
    const b = e.target.closest('button[data-capa]'); if (!b) return;
    const id = b.dataset.capa;
    st.capas = st.capas.includes(id) ? st.capas.filter((x) => x !== id) : [...st.capas, id];
    guardarSt();
    b.classList.toggle('on');
    // Prende o apaga la capa sin redibujar (las capas con algo medido siempre se ven)
    v.querySelectorAll(`#calcDiag .capa[data-dim="${id}"]:not([data-fija])`).forEach((g) => (st.capas.includes(id) ? g.removeAttribute('data-opc') : g.setAttribute('data-opc', '1')));
  };
  // Pasar el cursor por un botón de capa la muestra un momento
  capasEl.onmouseover = (e) => { const b = e.target.closest('button[data-capa]'); if (b) resaltar(document.getElementById('calcDiag'), b.dataset.capa); };
  capasEl.onmouseleave = () => resaltar(document.getElementById('calcDiag'), foco);
  v.querySelector('.calc-modos').onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    st.modo = b.dataset.modo; guardarSt(); vistaCalc(v, api);
  };
  if (st.modo === 'medidas') barraProyecto(v.querySelector('#calcProy'), api, v);
  (st.modo === 'medidas' ? modoMedidas : modoCurva)(v.querySelector('#calcCuerpo'), api);
}

const sel = (id, label, opciones, valor, ayuda = '') => `<label>${label}
  <select data-k="${id}">${opciones.map(([val, txt]) => `<option value="${val}" ${String(valor) === String(val) ? 'selected' : ''}>${txt}</option>`).join('')}</select>${ayuda ? `<small>${ayuda}</small>` : ''}</label>`;
const inp = (id, label, valor, ayuda = '', ph = st.unidad) => `<label>${label}<input data-k="${id}" inputmode="decimal" value="${valor ?? ''}" placeholder="${ph}" />${ayuda ? `<small>${ayuda}</small>` : ''}</label>`;

// ---------- Proyectos ----------
let db = leerProyectos();
let guardadoA = null;
function guardarCurvaActiva(res) {
  db = leerProyectos(); // siempre sobre lo último guardado (pudo llegar algo de la nube)
  const c = curvaActiva(db); if (!c) return;
  c.m = JSON.parse(JSON.stringify(st.m)); c.unidad = st.unidad; c.fecha = new Date().toISOString();
  c.nombre = st.m.etiqueta || c.nombre;
  if (res) {
    const b = res[0];
    c.resultado = b ? { marca: b.c.marca, ver: nomVer(b.c), n: b.c.n, R: b.c.s.R, W: b.c.W, ang: b.ang, pct: b.pct, empates: res.filter((r) => Math.abs(r.score - b.score) < 0.01).length } : null;
  }
  escribirProyectos(db); guardadoA = new Date();
  const e = document.getElementById('pEstado');
  if (e) e.textContent = `Guardado ${guardadoA.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })}`;
}
function abrirCurva(pId, cId) {
  db = leerProyectos();
  db.activo = pId ? { p: pId, c: cId || null } : null;
  const c = curvaActiva(db);
  if (c) { st.m = { ...nuevoM(), ...JSON.parse(JSON.stringify(c.m || {})) }; st.unidad = c.unidad || st.unidad; }
  escribirProyectos(db); guardarSt();
}
function nuevaCurva(nombre) {
  db = leerProyectos();
  let p = proyectoActivo(db);
  if (!p) {
    p = { id: nuevoId(), nombre: `Levantamiento ${new Date().toLocaleDateString('es-MX')}`, creado: new Date().toISOString(), curvas: [] };
    db.proyectos.push(p);
  }
  const c = { id: nuevoId(), nombre, fecha: new Date().toISOString(), unidad: st.unidad, m: { ...nuevoM(), etiqueta: nombre }, resultado: null };
  p.curvas.push(c);
  db.activo = { p: p.id, c: c.id };
  st.m = JSON.parse(JSON.stringify(c.m));
  escribirProyectos(db); guardarSt();
}
function barraProyecto(el, api, raiz) {
  db = leerProyectos();
  let p = proyectoActivo(db), c = curvaActiva(db);
  // Antes de cada acción se relee lo guardado (pudo llegar algo de la nube mientras tanto)
  const refrescar = () => { db = leerProyectos(); p = proyectoActivo(db); c = curvaActiva(db); };
  el.innerHTML = `<div class="proy">
    <div class="proy-fila">
      <label>Proyecto<select id="pSel"><option value="">— Sin proyecto (no se guarda) —</option>${db.proyectos.map((x) => `<option value="${x.id}" ${p && x.id === p.id ? 'selected' : ''}>${esc(x.nombre)} (${x.curvas.length})</option>`).join('')}</select></label>
      <button id="pNuevo" class="ghost" title="Nuevo proyecto">+ Proyecto</button>
      ${p ? `<label>Curva<select id="cSel"><option value="">— elige —</option>${p.curvas.map((x) => `<option value="${x.id}" ${c && x.id === c.id ? 'selected' : ''}>${esc(x.nombre)}${x.resultado ? ` · ${esc(x.resultado.ver)}` : ''}</option>`).join('')}</select></label>` : ''}
      <button id="cNueva">+ Curva</button>
      <button id="nubeBtn" class="nube-btn" type="button"></button>
      <span id="pEstado" class="hint">${c ? (guardadoA ? 'Guardado' : 'Se guarda sola') : p ? 'Elige o crea una curva para guardar' : 'Crea una curva para guardar tus medidas'}</span>
      <details class="proy-mas"><summary>Más ▾</summary><div>
        ${p ? '<button id="pResumen" class="ghost">📋 Resumen del proyecto</button><button id="pExport" class="ghost">⬇ Exportar proyecto (.json)</button>' : ''}
        <label class="btn-file ghost">⬆ Importar .json<input id="pImport" type="file" accept=".json,application/json" hidden></label>
        ${p ? '<button id="pRenombrar" class="ghost">Renombrar proyecto</button>' : ''}
        ${c ? '<button id="cDuplicar" class="ghost">Duplicar curva</button><button id="cBorrar" class="ghost peligro">Borrar curva</button>' : ''}
        ${p ? '<button id="pBorrar" class="ghost peligro">Borrar proyecto</button>' : ''}
      </div></details>
    </div>
    <div id="nubePanel" hidden></div>
    <div id="pResumenCaja"></div>
  </div>`;
  const re = () => vistaCalc(raiz, api);
  // ---- Nube: indicador y panel de cuenta
  const nubeBtn = el.querySelector('#nubeBtn'), nubePanel = el.querySelector('#nubePanel');
  quitarOyenteNube?.();
  quitarOyenteNube = alEstado((e) => {
    if (!nubeBtn.isConnected) return;
    const t = textoNube(e);
    nubeBtn.className = `nube-btn ${t.cls}`;
    nubeBtn.innerHTML = `<span>${t.ico}</span>${esc(t.txt)}`;
    nubeBtn.title = e.error || (e.email ? `Sesión: ${e.email}` : 'Inicia sesión para guardar tus proyectos en línea y verlos en todos tus dispositivos');
    if (!nubePanel.hidden) pintarPanelNube();
  });
  function pintarPanelNube() {
    const e = estadoActual();
    nubePanel.innerHTML = e.email ? `
      <p><b>${esc(e.email)}</b> · ${esc(textoNube(e).txt)}</p>
      ${e.error ? `<p class="calc-warn">${esc(e.error)}</p>` : ''}
      <p class="hint">Tus proyectos se guardan primero en este dispositivo y se suben solos cuando hay señal. En otro celular o computadora, inicia sesión con la misma cuenta y aparecen.</p>
      <div class="btn-grid"><button id="nubeSync">⟳ Sincronizar ahora</button><button id="nubeSalir" class="ghost">Cerrar sesión</button></div>`
      : `
      <p><b>Guardar en línea</b>: inicia sesión con tu cuenta de Fábricas (fabricas.eleazar.app) para respaldar tus proyectos y verlos en el celular y la computadora. Sin señal sigue funcionando: lo capturado se sube solo al volver la conexión.</p>
      ${e.error ? `<p class="calc-warn">${esc(e.error)}</p>` : ''}
      <form id="nubeForm" class="nube-form">
        <label>Correo<input id="nubeEmail" type="email" autocomplete="username" required></label>
        <label>Contraseña<input id="nubePass" type="password" autocomplete="current-password" required></label>
        <div class="btn-grid"><button type="submit">Iniciar sesión</button><button type="button" id="nubeOlvido" class="ghost">Olvidé mi contraseña</button></div>
        <p class="hint" id="nubeMsg"></p>
      </form>`;
    nubePanel.querySelector('#nubeSync')?.addEventListener('click', () => sincronizar());
    nubePanel.querySelector('#nubeSalir')?.addEventListener('click', async () => { if (await salirNube()) pintarPanelNube(); });
    nubePanel.querySelector('#nubeForm')?.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const msg = nubePanel.querySelector('#nubeMsg');
      msg.textContent = 'Entrando…';
      try { await entrarNube(nubePanel.querySelector('#nubeEmail').value, nubePanel.querySelector('#nubePass').value); msg.textContent = ''; pintarPanelNube(); }
      catch (err) { msg.textContent = err.message; }
    });
    nubePanel.querySelector('#nubeOlvido')?.addEventListener('click', async () => {
      const email = nubePanel.querySelector('#nubeEmail').value; const msg = nubePanel.querySelector('#nubeMsg');
      if (!email) { msg.textContent = 'Escribe tu correo primero.'; return; }
      try { await recuperarNube(email); msg.textContent = 'Te enviamos un correo para cambiar la contraseña.'; } catch (err) { msg.textContent = err.message; }
    });
  }
  nubeBtn.onclick = () => { nubePanel.hidden = !nubePanel.hidden; if (!nubePanel.hidden) pintarPanelNube(); };
  el.querySelector('#pSel').onchange = (e) => { const id = e.target.value; const pp = db.proyectos.find((x) => x.id === id); abrirCurva(id || null, pp?.curvas.at(-1)?.id); re(); };
  el.querySelector('#cSel')?.addEventListener('change', (e) => { abrirCurva(p.id, e.target.value || null); re(); });
  el.querySelector('#pNuevo').onclick = () => { refrescar();
    const nombre = prompt('Nombre del proyecto (planta, cliente o línea):', `Levantamiento ${new Date().toLocaleDateString('es-MX')}`); if (!nombre) return;
    const np = { id: nuevoId(), nombre, creado: new Date().toISOString(), curvas: [] };
    db.proyectos.push(np); db.activo = { p: np.id, c: null }; escribirProyectos(db); re();
  };
  el.querySelector('#cNueva').onclick = () => {
    const k = (proyectoActivo(db)?.curvas.length || 0) + 1;
    const nombre = prompt('Nombre de la curva (ej. Línea 3 · salida llenadora):', `Curva ${k}`); if (!nombre) return;
    nuevaCurva(nombre); re();
  };
  el.querySelector('#pExport')?.addEventListener('click', () => { guardarCurvaActiva(); exportarProyecto(proyectoActivo(db)); });
  el.querySelector('#pImport').onchange = async (e) => {
    refrescar();
    const f = e.target.files[0]; if (!f) return;
    try { const k = await importarProyecto(f, db); escribirProyectos(db); api.copiar && null; alert(`Importado: ${k} proyecto(s).`); re(); } catch (err) { alert(err.message || 'No se pudo leer el archivo.'); }
  };
  el.querySelector('#pRenombrar')?.addEventListener('click', () => { refrescar(); const n = prompt('Nuevo nombre del proyecto:', p.nombre); if (n) { p.nombre = n; escribirProyectos(db); re(); } });
  el.querySelector('#cDuplicar')?.addEventListener('click', () => {
    guardarCurvaActiva(); refrescar();
    const copia = { ...JSON.parse(JSON.stringify(c)), id: nuevoId(), nombre: c.nombre + ' (copia)' };
    delete copia._h; delete copia._dirty;
    copia.m.etiqueta = copia.nombre; p.curvas.push(copia); escribirProyectos(db); abrirCurva(p.id, copia.id); re();
  });
  el.querySelector('#cBorrar')?.addEventListener('click', () => { refrescar();
    if (!confirm(`¿Borrar la curva "${c.nombre}"? No se puede deshacer.`)) return;
    p.curvas = p.curvas.filter((x) => x.id !== c.id); db.activo = { p: p.id, c: null }; st.m = nuevoM(); escribirProyectos(db); guardarSt(); re();
  });
  el.querySelector('#pBorrar')?.addEventListener('click', () => { refrescar();
    if (!confirm(`¿Borrar el proyecto "${p.nombre}" con sus ${p.curvas.length} curva(s)? No se puede deshacer. Si quieres conservarlo, expórtalo antes.`)) return;
    db.proyectos = db.proyectos.filter((x) => x.id !== p.id); db.activo = null; escribirProyectos(db); re();
  });
  el.querySelector('#pResumen')?.addEventListener('click', () => { refrescar();
    const caja = el.querySelector('#pResumenCaja');
    if (caja.innerHTML) { caja.innerHTML = ''; return; }
    guardarCurvaActiva();
    caja.innerHTML = `<table class="calc-tabla proy-res"><tr class="cab"><td>Curva</td><td>Posible curva</td><td>Coincidencia</td><td>Medidas</td><td>Fecha</td></tr>
      ${p.curvas.map((x) => `<tr data-c="${x.id}" class="${c && x.id === c.id ? 'on' : ''}"><td><b>${esc(x.nombre)}</b>${x.m?.notas ? `<small>${esc(x.m.notas)}</small>` : ''}</td>
        <td>${x.resultado ? `${esc(x.resultado.marca)} <b>${esc(x.resultado.ver)}</b> · ${x.resultado.n} pista(s) · R ${x.resultado.R} · W ${x.resultado.W}${x.resultado.ang ? ` · ${x.resultado.ang}°` : ''}${x.resultado.empates > 1 ? ` <small>(+${x.resultado.empates - 1} iguales)</small>` : ''}` : '–'}</td>
        <td>${x.resultado ? x.resultado.pct + ' %' : '–'}</td><td>${(x.m?.meds || []).filter(llena).length + ['W', 'P', 'margen', 'L', 'H'].filter((k) => num(x.m?.[k]) !== null).length}</td>
        <td>${new Date(x.fecha).toLocaleDateString('es-MX')}</td></tr>`).join('') || '<tr><td colspan="5" class="hint">Sin curvas todavía.</td></tr>'}</table>
      <p class="hint">Haz clic en una curva para abrirla.</p>`;
    caja.querySelectorAll('tr[data-c]').forEach((tr) => tr.onclick = () => { abrirCurva(p.id, tr.dataset.c); re(); });
  });
}

// ---------- Modo: medí una curva → ¿cuál es? ----------
const filaMed = (med) => {
  const T = TIPOS[med.t];
  return `<div class="med" data-med="${med.id}">
    <div class="med-head"><b>${T.nombre}</b><button class="ghost med-x" data-quitar="${med.id}" title="Quitar esta medición">✕</button></div>
    <div class="calc-campos">${T.campos.map(([k, etq, ayuda]) => inp(`med:${med.id}:${k}`, etq, med[k], ayuda)).join('')}</div>
    <p class="hint med-calc" data-calc="${med.id}"></p>
  </div>`;
};

function modoMedidas(el, api) {
  const m = st.m;
  const noSe = ['', 'No sé'];
  const todos = api.marcas.flatMap((x) => x.ITEMS);
  const placas = [...new Set(todos.map((i) => i.placa))];
  const materiales = [...new Set(todos.filter((i) => i.kind === 'mf').flatMap((i) => [...i.materiales]))];
  const nMarcas = api.marcas.length;
  const u = st.unidad;
  el.innerHTML = `
    <div class="calc-grid">
      <div class="calc-form">
        <div class="calc-top">
          <label class="etq">Nombre de la curva<input data-k="etiqueta" value="${esc(m.etiqueta)}" placeholder="Ej. Línea 3 · curva salida llenadora" /></label>
          <div class="unidades" role="group" aria-label="Unidades">
            <button data-u="mm" class="${u === 'mm' ? 'on' : ''}">mm</button><button data-u="in" class="${u === 'in' ? 'on' : ''}">pulg</button>
          </div>
        </div>
        ${nMarcas > 1 ? `<div class="alcance" role="group" aria-label="Dónde buscar">Buscar en:
          <button data-alc="todas" class="${st.alcance !== 'marca' ? 'on' : ''}">Todas las marcas (${api.marcas.map((x) => x.marca).join(', ')})</button>
          <button data-alc="marca" class="${st.alcance === 'marca' ? 'on' : ''}">Solo ${esc(api.M.marca)}</button></div>` : ''}
        <p class="hint">Captura solo lo que alcances a medir; puedes mezclar radios, cuerdas, arcos y tangentes. Abajo, en <b>Para confirmar en campo</b>, te digo qué medir después y cuánto debería dar.${u === 'in' ? ' Capturas en <b>pulgadas</b>.' : ''}</p>

        <h3>Mediciones de la curva</h3>
        <div id="medsLista">${m.meds.map(filaMed).join('') || '<p class="hint">Agrega la primera: lo que puedas medir según los barandales y el acceso.</p>'}</div>
        <div class="med-add">
          <select id="medNueva"><option value="">+ Agregar medición…</option>${Object.entries(TIPOS).map(([t, T]) => `<option value="${t}">${T.nombre}</option>`).join('')}</select>
        </div>
        <div class="calc-campos">
          ${sel('ang', 'Ángulo de la curva', [['', 'No sé: estimarlo con las medidas'], ...ANGULOS.map((a) => [a, `${a}°`])], m.ang, 'Si lo ves claro, fíjalo; si no, cada curva usa el ángulo que mejor encaja')}
        </div>
        <p class="hint" id="rCalc"></p>

        <h3>Perfil y cadena</h3>
        <div class="calc-campos">
          ${sel('n', 'Número de pistas', [noSe, ...[1, 2, 3, 4, 5, 6, 7, 8].map((x) => [x, x])], m.n)}
          ${inp('W', 'Ancho total del perfil W', m.W, 'De borde a borde, en la parte recta')}
          ${inp('P', 'Paso entre pistas P', m.P, 'De centro de cadena a centro de cadena')}
          ${inp('margen', 'Borde interior → centro de 1ª cadena', m.margen, 'Es B/2 en el catálogo')}
          ${inp('L', 'Tramo recto de entrada L', m.L, 'Parte recta antes de que empiece el arco (0 si no hay)')}
          ${inp('H', 'Altura total H', m.H, 'Superior + retorno')}
        </div>
        <details class="como"><summary>Lo que se ve (sistema, placa, cadena…)</summary>
        <div class="calc-campos">
          ${sel('sistema', 'Sistema de guía', [noSe, ['Magnetflex', 'Magnética'], ['Tab', 'Tab (pestaña en T)'], ['Bevel', 'Bevel (cola de milano)']], m.sistema)}
          ${sel('placa', 'Ancho de placa de la cadena', [noSe, ...placas.map((p) => [p, p])], m.placa, '3.25" ≈ 83 mm · 4.50" ≈ 114 mm · 7.50" ≈ 190 mm')}
          ${sel('tipo', 'Cadena', [noSe, ['Acero', 'Acero / inox'], ['Plástico', 'Plástica']], m.tipo)}
          ${sel('material', 'Material del perfil', [noSe, ...materiales.map((x) => [x, x])], m.material, 'Solo curvas magnéticas')}
          ${sel('guia', 'Zapata guía en el retorno', [noSe, ['Sí', 'Sí'], ['No', 'No']], m.guia)}
        </div></details>
        <label class="notas-campo">Notas de campo<textarea data-k="notas" rows="2" placeholder="Barandal por fuera, no se alcanza el centro…">${esc(m.notas || '')}</textarea></label>
        <div class="btn-grid"><button id="calcLimpiar" class="ghost">Limpiar medidas</button><button id="calcEjemplo" class="ghost">Cargar ejemplo</button></div>
        <details class="como"><summary>¿Cómo medir en campo?</summary>
          <ul class="notas">
            <li><b>Cuerda y flecha:</b> tiende una regla o hilo entre dos puntos del arco (cuerda c) y mide, a la mitad, la distancia hasta el arco (flecha f). R = c²/(8f) + f/2. Una cuerda más larga da un radio más exacto. Sirve en cualquier borde.</li>
            <li><b>Cuerda de extremo a extremo:</b> entre los puntos donde empieza y termina el arco. Junto con el radio da el ángulo.</li>
            <li><b>Con cinta:</b> cinta flexible por el borde interior y por el exterior, solo en el tramo curvo. La diferencia es W × ángulo.</li>
            <li><b>Tangentes:</b> cuando no llegas al centro ni al arco interior. Prolonga con hilo los dos bordes rectos exteriores hasta que se crucen en V. T = de V al inicio del arco; E = de V al borde a la mitad del arco.</li>
            <li><b>Huella:</b> largo y ancho del rectángulo que ocupa la curva en el piso, incluyendo los tramos rectos.</li>
            <li><b>Paso P</b> de centro a centro de cadenas vecinas; <b>W</b> ancho total del perfil; <b>L</b> suele ser 0, 100 o 125 mm; <b>H</b> típicas 82, 87, 90 o 95 mm.</li>
          </ul>
        </details>
      </div>
      <div class="calc-res"><div id="calcRes"></div><div id="calcBandas"></div><div id="calcConf"></div></div>
    </div>`;

  let tGuardar = null;
  const pintar = () => {
    guardarSt();
    const res = pintarResultados(el.querySelector('#calcRes'), api);
    pintarConfirmar(el.querySelector('#calcConf'), res, el, api);
    pintarBandas(el.querySelector('#calcBandas'));
    clearTimeout(tGuardar); tGuardar = setTimeout(() => guardarCurvaActiva(res), 400);
  };
  const conectar = (x) => {
    const ev = x.tagName === 'SELECT' ? 'change' : 'input';
    x.addEventListener(ev, () => {
      const k = x.dataset.k;
      if (k.startsWith('med:')) { const [, id, campo] = k.split(':'); const med = m.meds.find((q) => q.id === id); if (med) med[campo] = x.value; }
      else m[k] = x.value;
      pintar();
    });
    x.addEventListener('focus', () => {
      const k = x.dataset.k;
      foco = k.startsWith('med:') ? TIPOS[m.meds.find((q) => q.id === k.split(':')[1])?.t]?.capa || '' : { W: 'W', P: 'P', margen: 'B', L: 'L', H: 'H', ang: 'a', n: 'n' }[k] || '';
      resaltar(document.getElementById('calcDiag'), foco);
    });
    x.addEventListener('blur', () => { foco = ''; resaltar(document.getElementById('calcDiag'), ''); });
  };
  el.querySelectorAll('[data-k]').forEach(conectar);
  const agregarMed = (t, valores = {}) => {
    const med = { id: nuevoId(), t, ...valores };
    m.meds.push(med); guardarSt(); modoMedidas(el, api);
    const campo = TIPOS[t].campos.find(([k]) => !valores[k])?.[0] || TIPOS[t].campos[0][0];
    const x = el.querySelector(`[data-k="med:${med.id}:${campo}"]`);
    if (x) { x.scrollIntoView({ block: 'center', behavior: 'smooth' }); x.focus({ preventScroll: true }); }
  };
  agregarMedExt = agregarMed;
  el.querySelector('#medNueva').onchange = (e) => { if (e.target.value) agregarMed(e.target.value); };
  el.querySelectorAll('[data-quitar]').forEach((b) => b.onclick = () => { m.meds = m.meds.filter((q) => q.id !== b.dataset.quitar); guardarSt(); modoMedidas(el, api); });
  // Tocar una cota del diagrama lleva al campo donde se captura (o agrega esa medición)
  document.getElementById('calcDiag').onclick = (e) => {
    const g = e.target.closest('[data-dim]'); if (!g) return;
    const dim = g.dataset.dim;
    const k = { W: 'W', P: 'P', B: 'margen', L: 'L', H: 'H', n: 'n', a: 'ang' }[dim];
    if (k) { const x = el.querySelector(`[data-k="${k}"]`); if (x) { x.scrollIntoView({ block: 'center', behavior: 'smooth' }); x.focus({ preventScroll: true }); } return; }
    const capa = dim === 'R' ? 'radios' : dim === 'c' || dim === 'f' ? 'cuerdas' : dim === 'arcos' ? 'lados' : dim;
    const med = m.meds.find((q) => TIPOS[q.t]?.capa === capa);
    if (med) { const x = el.querySelector(`[data-k="med:${med.id}:${TIPOS[med.t].campos[0][0]}"]`); if (x) { x.scrollIntoView({ block: 'center', behavior: 'smooth' }); x.focus({ preventScroll: true }); } }
    else if (TIPO_POR_CAPA[capa]) agregarMed(TIPO_POR_CAPA[capa]);
  };
  el.querySelector('.alcance')?.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-alc]'); if (!b) return;
    st.alcance = b.dataset.alc; guardarSt(); modoMedidas(el, api);
  });
  el.querySelector('.unidades').onclick = (e) => {
    const b = e.target.closest('button'); if (!b || b.dataset.u === st.unidad) return;
    // Convierte lo ya capturado para no perderlo
    const f = b.dataset.u === 'in' ? 1 / IN : IN;
    const conv = (v) => { const x = num(v); return x === null ? v : String(Math.round(x * f * (b.dataset.u === 'in' ? 100 : 1)) / (b.dataset.u === 'in' ? 100 : 1)); };
    for (const k of ['W', 'P', 'margen', 'L', 'H']) m[k] = conv(m[k]);
    for (const med of m.meds) for (const [k] of TIPOS[med.t].campos) med[k] = conv(med[k]);
    st.unidad = b.dataset.u; guardarSt(); modoMedidas(el, api);
  };
  el.querySelector('#calcLimpiar').onclick = () => { st.m = { ...nuevoM(), etiqueta: m.etiqueta }; guardarSt(); vistaCalc(el.parentElement, api); };
  el.querySelector('#calcEjemplo').onclick = () => {
    // C1, 3 pistas, medido "a mano" con pequeños errores
    st.unidad = 'mm';
    st.m = { ...nuevoM(), etiqueta: m.etiqueta || 'Ejemplo · línea 2', sistema: 'Magnetflex', n: '3', W: '280', P: '88', L: '120', H: '83',
      meds: [{ id: nuevoId(), t: 'cfIn', c: '640', f: '132' }, { id: nuevoId(), t: 'arcos', aIn: '712', aOut: '1150' }] };
    guardarSt(); vistaCalc(el.parentElement, api);
  };
  pintar();
}
let agregarMedExt = null;

function pintarResultados(el, api) {
  const m = st.m;
  const res = identificar(api);
  const mejor = res[0];
  pintarDiagMedido(mejor);

  // Lo que se calcula directo de cada medición, sin depender del catálogo
  const rEl = document.getElementById('rCalc');
  const calc = [];
  for (const med of m.meds) {
    const out = document.querySelector(`[data-calc="${med.id}"]`);
    let t = '';
    if (med.t.startsWith('cf')) { const r = radioCuerdaFlecha(mmMed(med, 'c'), mmMed(med, 'f')); if (r) t = `Radio calculado: <b>${enU(r)}</b>`; else if (mmMed(med, 'c') && mejor) { const e = esperado(med.t, geoDe(mejor.c, mejor.ang), med); if (e.f) t = `Con esa cuerda, la flecha debería dar <b>${enU(e.f)}</b> si es ${esc(mejor.c.marca)} ${esc(nomVer(mejor.c))}.`; } }
    if (med.t === 'arcos') { const k = porCinta(mmMed(med, 'aIn'), mmMed(med, 'aOut'), mm('W') || mejor?.c.W); if (k) t = `Ángulo por cinta: <b>${r1(k.ang)}°</b> · radio borde int. <b>${enU(k.rIn)}</b>${mm('W') ? '' : ' (con el W de la mejor coincidencia)'}`; }
    if (med.t.startsWith('ce') && mejor?.ang) { const c = mmMed(med, 'c'); const g = geoDe(mejor.c, mejor.ang); const r = med.t === 'ceIn' ? g.rIn : g.rOut; if (c) t = `Con ${esc(nomVer(mejor.c))} (${mejor.ang}°) debería medir <b>${enU(2 * r * Math.sin(g.a / 2))}</b>`; }
    if (out) out.innerHTML = t;
  }
  if (mejor?.angAuto) calc.push(`Ángulo estimado con tus medidas: <b>${mejor.ang}°</b> (fíjalo arriba si lo sabes)`);
  if (rEl) rEl.innerHTML = calc.join('<br>');

  if (!res.length) { el.innerHTML = '<div class="vacio"><h2>Escribe tus medidas</h2><p class="hint">Los resultados aparecen aquí mientras escribes. Con un par de medidas ya te digo qué curvas son posibles.</p></div>'; return res; }
  // Todas las empatadas con la mejor (pueden ser de varias marcas) y luego hasta completar 8
  const nEmp = res.filter((r) => Math.abs(r.score - mejor.score) < 0.01).length;
  const top = res.slice(0, Math.max(8, Math.min(nEmp + 2, 24)));
  const empatados = top.filter((r) => Math.abs(r.score - mejor.score) < 0.01);
  const aviso = empatados.length > 1
    ? `<p class="calc-aviso">${empatados.length} curvas tienen las mismas medidas (${[...new Set(empatados.map((r) => nomVer(r.c)))].join(', ')}). Se distinguen por ${difs(empatados)}.</p>` : '';
  el.innerHTML = `<div class="calc-res-head"><h3>Posibles curvas</h3><button id="calcReporte" class="ghost">📋 Copiar reporte</button></div>${aviso}${top.map((r, i) => tarjeta(r, i, api)).join('')}
    <p class="hint">Puntaje: qué tan cerca está cada medida de lo que dice el catálogo. ✓ dentro de tolerancia · ≈ cerca · ✗ no coincide.</p>`;
  el.querySelectorAll('[data-ver-i]').forEach((b) => b.onclick = () => {
    const r = top[+b.dataset.verI];
    api.seleccionar(r.c.it, r.c.ver, r.ang || api.sel?.ang || 90, r.c.n);
  });
  el.querySelectorAll('[data-inv-i]').forEach((b) => b.onclick = () => {
    const r = top[+b.dataset.invI];
    st.curva = { marca: r.c.it.M?.id, key: r.c.it.key, ver: r.c.ver, ang: r.ang || 90, n: r.c.n }; st.modo = 'curva'; guardarSt();
    if (r.c.it.M && r.c.it.M !== api.M) { irAMarca = r.c.it.M.id; return api.usarMarca(irAMarca); }
    api.redibujar();
  });
  el.querySelectorAll('[data-add-i]').forEach((b) => b.onclick = () => {
    const r = top[+b.dataset.addI];
    api.agregar(api.codigoDe(r.c.it, r.c.ver, r.ang, r.c.n), descDe(r.c, r.ang) + (m.etiqueta ? ` · ${m.etiqueta}` : ''), r.c.marca);
  });
  el.querySelector('#calcReporte').onclick = () => api.copiar(reporte(top, api));
  return res;
}

// ---------- Bandas radiales Intralox que pueden correr la curva medida ----------
// Con el ancho de banda (W) y el radio interior medido se compara contra el factor de giro de cada estilo.
function radioInteriorMedido() {
  const W = mm('W'), B2 = mm('margen');
  const med = (t) => m().meds.find((q) => q.t === t && llena(q));
  const m = () => st.m;
  const cf = (t) => { const q = med(t); return q ? radioCuerdaFlecha(mmMed(q, 'c'), mmMed(q, 'f')) : null; };
  const op = [
    () => mmMed(med('rBorde') || {}, 'R'),
    () => cf('cfIn'),
    () => { const q = med('arcos'); const k = q && W ? porCinta(mmMed(q, 'aIn'), mmMed(q, 'aOut'), W) : null; return k?.rIn ?? null; },
    () => { const v = mmMed(med('rExt') || {}, 'R'); return v !== null && W ? v - W : null; },
    () => { const r = cf('cfExt'); return r && W ? r - W : null; },
    () => { const v = mmMed(med('rEje') || {}, 'R'); return v !== null && B2 !== null ? v - B2 : null; },
  ];
  for (const f of op) { const v = f(); if (v && v > 0) return v; }
  return null;
}
function pintarBandas(el) {
  if (!el) return;
  const W = mm('W'), rIn = radioInteriorMedido();
  if (!W || !rIn) { el.innerHTML = ''; return; }
  const ratio = rIn / W;
  const ok = intralox.bandas.map((b) => ({ b, rMin: anchoValido(b, W) ? radioMinDe(b, W) : null }))
    .filter((x) => x.rMin !== null && x.rMin <= rIn + 0.5)
    .sort((a, b) => (rIn - a.rMin) - (rIn - b.rMin));
  el.innerHTML = `<div class="bandas-calc">
    <h3>Si es banda radial: Intralox</h3>
    <p class="hint">Radio interior ${enU(rIn)} ÷ ancho ${enU(W)} = <b>${ratio.toFixed(2)}</b> veces el ancho. ${ok.length ? `Pueden correrla ${ok.length} estilos (radio mínimo ≤ al medido); arriba, los que quedan más cerca de su límite, que suelen ser los que se diseñaron para esa curva.` : 'Ningún estilo del manual gira tan cerrado con ese ancho.'}</p>
    ${ok.length ? `<table class="calc-tabla"><tr class="cab"><td>Serie · estilo</td><td>Factor</td><td>R mín.</td><td>Margen</td></tr>
      ${ok.slice(0, 6).map((x) => `<tr><td>S${x.b.serie} · ${esc(x.b.estilo)}</td><td>${factorDe(x.b, W) ?? '–'}</td><td><b>${enU(x.rMin)}</b></td><td>${enU(rIn - x.rMin)}</td></tr>`).join('')}</table>` : ''}
  </div>`;
}

// ---------- Para confirmar en campo ----------
// Agrupa las curvas posibles por geometría (las que miden igual no se pueden distinguir midiendo)
// y lista lo que debería medir cada grupo, empezando por lo que más las distingue.
function pintarConfirmar(el, res, form, api) {
  if (!res?.length) { el.innerHTML = ''; return; }
  const mejor = res[0];
  const grupos = [];
  for (const r of res.slice(0, 60)) {
    if (r.score > mejor.score + 12 && grupos.length) break;
    const g = geoDe(r.c, r.ang || 90);
    const k = [g.R, g.B, g.P, g.W, g.L, r.c.n, g.ang].join('|');
    let grp = grupos.find((x) => x.k === k);
    if (!grp) { if (grupos.length >= 3) continue; grp = { k, g, r, n: r.c.n, nombres: [] }; grupos.push(grp); }
    const nom = `${r.c.marca} ${nomVer(r.c)}`; if (!grp.nombres.includes(nom)) grp.nombres.push(nom);
  }
  const m = st.m;
  const medidoDe = (t, k) => { for (const med of m.meds) if (med.t === t) { const v = mmMed(med, k); if (v !== null) return v; } return null; };
  const reglaC = (g) => Math.min(st.regla || 1000, 2 * g.rIn * Math.sin(g.a / 2) * 0.95);
  const filas = [
    { nombre: 'Ancho total W', base: 'W', val: (g) => g.W, tol: TOL.W },
    { nombre: 'Paso P', base: 'P', val: (g, grp) => (grp.n > 1 ? g.P : null), tol: TOL.P },
    { nombre: 'Borde int. → centro 1ª cadena', base: 'margen', val: (g) => g.B / 2, tol: TOL.margen },
    { nombre: 'Tramo recto L', base: 'L', val: (g) => g.L, tol: TOL.L },
    { nombre: 'Radio al borde interior', t: 'rBorde', k: 'R', val: (g) => g.rIn },
    { nombre: 'Radio al centro de la cadena interior', t: 'rEje', k: 'R', val: (g) => g.R },
    { nombre: 'Radio al borde exterior', t: 'rExt', k: 'R', val: (g) => g.rOut },
  ];
  // Cuerdas y flechas: con la cuerda que ya mediste, o con una regla estándar
  for (const [t, donde, rk] of [['cfIn', 'borde interior', 'rIn'], ['cfEje', 'centro cadena', 'R'], ['cfExt', 'borde exterior', 'rOut']]) {
    const cM = medidoDe(t, 'c');
    filas.push({ nombre: cM ? `Flecha con cuerda de ${r0(cM)} · ${donde}` : `Flecha con regla de ${r0(st.regla || 1000)} · ${donde}`, t, k: 'f', pre: cM ? null : { c: String(Math.round(st.unidad === 'in' ? (st.regla || 1000) / IN : st.regla || 1000)) },
      val: (g) => flechaDe(g[rk], cM || Math.min(st.regla || 1000, reglaC(g))) });
  }
  filas.push(
    { nombre: 'Cuerda de extremo a extremo · borde int.', t: 'ceIn', k: 'c', val: (g) => 2 * g.rIn * Math.sin(g.a / 2) },
    { nombre: 'Flecha de esa cuerda · borde int.', t: 'ceIn', k: 'f', val: (g) => g.rIn * (1 - Math.cos(g.a / 2)) },
    { nombre: 'Cuerda de extremo a extremo · borde ext.', t: 'ceExt', k: 'c', val: (g) => 2 * g.rOut * Math.sin(g.a / 2) },
    { nombre: 'Arco borde interior (cinta)', t: 'arcos', k: 'aIn', val: (g) => g.rIn * g.a },
    { nombre: 'Arco borde exterior (cinta)', t: 'arcos', k: 'aOut', val: (g) => g.rOut * g.a },
    { nombre: 'Tangente T (V → inicio del arco)', t: 'tanT', k: 'T', val: (g) => (g.a < 2.2 ? g.rOut * Math.tan(g.a / 2) : null) },
    { nombre: 'Externa E (V → mitad del arco)', t: 'tanE', k: 'E', val: (g) => (g.a < 2.2 ? g.rOut * (1 / Math.cos(g.a / 2) - 1) : null) },
    { nombre: 'Huella largo X', t: 'huella', k: 'X', val: (g) => geometria({ R: g.R, B: g.B, P: g.P, W: g.W, n: 1, ang: g.ang, L: g.L }).huellaX },
    { nombre: 'Huella ancho Y', t: 'huella', k: 'Y', val: (g) => geometria({ R: g.R, B: g.B, P: g.P, W: g.W, n: 1, ang: g.ang, L: g.L }).huellaY },
  );
  for (const f of filas) {
    f.vals = grupos.map((grp) => f.val(grp.g, grp));
    f.medido = f.base ? mm(f.base) : medidoDe(f.t, f.k);
    const tol = f.tol || (f.t?.startsWith('r') ? tolR(f.vals[0] || 500) : tolL(f.vals[0] || 100));
    const v = f.vals.filter((x) => x !== null && x !== undefined);
    f.dif = v.length > 1 ? (Math.max(...v) - Math.min(...v)) / tol : 0;
    f.capa = f.base ? null : TIPOS[f.t].capa;
  }
  const pend = filas.filter((f) => f.medido === null && f.vals.some((x) => x !== null && x !== undefined));
  pend.sort((a, b) => b.dif - a.dif);
  const utiles = grupos.length > 1 ? pend.filter((f) => f.dif >= 1).slice(0, 3) : [];
  const hechas = filas.filter((f) => f.medido !== null);
  const celda = (f, i) => { const v = f.vals[i]; return `<td>${v === null || v === undefined ? '–' : `<b>${enU(v)}</b>`}</td>`; };
  const cab = grupos.map((grp, i) => `<td title="${esc(grp.nombres.join(', '))}">${i === 0 ? '★ ' : ''}${esc(grp.nombres.slice(0, 2).join(' / '))}${grp.nombres.length > 2 ? ` +${grp.nombres.length - 2}` : ''}<small>${grp.n} pista(s) · ${grp.g.ang}° · ${grp.r.pct} %</small></td>`).join('');
  const fila = (f, marca = '') => `<tr data-dim="${f.capa || ''}" class="${marca}"><td>${marca === 'util' ? '⭐ ' : ''}${f.nombre}</td>${f.medido !== null ? `<td class="medido">${enU(f.medido)}</td>` : '<td></td>'}${grupos.map((_, i) => celda(f, i)).join('')}
    <td>${f.medido === null && f.t ? `<button class="ghost" data-cap="${filas.indexOf(f)}" title="Agregar esta medición">+ capturar</button>` : ''}</td></tr>`;
  el.innerHTML = `<div class="confirmar">
    <h3>Para confirmar en campo</h3>
    <p class="hint">${grupos.length > 1
      ? `Hay ${grupos.length} geometrías posibles. ${utiles.length ? 'Las medidas con ⭐ son las que más las distinguen: mídelas primero.' : 'Con lo que falta medir casi no se distinguen; revisa el sistema, la placa o la cadena.'}`
      : `Si es ${esc(grupos[0].nombres.slice(0, 3).join(' / '))}, esto es lo que deberías encontrar.`}</p>
    <div class="conf-scroll"><table class="calc-tabla conf">
      <tr class="cab"><td>Medida</td><td>Medido</td>${cab}<td></td></tr>
      ${utiles.map((f) => fila(f, 'util')).join('')}
      ${pend.filter((f) => !utiles.includes(f)).map((f) => fila(f)).join('')}
      ${hechas.length ? `<tr class="sep"><td colspan="${grupos.length + 3}">Ya medido</td></tr>${hechas.map((f) => fila(f)).join('')}` : ''}
    </table></div>
    <p class="hint">Valores en ${st.unidad === 'in' ? 'pulgadas' : 'mm'}, calculados con la geometría del catálogo y el ángulo de cada grupo. Pasa el cursor por una fila para verla en el dibujo.</p>
  </div>`;
  const dg = document.getElementById('calcDiag');
  el.querySelectorAll('tr[data-dim]').forEach((tr) => {
    if (!tr.dataset.dim) return;
    tr.onmouseenter = () => resaltar(dg, tr.dataset.dim);
    tr.onmouseleave = () => resaltar(dg, foco);
  });
  el.querySelectorAll('[data-cap]').forEach((b) => b.onclick = () => {
    const f = filas[+b.dataset.cap];
    const existente = m.meds.find((q) => q.t === f.t);
    if (existente) { const x = form.querySelector(`[data-k="med:${existente.id}:${f.k}"]`); if (x) { x.scrollIntoView({ block: 'center', behavior: 'smooth' }); x.focus({ preventScroll: true }); } return; }
    agregarMedExt?.(f.t, f.pre || {});
  });
}

// Diagrama de lo medido: lo que falta se toma de la mejor coincidencia (gris, cursiva) y su contorno va punteado
function pintarDiagMedido(mejor) {
  const cont = document.getElementById('calcDiag'); if (!cont) return;
  const m = st.m, c = mejor?.c, s = c?.s;
  const angU = mejor?.ang || num(m.ang) || 90;
  const est = {}, cat = {};
  const estDe = (medido, catalogo, tol) => (catalogo === null || catalogo === undefined ? '' : (() => { const z = Math.abs(medido - catalogo) / tol; return z <= 1 ? 'si' : z <= 2.5 ? 'casi' : 'no'; })());
  const dim = (k, medido, catalogo, tol, def) => {
    cat[k] = catalogo;
    if (medido !== null && medido !== undefined) { est[k] = estDe(medido, catalogo, tol); return medido; }
    est[k] = 'cat';
    return catalogo ?? def;
  };
  const B = dim('B', mm('margen') !== null ? mm('margen') * 2 : null, s?.B, TOL.margen * 2, 100);
  const n = num(m.n) || c?.n || 1; est.n = num(m.n) ? '' : 'cat';
  const P = dim('P', mm('P'), s?.P, TOL.P, B);
  const W = dim('W', mm('W'), c?.W, TOL.W, B + (n - 1) * P);
  // Radio dibujado: el primero que se pueda deducir de lo medido
  const a = (angU * Math.PI) / 180;
  const medDe = (t) => m.meds.find((q) => q.t === t && llena(q));
  let Rmed = null;
  const cand = [
    () => mmMed(medDe('rEje') || {}, 'R'),
    () => { const v = mmMed(medDe('rBorde') || {}, 'R'); return v !== null ? v + B / 2 : null; },
    () => { const q = medDe('cfEje'); return q ? radioCuerdaFlecha(mmMed(q, 'c'), mmMed(q, 'f')) : null; },
    () => { const q = medDe('cfIn'); const r = q ? radioCuerdaFlecha(mmMed(q, 'c'), mmMed(q, 'f')) : null; return r ? r + B / 2 : null; },
    () => { const v = mmMed(medDe('rExt') || {}, 'R'); return v !== null ? v - W + B / 2 : null; },
    () => { const q = medDe('cfExt'); const r = q ? radioCuerdaFlecha(mmMed(q, 'c'), mmMed(q, 'f')) : null; return r ? r - W + B / 2 : null; },
    () => { const q = medDe('arcos'); const k = q ? porCinta(mmMed(q, 'aIn'), mmMed(q, 'aOut'), W) : null; if (k) return k.rIn + B / 2; const v = q ? mmMed(q, 'aIn') : null; return v ? v / a + B / 2 : null; },
    () => { const v = mmMed(medDe('ceIn') || {}, 'c'); return v ? v / (2 * Math.sin(a / 2)) + B / 2 : null; },
    () => { const v = mmMed(medDe('tanT') || {}, 'T'); return v && a < 2.2 ? v / Math.tan(a / 2) - W + B / 2 : null; },
    () => { const v = mmMed(medDe('tanE') || {}, 'E'); return v && a < 2.2 ? v / (1 / Math.cos(a / 2) - 1) - W + B / 2 : null; },
  ];
  for (const f of cand) { const v = f(); if (v && v > B / 2) { Rmed = v; break; } }
  const R = dim('R', Rmed, s?.R, s ? tolR(s.R) * 1.5 : 10, 500);
  const L = dim('L', mm('L'), s ? s.L ?? 0 : null, TOL.L, 0);
  const Hm = mm('H');
  const Hc = c?.Hs?.length ? c.Hs.reduce((b, h) => (Hm !== null && Math.abs(h - Hm) < Math.abs(b - Hm) ? h : b)) : null;
  const H = dim('H', Hm, Hc, TOL.H, null);
  est.a = num(m.ang) ? '' : mejor?.angAuto ? 'casi' : 'cat';

  // Mediciones para dibujar con su valor y su estado frente a la mejor coincidencia
  const g = c ? geoDe(c, angU) : null;
  const med = {};
  const marca = (clave, valor, esperadoV, tol) => { med[clave] = { v: valor, e: esperadoV, est: esperadoV === null || esperadoV === undefined ? '' : estDe(valor, esperadoV, tol) }; };
  for (const q of m.meds.filter(llena)) {
    const e = g ? esperado(q.t, g, q) : {};
    const v = (k) => mmMed(q, k);
    if (q.t === 'rEje' && v('R') !== null) marca('rEje', v('R'), e.R, tolR(v('R')));
    if (q.t === 'rBorde' && v('R') !== null) marca('rIn', v('R'), e.R, tolR(v('R')));
    if (q.t === 'rExt' && v('R') !== null) marca('rOut', v('R'), e.R, tolR(v('R')));
    if (q.t === 'ceIn' && v('c')) { marca('ceIn', v('c'), e.c, tolL(v('c'))); if (v('f')) marca('ceInF', v('f'), e.f, tolL(v('f'))); }
    if (q.t === 'ceExt' && v('c')) { marca('ceExt', v('c'), e.c, tolL(v('c'))); if (v('f')) marca('ceExtF', v('f'), e.f, tolL(v('f'))); }
    if (q.t === 'arcos') { if (v('aIn')) marca('aIn', v('aIn'), e.aIn, tolL(v('aIn'))); if (v('aOut')) marca('aOut', v('aOut'), e.aOut, tolL(v('aOut'))); }
    if (q.t === 'tanT' && v('T')) marca('T', v('T'), e.T, tolL(v('T')));
    if (q.t === 'tanE' && v('E')) marca('E', v('E'), e.E, tolL(v('E')));
    if (q.t === 'huella') { if (v('X')) marca('X', v('X'), e.X, tolL(v('X'))); if (v('Y')) marca('Y', v('Y'), e.Y, tolL(v('Y'))); }
  }
  // Cuerdas con flecha medidas en cualquier punto del arco
  const cuerdas = m.meds.filter((q) => q.t.startsWith('cf') && mmMed(q, 'c')).map((q) => {
    const cM = mmMed(q, 'c'), fM = mmMed(q, 'f');
    const rDib = { cfIn: R - B / 2, cfEje: R, cfExt: R - B / 2 + W }[q.t];
    const e = g ? esperado(q.t, g, q) : {};
    return { r: rDib, c: cM, f: fM, fEsp: e.f ?? null, est: fM && e.f ? estDe(fM, e.f, Math.max(3, e.f * 0.05)) : '' };
  });
  const d = {
    R, B, P, W, n, L, H, ang: angU, est, cat,
    fantasma: c ? { R: s.R, B: s.B, W: c.W, ang: angU, L: s.L || 0 } : null,
    cuerdas, med,
    // Lo que debería medir cada lado: el de la mejor coincidencia del catálogo
    ref: c ? { R: s.R, B: s.B, P: s.P || s.B, W: c.W, ang: angU, L: s.L || 0 } : null,
    capas: st.capas, regla: st.regla || 1000,
  };
  cont.innerHTML = diagrama(d);
  resaltar(cont, foco);
  const ley = document.getElementById('dgLeyenda');
  if (ley) ley.innerHTML = `<span class="lg-med">━ lo que mediste</span>${c ? `<span class="lg-cat">┅ ${c.marca} ${nomVer(c)} (${mejor.pct} %)</span><span class="lg-ref">azul = lo que debería medir</span>` : ''}<span class="lg-ok">✓ coincide</span><span class="lg-casi">≈ cerca</span><span class="lg-no">✗ no coincide</span><span>toca una cota para capturarla</span>`;
}

function reporte(top, api) {
  const m = st.m;
  const L = [];
  const p = proyectoActivo(db);
  L.push(`Levantamiento de curva${m.etiqueta ? ` — ${m.etiqueta}` : ''}${p ? ` · proyecto ${p.nombre}` : ''} (${new Date().toLocaleDateString('es-MX')})`);
  const med = [];
  const v = (k, nombre) => { const x = mm(k); if (x !== null) med.push(`${nombre} ${r1(x)} mm`); };
  if (m.sistema) med.push(m.sistema);
  if (m.placa) med.push(`placa ${m.placa}`);
  if (m.n) med.push(`${m.n} pista(s)`);
  v('W', 'W'); v('P', 'P'); v('margen', 'borde→eje'); v('L', 'L'); v('H', 'H');
  for (const q of m.meds.filter(llena)) med.push(`${TIPOS[q.t].corto}: ${TIPOS[q.t].campos.filter(([k]) => num(q[k]) !== null).map(([k, etq]) => `${etq.replace(' (opcional)', '')} ${r1(mmMed(q, k))}`).join(', ')}`);
  if (m.ang) med.push(`ángulo ${m.ang}°`);
  L.push(`Medidas: ${med.join(' · ')}`);
  if (m.notas) L.push(`Notas: ${m.notas}`);
  const lin = (r) => {
    const c = r.c; const cod = r.ang ? api.codigoDe(c.it, c.ver, r.ang, c.n) : null;
    return `${c.marca} ${nomVer(c)} · ${nomSis(c)}${c.sistema === 'Magnetflex' ? ' ' + c.material : ''} · ${c.n} pista(s) · W ${c.W} · R ${c.s.R}${r.ang ? ` · ${r.ang}°${r.angAuto ? ' (estimado)' : ''}` : ''}${cod ? ` → ${cod}` : ''} (${r.pct} %)`;
  };
  L.push(`Mejor coincidencia: ${lin(top[0])}`);
  if (top.length > 1) L.push(`Otras: ${top.slice(1, 4).map(lin).join(' | ')}`);
  return L.join('\n');
}

function difs(rs) {
  const d = [];
  const v = (f) => new Set(rs.map(f)).size > 1;
  if (v((r) => r.c.marca)) d.push('la marca');
  if (v((r) => r.c.material)) d.push('el material del perfil');
  if (v((r) => r.c.s.guia)) d.push('si tiene zapata guía');
  if (v((r) => [...r.c.s.acero, ...r.c.s.plastico].join())) d.push('la cadena que llevan');
  if (v((r) => r.c.s.notas.join())) d.push('detalles de las notas (insertos, CIP, etc.)');
  return d.length ? d.join(', ') : 'detalles que no están en el catálogo';
}

function tarjeta(r, i, api) {
  const c = r.c;
  const cod = r.ang ? api.codigoDe(c.it, c.ver, r.ang, c.n) : null;
  const icon = { si: '✓', casi: '≈', no: '✗', na: '?' };
  const val = (x) => (typeof x === 'number' ? enU(x) : esc(x));
  return `<div class="calc-card ${i === 0 ? 'mejor' : ''}">
    <div class="calc-card-head">
      <div><span class="calc-marca">${esc(c.marca)}</span> <b class="calc-ver">${esc(nomVer(c))}</b> · ${c.n} pista${c.n > 1 ? 's' : ''} · W ${c.W} · R ${c.s.R}${r.ang ? ` · ${r.ang}°${r.angAuto ? '<small class="estim"> estimado</small>' : ''}` : ''}
        <small>${esc(nomSis(c))}${c.sistema === 'Magnetflex' ? ' · ' + esc(c.material) : ''} · placa ${esc(c.placa)}${c.s.bajoPedido ? ' · bajo pedido' : ''}</small></div>
      <div class="calc-pct" style="--p:${r.pct}">${r.pct}%</div>
    </div>
    <table class="calc-det">${r.det.map((d) => `<tr class="${d.ok}"><td>${icon[d.ok]}</td><td>${d.nombre}${d.extra ? `<small>${esc(d.extra)}</small>` : ''}</td><td>${val(d.medido)} ${d.unidad && st.unidad === 'mm' ? d.unidad : ''}</td><td>catálogo ${val(d.catalogo)}</td></tr>`).join('')}</table>
    <div class="calc-card-foot">
      <span class="calc-cod">${cod ? esc(cod) : r.ang ? 'Bajo pedido' : 'Falta el ángulo para el código'}</span>
      ${cod ? `<button data-add-i="${i}" class="ghost" title="Agregar a la lista para cotizar">+ Lista</button>` : ''}
      <button data-inv-i="${i}" class="ghost">Medidas de esta curva</button>
      <button data-ver-i="${i}">Ver detalle</button>
    </div>
  </div>`;
}

// ---------- Modo inverso: curva → medidas ----------
function modoCurva(el, api) {
  // Cambia de marca solo cuando se pidió ir a una curva de otra marca; si el usuario cambió de marca, se empieza de nuevo
  if (irAMarca && irAMarca !== api.M.id) { const id = irAMarca; irAMarca = null; return api.usarMarca(id); }
  irAMarca = null;
  if (st.curva?.marca && st.curva.marca !== api.M.id) st.curva = null;
  if (!api.ITEMS.length) {
    el.innerHTML = `<div class="vacio"><h2>${esc(api.M.marca)} no tiene curvas con código</h2><p class="hint">Sus bandas radiales giran sobre la estructura: revisa la pestaña <b>Tabla de selección</b>, donde con el ancho de banda te da el radio mínimo de cada estilo. Para medidas de una curva maquinada, elige otra marca.</p>
      <div class="btn-grid">${api.marcas.filter((x) => x.ITEMS.length).map((x) => `<button data-m="${x.id}" class="ghost">${esc(x.marca)}</button>`).join('')}</div></div>`;
    el.querySelectorAll('[data-m]').forEach((b) => b.onclick = () => { st.curva = null; guardarSt(); api.usarMarca(b.dataset.m); });
    return;
  }
  if (!st.curva && api.sel) st.curva = { key: api.sel.item.key, ver: api.sel.ver, ang: api.sel.ang, n: api.sel.n };
  if (!st.curva) { const it = api.ITEMS[0]; st.curva = { key: it.key, ver: it.versiones[0], ang: 90, n: 1 }; }
  let it = api.ITEMS.find((x) => x.key === st.curva.key);
  if (!it || !it.versiones.includes(st.curva.ver)) { it = it || api.ITEMS[0]; st.curva = { key: it.key, ver: it.versiones[0], ang: 90, n: 1 }; }
  const s = api.specsDe(it, st.curva.ver);
  st.curva.n = Math.min(st.curva.n, s.anchos.length);
  guardarSt();
  const { ang, n } = st.curva;
  const W = s.anchos[n - 1];
  const g = geometria({ R: s.R, B: s.B, P: s.P, W, n, ang, L: s.L || 0 });
  const cod = api.codigoDe(it, st.curva.ver, ang, n);
  const nombre = it.kind === 'tab' ? s.id : st.curva.ver;

  // Selector de curva: todas las versiones agrupadas
  const opts = [];
  const mf = api.ITEMS.filter((x) => x.kind === 'mf');
  opts.push(`<optgroup label="${api.esc(api.nombreMag())}">${mf.flatMap((x) => x.versiones.map((ver) => `<option value="${x.key}|${ver}" ${x === it && ver === st.curva.ver ? 'selected' : ''}>${ver} · R${api.specsDe(x, ver).R} · B${api.specsDe(x, ver).B} · ${api.esc(api.specsDe(x, ver).material)}</option>`)).join('')}</optgroup>`);
  const fams = [...new Set(api.ITEMS.filter((x) => x.kind === 'tab').map((x) => x.t.familia))];
  for (const f of fams) opts.push(`<optgroup label="${api.esc(f)}">${api.ITEMS.filter((x) => x.kind === 'tab' && x.t.familia === f).map((x) => `<option value="${x.key}|${x.versiones[0]}" ${x === it ? 'selected' : ''}>${api.esc(x.t.id)} · R${x.t.R} · placa ${api.esc(x.t.placa)}</option>`).join('')}</optgroup>`);

  // Curvas de la lista para cotizar, decodificadas por su código
  const deLista = api.lista.map((x) => ({ x, hit: api.buscarCodigoTodas(x.codigo) })).filter((y) => y.hit);

  // Plantilla de trazo: regla apoyada en el borde interior
  const regla = Math.min(Math.max(100, st.regla || 1000), g.cuerdaIn);
  const pasos = 5;
  const plantilla = Array.from({ length: pasos + 1 }, (_, k) => {
    const x = (regla / 2) * (k / pasos);
    return { x, d: ordenada(g.rIn, regla, x) };
  });

  const fila = (k, v, nota = '', tol = '', vmm = null, dim = '') => `<tr${dim ? ` data-dim="${dim}"` : ''}><td>${k}</td><td><b>${v}</b>${vmm !== null ? ' ' + pulg(vmm) : ''}</td><td class="tol">${tol}</td><td>${nota}</td></tr>`;
  const Htxt = s.H === undefined || s.H === null ? '–' : `${s.H} mm`;
  const tR = (r) => `± ${r0(tolR(r))}`;
  el.innerHTML = `
    <div class="calc-grid">
      <div class="calc-form">
        <label>Buscar por código o versión<input id="cvBuscar" placeholder="Ej. 704.06.33" autocomplete="off" /><small id="cvBuscarMsg"></small></label>
        ${deLista.length ? `<div class="cfg-lbl">De tu lista para cotizar</div><div class="chips" id="cvLista">${deLista.map((y, i) => `<button data-li="${i}" class="${y.hit.item.key === it.key && y.hit.ver === st.curva.ver && y.hit.ang === ang && y.hit.n === n ? 'on' : ''}">${api.esc(y.x.codigo)}</button>`).join('')}</div>` : ''}
        ${api.marcas.length > 1 ? `<label>Marca<select id="cvMarca">${api.marcas.map((x) => `<option value="${x.id}" ${x.id === api.M.id ? 'selected' : ''}>${api.esc(x.marca)}</option>`).join('')}</select></label>` : ''}
        <label>Curva del catálogo<select id="cvSel">${opts.join('')}</select></label>
        <div class="cfg-lbl">Ángulo</div>
        <div class="chips" id="cvAng">${ANGULOS.map((a) => `<button data-a="${a}" class="${a === ang ? 'on' : ''}">${a}°</button>`).join('')}</div>
        <div class="cfg-lbl">Pistas</div>
        <div class="chips" id="cvN">${s.anchos.map((a, i) => `<button data-n="${i + 1}" class="${i + 1 === n ? 'on' : ''}">${i + 1} · ${a} mm</button>`).join('')}</div>
        <div class="codigo"><div><div class="num">${api.esc(cod || 'Bajo pedido')}</div><div class="sub">${api.esc(nombre)} · ${ang}° · ${n} pista${n > 1 ? 's' : ''}</div></div>
          <div class="acc"><button id="cvProbar" class="ghost" title="Carga estas medidas en el otro modo para comprobar que la identifica">Probar identificación</button></div></div>
      </div>
      <div class="calc-res imprimible">
        <div class="calc-res-head"><h3>Medidas para verificar en campo</h3><button id="cvImprimir" class="ghost">🖨 Imprimir hoja</button></div>
        <p class="solo-print"><b>${api.esc(cod || 'Bajo pedido')}</b> · ${api.esc(nombre)} · ${ang}° · ${n} pista${n > 1 ? 's' : ''} · W ${W} mm · R ${s.R} mm</p>
        <table class="calc-tabla">
          <tr class="cab"><td>Medida</td><td>Debe medir</td><td>Tolerancia</td><td></td></tr>
          ${fila('Ancho total del perfil W', `${W} mm`, n > 1 ? `= ${s.B} + ${n - 1} × ${s.P}` : 'B', `± ${TOL.W}`, W, 'W')}
          ${n > 1 ? fila('Paso entre pistas P', `${s.P} mm`, 'centro a centro de cadena', `± ${TOL.P}`, s.P, 'P') : ''}
          ${fila('Borde interior → centro 1ª cadena', `${r1(g.margen)} mm`, 'B/2', `± ${TOL.margen}`, g.margen, 'B')}
          ${fila('Tramo recto de entrada L', `${s.L ?? 0} mm`, 'en cada extremo', `± ${TOL.L}`, s.L ?? 0, 'L')}
          ${fila('Altura total H', Htxt, it.kind === 'tab' ? 'ver dibujo de la página' : 'superior + retorno', s.H === undefined || s.H === null ? '' : `± ${TOL.H}`,typeof s.H === 'number' ? s.H : null, 'H')}
          <tr class="sep"><td colspan="4">Radios</td></tr>
          ${fila('Radio borde interior', `${r1(g.rIn)} mm`, 'R − B/2', tR(g.rIn), g.rIn, 'radios')}
          ${g.ejes.map((r, i) => fila(`Radio centro cadena ${i + 1}`, `${r1(r)} mm`, i === 0 ? '= R del catálogo' : `R + ${i} × P`, i === 0 ? tR(r) : '', r, i === 0 ? 'R' : 'radios')).join('')}
          ${fila('Radio borde exterior', `${r1(g.rOut)} mm`, 'R − B/2 + W', '', g.rOut, 'radios')}
          <tr class="sep"><td colspan="4">Cuerda y flecha a ${ang}° (de extremo a extremo del arco)</td></tr>
          ${fila('Borde interior', `c ${r1(g.cuerdaIn)} · f ${r1(g.flechaIn)}`, 'mm', '', null, 'cuerdas')}
          ${fila('Centro cadena interior', `c ${r1(g.cuerdaEje)} · f ${r1(g.flechaEje)}`, 'mm', '', null, 'cuerdas')}
          ${fila('Borde exterior', `c ${r1(g.cuerdaOut)} · f ${r1(g.flechaOut)}`, 'mm', '', null, 'cuerdas')}
          <tr class="sep"><td colspan="4">Por tangentes (borde exterior, sin llegar al centro)</td></tr>
          ${ang <= 120 ? fila('Vértice V → inicio del arco T', `${r1(g.tanT)} mm`, 'prolonga los dos bordes rectos hasta que se crucen', '', g.tanT, 'tan')
            + fila('Vértice V → mitad del arco E', `${r1(g.tanE)} mm`, 'externa', '', g.tanE, 'tan') : '<tr><td colspan="4" class="hint">No aplica a más de 120°</td></tr>'}
          <tr class="sep"><td colspan="4">Lados (con cinta flexible)</td></tr>
          ${fila('Arco borde interior', `${r0(g.arcoIn)} mm`, 'solo el tramo curvo', '', g.arcoIn, 'lados')}
          ${fila('Arco borde exterior', `${r0(g.arcoOut)} mm`, `diferencia ${r0(g.arcoOut - g.arcoIn)} = W × ${r1((ang * Math.PI) / 180)} rad`, '', g.arcoOut, 'lados')}
          ${(s.L || 0) > 0 ? fila('Borde interior total', `${r0(g.arcoIn + 2 * s.L)} mm`, 'arco + 2 × L', '', g.arcoIn + 2 * s.L, 'lados') + fila('Borde exterior total', `${r0(g.arcoOut + 2 * s.L)} mm`, 'arco + 2 × L', '', g.arcoOut + 2 * s.L, 'lados') : ''}
          <tr class="sep"><td colspan="4">Largos</td></tr>
          ${g.largoEjes.map((l, i) => fila(`Recorrido cadena ${i + 1}`, `${r0(l)} mm`, `arco ${r0(g.arcosEjes[i])} + 2 × L`, '', l, 'n')).join('')}
          ${fila('Huella en planta', `${r0(g.huellaX)} × ${r0(g.huellaY)} mm`, 'rectángulo que ocupa', '', null, 'huella')}
        </table>

        <h3>Plantilla para comprobar el arco con una regla</h3>
        <p class="hint">Apoya una regla de <label class="inline"><input id="cvRegla" inputmode="decimal" value="${Math.round(regla)}" /> mm</label> con sus dos extremos tocando el <b>borde interior</b>. Desde el centro de la regla, a cada distancia, la separación regla → borde debe ser:</p>
        <table class="calc-tabla plantilla">
          <tr class="cab"><td>Desde el centro de la regla</td><td>Separación</td><td></td><td></td></tr>
          ${plantilla.map((p) => `<tr><td>${r0(p.x)} mm ${p.x ? `(a cada lado)` : '(al centro = flecha)'}</td><td><b>${r1(p.d)} mm</b> ${pulg(p.d)}</td><td></td><td></td></tr>`).join('')}
        </table>
        ${regla < (st.regla || 1000) ? '<p class="hint">La regla se recortó a la cuerda completa del arco.</p>' : ''}
        <p class="hint">Calculado con la geometría del catálogo: R al centro de la cadena interior, B/2 del borde interior a esa cadena y pistas hacia afuera a paso P. Las tolerancias son las que usa la calculadora para identificar, no las de fabricación.</p>
      </div>
    </div>`;

  // Diagrama del catálogo: pasar el cursor por una fila resalta su cota
  const dg = document.getElementById('calcDiag');
  if (dg) {
    dg.innerHTML = diagrama({ R: s.R, B: s.B, P: s.P || s.B, W, n, ang, L: s.L || 0, H: typeof s.H === 'number' ? s.H : null,
      capas: st.capas, regla: st.regla || 1000 });
    el.querySelectorAll('.plantilla tr:not(.cab)').forEach((tr) => (tr.dataset.dim = 'regla'));
    dg.onclick = null;
    const ley = document.getElementById('dgLeyenda');
    if (ley) ley.innerHTML = `<b>${api.esc(cod || 'Bajo pedido')}</b><span>${api.esc(nombre)} · ${ang}° · ${n} pista${n > 1 ? 's' : ''}</span><span>pasa el cursor por una fila de la tabla para ubicar la medida</span>`;
    el.querySelectorAll('tr[data-dim]').forEach((tr) => {
      tr.onmouseenter = () => resaltar(dg, tr.dataset.dim);
      tr.onmouseleave = () => resaltar(dg, '');
    });
  }
  const ir = (c) => { st.curva = { marca: api.M.id, ...c }; if (st.curva.marca !== api.M.id) irAMarca = st.curva.marca; guardarSt(); modoCurva(el, api); };
  el.querySelector('#cvMarca')?.addEventListener('change', (e) => { st.curva = null; guardarSt(); api.usarMarca(e.target.value); });
  el.querySelector('#cvSel').onchange = (e) => { const [key, ver] = e.target.value.split('|'); ir({ ...st.curva, key, ver }); };
  el.querySelector('#cvAng').onclick = (e) => { const b = e.target.closest('button'); if (b) ir({ ...st.curva, ang: +b.dataset.a }); };
  el.querySelector('#cvN').onclick = (e) => { const b = e.target.closest('button'); if (b) ir({ ...st.curva, n: +b.dataset.n }); };
  el.querySelector('#cvLista')?.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const h = deLista[+b.dataset.li].hit; ir({ marca: h.item.M?.id, key: h.item.key, ver: h.ver, ang: h.ang, n: h.n });
  });
  const buscar = el.querySelector('#cvBuscar');
  buscar.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    const q = buscar.value.trim(); const msg = el.querySelector('#cvBuscarMsg');
    const h = api.buscarCodigoTodas(q);
    if (h) return ir({ marca: h.item.M?.id, key: h.item.key, ver: h.ver, ang: h.ang, n: h.n });
    // ¿Es un nombre de versión (C1, CX6, KTX 013…)?
    const k = q.toUpperCase().replace(/\s+/g, '');
    const x = api.ITEMS.find((i) => i.versiones.some((v) => v.toUpperCase().replace(/\s+/g, '') === k) || (i.kind === 'tab' && i.t.id.toUpperCase().replace(/\s+/g, '') === k));
    if (x) return ir({ ...st.curva, key: x.key, ver: x.versiones.find((v) => v.toUpperCase().replace(/\s+/g, '') === k) || x.versiones[0] });
    msg.textContent = 'No encontré ese código ni versión.';
  });
  const rg = el.querySelector('#cvRegla');
  rg.addEventListener('change', () => { const x = num(rg.value); if (x) { st.regla = x; guardarSt(); modoCurva(el, api); } });
  el.querySelector('#cvImprimir').onclick = () => window.print();
  el.querySelector('#cvProbar').onclick = () => {
    st.unidad = 'mm';
    st.m = {
      ...nuevoM(), etiqueta: `Prueba ${nombre}`, sistema: it.kind === 'tab' ? s.sistema : 'Magnetflex',
      n: String(n), W: String(W), P: n > 1 ? String(s.P) : '',
      L: s.L === null || s.L === undefined ? '' : String(s.L), H: typeof s.H === 'number' ? String(s.H) : '',
      meds: [{ id: nuevoId(), t: 'cfIn', c: String(Math.round(g.cuerdaIn)), f: String(Math.round(g.flechaIn)) }, { id: nuevoId(), t: 'arcos', aIn: String(Math.round(g.arcoIn)), aOut: String(Math.round(g.arcoOut)) }],
    };
    st.modo = 'medidas'; guardarSt(); api.redibujar();
  };
}

// Para abrir la calculadora en modo inverso desde el panel de detalle
export function abrirInversa(key, ver, ang, n) { st.curva = { key, ver, ang, n }; st.modo = 'curva'; guardarSt(); }
