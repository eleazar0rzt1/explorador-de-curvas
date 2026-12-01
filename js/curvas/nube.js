// Sincronización "offline-first" de proyectos y curvas con Supabase (igual que en Fábricas).
//
// - Todo se guarda primero en el dispositivo; funciona sin señal.
// - Con sesión iniciada y conexión: primero se BAJA lo nuevo de la nube, luego se SUBEN los cambios locales.
// - Conflictos: gana el cambio más reciente según el reloj de quien lo hizo, registro por registro
//   (cada curva por separado: editar curvas distintas en dos dispositivos no se pisa).
// - Cada usuario solo ve sus registros (Row Level Security en supabase/curvas.sql).
// Sin librerías: se usa la API REST de Supabase directamente.

import { SUPABASE_URL, SUPABASE_KEY } from './nube-config.js?v=20261201080021';
import { leer, escribir, guardarCrudo, alCambiar, pendientes } from './proyectos.js?v=20261201080021';

const SKEY = 'curvas-nube-sesion';
const CKEY = 'curvas-nube-cursor';
const DKEY = 'curvas-nube-dueno'; // usuario dueño de los datos de este dispositivo
const PAGE = 500;
const OVERLAP_MS = 15000;

// ---------------------------------------------------------------- estado ---
let estado = { state: 'local', pend: 0, last: null, error: null, email: null };
const oyentes = new Set();
export const alEstado = (fn) => { oyentes.add(fn); fn(estado); return () => oyentes.delete(fn); };
const set = (p) => { estado = { ...estado, ...p }; oyentes.forEach((fn) => fn(estado)); };
export const estadoActual = () => estado;

// ---------------------------------------------------------------- sesión ---
const sesion = () => { try { return JSON.parse(localStorage.getItem(SKEY) || 'null'); } catch { return null; } };
const guardarSesion = (s) => (s ? localStorage.setItem(SKEY, JSON.stringify(s)) : localStorage.removeItem(SKEY));

async function auth(ruta, cuerpo, token) {
  const r = await fetch(`${SUPABASE_URL}/auth/v1/${ruta}`, {
    method: 'POST',
    headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(cuerpo || {}),
  });
  const j = r.status === 204 ? {} : await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(traducir(j.error_description || j.msg || j.message || j.error || `Error ${r.status}`));
  return j;
}
const deToken = (j) => ({ access_token: j.access_token, refresh_token: j.refresh_token, expires_at: Date.now() + (j.expires_in || 3600) * 1000, email: j.user?.email, uid: j.user?.id });

// Token vigente (lo renueva si está por vencer)
async function token() {
  const s = sesion(); if (!s) return null;
  if (s.expires_at - 60000 > Date.now()) return s.access_token;
  try {
    const j = await auth('token?grant_type=refresh_token', { refresh_token: s.refresh_token });
    const n = { ...s, ...deToken(j) }; guardarSesion(n); return n.access_token;
  } catch (e) {
    if (!navigator.onLine) throw e;
    // la renovación falló con conexión: la sesión ya no es válida
    guardarSesion(null); set({ state: 'local', email: null, error: 'La sesión venció. Vuelve a iniciar sesión.' });
    throw e;
  }
}

export async function entrar(email, password) {
  const j = await auth('token?grant_type=password', { email: email.trim(), password });
  const s = deToken(j); guardarSesion(s);
  // Datos del dispositivo de otro usuario (o nunca subidos): se suben con esta cuenta
  if (localStorage.getItem(DKEY) !== s.uid) {
    const db = leer();
    for (const p of db.proyectos) { p._h = ''; for (const c of p.curvas) c._h = ''; }
    escribir(db);
    localStorage.removeItem(CKEY);
    localStorage.setItem(DKEY, s.uid);
  }
  set({ email: s.email, error: null });
  iniciar();
  return s.email;
}

export async function recuperar(email) {
  await auth('recover', { email: email.trim(), redirect_to: location.origin });
}

export async function salir() {
  await sincronizar();
  const n = pendientes();
  if (n && !confirm(`Hay ${n} cambios sin subir a la nube. Si cierras sesión se quedarán solo en este dispositivo. ¿Cerrar de todos modos?`)) return false;
  const s = sesion();
  try { if (s && navigator.onLine) await auth('logout', {}, s.access_token); } catch { /* da igual */ }
  guardarSesion(null); detener();
  set({ state: 'local', email: null, error: null, last: null });
  return true;
}

function traducir(m) {
  if (/invalid login|invalid_grant|invalid credentials/i.test(m)) return 'Correo o contraseña incorrectos.';
  if (/email not confirmed/i.test(m)) return 'Tu cuenta aún no está activa: confirma tu correo o pide que la activen.';
  if (/rate limit/i.test(m)) return 'Demasiados intentos. Espera unos minutos.';
  if (/failed to fetch|network/i.test(m)) return 'Sin conexión con el servidor.';
  return m;
}

// ------------------------------------------------------------------- API ---
async function rest(metodo, ruta, cuerpo, prefer) {
  const t = await token();
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${ruta}`, {
    method: metodo,
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${t}`, 'Content-Type': 'application/json', ...(prefer ? { Prefer: prefer } : {}) },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  });
  if (!r.ok) {
    const j = await r.json().catch(() => ({}));
    if (/does not exist|relation/i.test(j.message || '')) throw new Error('Faltan las tablas en Supabase: ejecuta supabase/curvas.sql.');
    throw new Error(j.message || `Error ${r.status}`);
  }
  return r.status === 204 || prefer?.includes('return=minimal') ? null : r.json();
}

const sinControl = (o, extra = []) => JSON.parse(JSON.stringify(o, (k, v) => (['_h', '_dirty', ...extra].includes(k) ? undefined : v)));

// ------------------------------------------------------------------ bajar ---
async function bajar() {
  const cursores = JSON.parse(localStorage.getItem(CKEY) || '{}');
  const filas = { curvas_proyectos: [], curvas_curvas: [] };
  for (const t of Object.keys(filas)) {
    let cursor = cursores[t] || '1970-01-01T00:00:00Z';
    for (;;) {
      const desde = new Date(new Date(cursor).getTime() - OVERLAP_MS).toISOString();
      const data = await rest('GET', `${t}?select=*&updated_at=gt.${encodeURIComponent(desde)}&order=updated_at.asc&limit=${PAGE}`);
      filas[t].push(...data);
      if (data.length) cursor = data[data.length - 1].updated_at > cursor ? data[data.length - 1].updated_at : cursor;
      if (data.length < PAGE) break;
    }
    cursores[t] = cursor;
  }
  if (!filas.curvas_proyectos.length && !filas.curvas_curvas.length) { localStorage.setItem(CKEY, JSON.stringify(cursores)); return false; }

  const db = leer();
  const borrado = (t, id, cu) => db.borrados.some((b) => b.t === t && b.id === id && b.at >= cu);
  const masNuevoAqui = (local, cu) => local && local._dirty && (local.upd || 0) > cu;
  let cambio = false;
  for (const r of filas.curvas_proyectos) {
    const cu = Number(r.client_updated_at);
    const i = db.proyectos.findIndex((p) => p.id === r.id);
    const local = db.proyectos[i];
    if (masNuevoAqui(local, cu)) continue;
    if (r.deleted) { if (local) { db.proyectos.splice(i, 1); cambio = true; } continue; }
    if (!local && borrado('p', r.id, cu)) continue;
    const datos = { ...r.data, id: r.id, upd: cu };
    if (local) Object.assign(local, datos, { curvas: local.curvas }); else db.proyectos.push({ ...datos, curvas: [] });
    cambio = true;
  }
  for (const r of filas.curvas_curvas) {
    const cu = Number(r.client_updated_at);
    let dueno = null, i = -1;
    for (const p of db.proyectos) { const k = p.curvas.findIndex((c) => c.id === r.id); if (k >= 0) { dueno = p; i = k; break; } }
    const local = dueno?.curvas[i];
    if (masNuevoAqui(local, cu)) continue;
    if (r.deleted) { if (local) { dueno.curvas.splice(i, 1); cambio = true; } continue; }
    if (!local && borrado('c', r.id, cu)) continue;
    let p = db.proyectos.find((x) => x.id === r.proyecto_id);
    if (!p) { p = { id: r.proyecto_id, nombre: 'Proyecto', creado: new Date().toISOString(), curvas: [] }; db.proyectos.push(p); }
    const curva = { ...r.data, id: r.id, upd: cu };
    if (local && dueno === p) dueno.curvas[i] = curva;
    else { if (local) dueno.curvas.splice(i, 1); p.curvas.push(curva); }
    cambio = true;
  }
  if (cambio) escribir(db, { remoto: true });
  localStorage.setItem(CKEY, JSON.stringify(cursores));
  return cambio;
}

// ------------------------------------------------------------------ subir ---
async function subir() {
  const db = leer();
  const ps = db.proyectos.filter((p) => p._dirty);
  const cs = db.proyectos.flatMap((p) => p.curvas.filter((c) => c._dirty).map((c) => ({ c, p })));
  const bs = [...db.borrados];
  if (ps.length) await rest('POST', 'curvas_proyectos?on_conflict=id', ps.map((p) => ({ id: p.id, data: sinControl(p, ['curvas', 'upd']), deleted: false, client_updated_at: p.upd || Date.now() })), 'resolution=merge-duplicates,return=minimal');
  for (let k = 0; k < cs.length; k += PAGE) {
    await rest('POST', 'curvas_curvas?on_conflict=id', cs.slice(k, k + PAGE).map(({ c, p }) => ({ id: c.id, proyecto_id: p.id, data: sinControl(c, ['upd']), deleted: false, client_updated_at: c.upd || Date.now() })), 'resolution=merge-duplicates,return=minimal');
  }
  const bp = bs.filter((b) => b.t === 'p'), bc = bs.filter((b) => b.t === 'c');
  if (bp.length) await rest('POST', 'curvas_proyectos?on_conflict=id', bp.map((b) => ({ id: b.id, data: {}, deleted: true, client_updated_at: b.at })), 'resolution=merge-duplicates,return=minimal');
  if (bc.length) await rest('POST', 'curvas_curvas?on_conflict=id', bc.map((b) => ({ id: b.id, proyecto_id: b.proyectoId || '', data: {}, deleted: true, client_updated_at: b.at })), 'resolution=merge-duplicates,return=minimal');
  // Marca como subido solo lo que nadie volvió a editar mientras se subía
  const ahora = leer();
  const subidoP = new Map(ps.map((p) => [p.id, p.upd])), subidoC = new Map(cs.map(({ c }) => [c.id, c.upd]));
  for (const p of ahora.proyectos) {
    if (subidoP.has(p.id) && subidoP.get(p.id) === p.upd) p._dirty = 0;
    for (const c of p.curvas) if (subidoC.has(c.id) && subidoC.get(c.id) === c.upd) c._dirty = 0;
  }
  ahora.borrados = ahora.borrados.filter((b) => !bs.some((x) => x.t === b.t && x.id === b.id && x.at === b.at));
  guardarCrudo(ahora);
}

// ------------------------------------------------------------------ ciclo ---
let corriendo = false, otraVez = false;
export async function sincronizar() {
  const s = sesion();
  if (!s) { set({ state: 'local', pend: pendientes() }); return; }
  if (!navigator.onLine) { set({ state: 'offline', pend: pendientes(), email: s.email }); return; }
  if (corriendo) { otraVez = true; return; }
  corriendo = true;
  set({ state: 'syncing', error: null, email: s.email });
  try {
    const llego = await bajar();
    await subir();
    set({ state: 'ok', last: Date.now() });
    if (llego) window.dispatchEvent(new CustomEvent('curvas-remoto'));
  } catch (e) {
    console.error('sincronización', e);
    set({ state: navigator.onLine ? 'error' : 'offline', error: traducir(e.message || String(e)) });
  } finally {
    corriendo = false;
    set({ pend: pendientes() });
    if (otraVez) { otraVez = false; setTimeout(sincronizar, 500); }
  }
}

let espera = null, reloj = null, activo = false;
const alVolver = () => document.visibilityState === 'visible' && sincronizar();
const sinRed = () => set({ state: 'offline' });
function iniciar() {
  if (activo) { sincronizar(); return; }
  activo = true;
  window.addEventListener('online', sincronizar);
  window.addEventListener('offline', sinRed);
  document.addEventListener('visibilitychange', alVolver);
  reloj = setInterval(sincronizar, 60000);
  sincronizar();
}
function detener() {
  activo = false;
  window.removeEventListener('online', sincronizar);
  window.removeEventListener('offline', sinRed);
  document.removeEventListener('visibilitychange', alVolver);
  clearInterval(reloj); clearTimeout(espera);
}

// Cada cambio guardado programa una sincronización (agrupa los cambios de unos segundos)
alCambiar(() => {
  set({ pend: pendientes() });
  if (!sesion()) return;
  clearTimeout(espera); espera = setTimeout(sincronizar, 3000);
});

// Arranque: si ya había sesión en este dispositivo, sincroniza (o queda pendiente hasta tener señal)
{
  const s = sesion();
  set({ email: s?.email || null, pend: pendientes(), state: s ? (navigator.onLine ? 'ok' : 'offline') : 'local' });
  if (s) iniciar();
}
