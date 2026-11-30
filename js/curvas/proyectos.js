// Proyectos de levantamiento: cada proyecto (planta, cliente, línea…) guarda varias curvas medidas.
// Se guardan en el navegador (funciona sin internet) y, con sesión iniciada, se sincronizan con la nube.
// También se pueden exportar/importar como .json.
//
// Registro de cambios para la sincronización (lo hace escribir(), sin que la interfaz tenga que avisar):
//   _h     huella del contenido; si cambia, el registro queda pendiente de subir
//   _dirty 1 = pendiente de subir     upd = momento del cambio (reloj del dispositivo)
//   db.borrados = proyectos y curvas eliminados aquí y aún no avisados a la nube

const PKEY = 'curvas-proyectos-v1';

export const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

function crudo() {
  try {
    const db = JSON.parse(localStorage.getItem(PKEY) || 'null');
    if (db && Array.isArray(db.proyectos)) { db.borrados ||= []; return db; }
  } catch { /* datos dañados: se empieza de cero */ }
  return { proyectos: [], activo: null, borrados: [] };
}

export const leer = () => crudo();

// Huella del contenido: sin campos de control ni los que cambian solos (fecha de guardado, resultado calculado)
const SIN = new Set(['_h', '_dirty', 'upd', 'fecha', 'resultado', 'curvas']);
const huella = (o) => JSON.stringify(o, (k, v) => (SIN.has(k) ? undefined : v));

const oyentes = new Set();
export const alCambiar = (fn) => oyentes.add(fn);

// remoto = true: lo que se escribe viene de la nube (no se marca como pendiente)
export function escribir(db, { remoto = false } = {}) {
  const prev = crudo();
  const prevP = new Map(prev.proyectos.map((p) => [p.id, p]));
  const prevC = new Map(prev.proyectos.flatMap((p) => p.curvas.map((c) => [c.id, c])));
  const ahora = Date.now();
  const marcar = (o, antes) => {
    const h = huella(o);
    o._h = h;
    // mismo contenido que lo ya guardado: conserva su estado (pendiente o ya subido)
    if (antes && antes._h === h) { o._dirty = antes._dirty || 0; o.upd = antes.upd ?? o.upd; return; }
    if (remoto) { o._dirty = 0; return; } // contenido que vino de la nube
    o._dirty = 1; o.upd = ahora;
  };
  db.borrados ||= [];
  const vivosP = new Set(), vivosC = new Set();
  for (const p of db.proyectos) {
    vivosP.add(p.id);
    marcar(p, prevP.get(p.id));
    for (const c of p.curvas) { vivosC.add(c.id); c.proyectoId = p.id; marcar(c, prevC.get(c.id)); }
  }
  if (!remoto) {
    // lo que existía y ya no: se avisa a la nube como borrado
    for (const [id] of prevP) if (!vivosP.has(id)) db.borrados.push({ t: 'p', id, at: ahora });
    for (const [id, c] of prevC) if (!vivosC.has(id)) db.borrados.push({ t: 'c', id, proyectoId: c.proyectoId, at: ahora });
  }
  try { localStorage.setItem(PKEY, JSON.stringify(db)); } catch { return false; }
  if (!remoto) oyentes.forEach((fn) => fn());
  return true;
}

// Guarda tal cual, sin registrar cambios (lo usa la sincronización al marcar lo ya subido)
export function guardarCrudo(db) { try { localStorage.setItem(PKEY, JSON.stringify(db)); return true; } catch { return false; } }

export const pendientes = (db = crudo()) =>
  db.borrados.length + db.proyectos.reduce((n, p) => n + (p._dirty ? 1 : 0) + p.curvas.filter((c) => c._dirty).length, 0);

export const proyectoActivo = (db) => db.proyectos.find((p) => p.id === db.activo?.p) || null;
export const curvaActiva = (db) => proyectoActivo(db)?.curvas.find((c) => c.id === db.activo?.c) || null;

const nombreArchivo = (s) => String(s || 'proyecto').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').toLowerCase();
const limpio = (p) => JSON.parse(JSON.stringify(p, (k, v) => (k === '_h' || k === '_dirty' ? undefined : v)));

// Descarga el proyecto como .json
export function exportar(p) {
  const datos = { formato: 'explorador-curvas', version: 1, exportado: new Date().toISOString(), proyectos: [limpio(p)] };
  const blob = new Blob([JSON.stringify(datos, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `proyecto-${nombreArchivo(p.nombre)}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

// Lee un .json exportado y agrega sus proyectos (si el id ya existe, lo reemplaza)
export async function importar(file, db) {
  const txt = await file.text();
  const datos = JSON.parse(txt);
  if (datos?.formato !== 'explorador-curvas' || !Array.isArray(datos.proyectos)) throw new Error('El archivo no es un proyecto del Explorador de Curvas.');
  for (const p of datos.proyectos) {
    if (!p?.id || !Array.isArray(p.curvas)) continue;
    const i = db.proyectos.findIndex((x) => x.id === p.id);
    if (i >= 0) db.proyectos[i] = p; else db.proyectos.push(p);
  }
  return datos.proyectos.length;
}
