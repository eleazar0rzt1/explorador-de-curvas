// Proyectos de levantamiento: cada proyecto (planta, cliente, línea…) guarda varias curvas medidas.
// Se guardan en el navegador y se pueden exportar/importar como .json para analizarlos en otra computadora.

const PKEY = 'curvas-proyectos-v1';

export const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

export function leer() {
  try {
    const db = JSON.parse(localStorage.getItem(PKEY) || 'null');
    if (db && Array.isArray(db.proyectos)) return db;
  } catch { /* datos dañados: se empieza de cero */ }
  return { proyectos: [], activo: null };
}

export function escribir(db) {
  try { localStorage.setItem(PKEY, JSON.stringify(db)); return true; } catch { return false; }
}

export const proyectoActivo = (db) => db.proyectos.find((p) => p.id === db.activo?.p) || null;
export const curvaActiva = (db) => proyectoActivo(db)?.curvas.find((c) => c.id === db.activo?.c) || null;

const nombreArchivo = (s) => String(s || 'proyecto').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').toLowerCase();

// Descarga el proyecto como .json
export function exportar(p) {
  const datos = { formato: 'explorador-curvas', version: 1, exportado: new Date().toISOString(), proyectos: [p] };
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
