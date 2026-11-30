// Intralox · Manual técnico de bandas modulares de plástico (verano 2026, español), sección Bandas radiales
// Fuente: catalogos/intralox/Intralox-Engineering-Manual-MPB-2026-ES.pdf, págs. PDF 343–400.
// Intralox no fabrica curvas maquinadas: sus bandas radiales giran sobre la estructura del transportador.
// El dato clave es el FACTOR DE GIRO: radio interior mínimo = factor × ancho de la banda (medido desde el borde interior).
// rangos: el factor cambia con el ancho (hasta = ancho máximo en mm de ese rango).
// rMin: radio mínimo absoluto (mm) cuando la ficha no da factor; rMinEje = medido al centro de la banda.

const B = (serie, estilo, pag, o) => ({ serie, estilo, pag, notas: [], ...o });

const bandas = [
  // Serie 2100
  B('2100', 'ZERO TANGENT™ Radius Flat Top', 345, { paso: null, anchoMin: 200, anchoMax: 1400, incr: 200, rMin: 600,
    notas: ['Radio de giro interior mínimo de 600 mm (23,62 pulg.), sin factor por ancho.', 'Permite curvas sin tramo recto (tangente cero) antes y después del giro.', 'El paso cambia según la distancia del módulo al centro del giro.'] }),
  // Serie 2200 · paso 1,50 pulg.
  B('2200', 'Flush Grid radial', 349, { paso: 38.1, anchoMin: 127, incr: 25.4, factor: 2.2, anchoMaxGiro: 914, notas: ['Ancho máximo en giros: 914 mm (36 pulg.).'] }),
  B('2200', 'Flush Grid High Deck radial', 350, { paso: 38.1, anchoMin: 152, incr: 25.4, factor: 2.2 }),
  B('2200', 'Friction Top radial', 351, { paso: 38.1, anchoMin: 127, incr: 25.4, factor: 2.2 }),
  B('2200', 'Radius con rodamiento de borde', 352, { paso: 38.1, anchoMin: null, incr: 25.4, factor: 2.2, anchoMaxGiro: 914, notas: ['El radio se mide desde el borde interno del canal de la guía de desgaste.'] }),
  B('2200', 'Flush Grid High Deck con rodamiento de borde', 353, { paso: 38.1, anchoMin: null, incr: 25.4, factor: 2.2 }),
  B('2200', 'Flush Grid (2.6) radial con rodillos insertados', 354, { paso: 38.1, anchoMin: 178, incr: 25.4, factor: 2.6 }),
  // Serie 2300 · paso 1,00 pulg., anchos de 305 a 914 mm en pasos de 76,2
  B('2300', 'Flush Grid Nose-Roller Tight Turning', 361, { paso: 25.4, anchoMin: 305, anchoMax: 914, incr: 76.2,
    rangos: [{ hasta: 686, f: 1.7 }, { hasta: 762, f: 1.75 }, { hasta: 914, f: 1.8 }],
    notas: ['Factor estándar 1,7 hasta 686 mm (27 pulg.); 1,75 a 762 mm; 1,8 de 838 a 914 mm.', 'El radio mínimo absoluto está en las Directrices de diseño S2300.'] }),
  B('2300', 'Flush Grid Nose-Roller Tight Turning con rodamiento de borde', 362, { paso: 25.4, anchoMin: 305, anchoMax: 914, incr: 76.2,
    rangos: [{ hasta: 686, f: 1.7 }, { hasta: 762, f: 1.75 }, { hasta: 914, f: 1.8 }] }),
  B('2300', 'Flush Grid Nose-Roller Dual Turning', 363, { paso: 25.4, anchoMin: 305, anchoMax: 914, incr: 76.2,
    rangos: [{ hasta: 686, f: 2.2 }, { hasta: 914, f: 2.3 }], notas: ['Gira a ambos lados. Factor 2,2 hasta 686 mm; 2,3 de 762 a 914 mm.'] }),
  B('2300', 'Flush Grid Nose-Roller Dual Turning con rodamiento de borde', 364, { paso: 25.4, anchoMin: 305, anchoMax: 914, incr: 76.2,
    rangos: [{ hasta: 686, f: 2.2 }, { hasta: 914, f: 2.3 }] }),
  B('2300', 'Flush Grid Mold to Width Nose-Roller Dual Turning', 365, { paso: 25.4, anchoMin: 152.4, incr: null, factor: 2.2, notas: ['Banda moldeada a ancho fijo.'] }),
  // Serie 2400 · paso 1,00 pulg.
  B('2400', 'Tight Turning Radius', 371, { paso: 25.4, anchoMin: 178, anchoMax: 914, incr: 12.7,
    rangos: [{ hasta: 457, f: 1.7 }, { hasta: 610, f: 1.8 }, { hasta: 762, f: 2.0 }, { hasta: 914, f: 2.2 }],
    notas: ['Factor 1,7 hasta 457 mm (18 pulg.); 1,8 hasta 610; 2,0 hasta 762; 2,2 hasta 914 mm.', 'Consultar a Intralox para anchos mayores de 457 mm en curvas planas o espirales.'] }),
  B('2400', 'Radius Flush Grid (2.2)', 372, { paso: 25.4, anchoMin: 102, incr: 12.7, factor: 2.2 }),
  B('2400', 'Mold to Width Radius Flush Grid 2.2', 373, { paso: 25.4, anchoMin: null, incr: null, factor: 2.2, notas: ['Banda moldeada a ancho fijo.'] }),
  B('2400', 'Radius con rodamiento de borde', 374, { paso: 25.4, anchoMin: null, incr: 12.7, factor: 2.2 }),
  B('2400', 'Radius Flush Grid con borde Heavy-Duty', 375, { paso: 25.4, anchoMin: 101.6, incr: 12.7, factor: 2.2 }),
  B('2400', 'Radius Flush Grid con borde Load-Sharing™', 376, { paso: 25.4, anchoMin: 266.7, incr: 12.7, factor: 2.2 }),
  B('2400', 'Radius Flush Grid MTW con borde Load-Sharing™', 377, { paso: 25.4, anchoMin: 101.6, incr: null, factor: 2.2 }),
  B('2400', 'Flush Grid High Deck con rodamiento de borde', 378, { paso: 25.4, anchoMin: null, incr: 12.7, factor: 2.2 }),
  B('2400', 'Radius Flush Grid High Deck con borde Heavy-Duty', 379, { paso: 25.4, anchoMin: 101.6, incr: 12.7, factor: 2.2 }),
  B('2400', 'Flush Grid High Deck con borde Load-Sharing™', 380, { paso: 25.4, anchoMin: 266.7, incr: 12.7, factor: 2.2 }),
  B('2400', 'Radius Flush Grid (2.4) con rodillos insertados', 381, { paso: 25.4, anchoMin: 229, incr: 25.4, factor: 2.4 }),
  B('2400', 'Flush Grid (2.8) radial con rodillos insertados', 382, { paso: 25.4, anchoMin: 152, incr: 25.4, factor: 2.8 }),
  B('2400', 'Flush Grid Friction Top 2.2 con borde Load-Sharing™', 383, { paso: 25.4, anchoMin: 266.7, incr: null, factor: 2.2 }),
  B('2400', 'Radius Friction Top MTW con borde Load-Sharing™', 384, { paso: 25.4, anchoMin: 101.6, incr: null, factor: 2.2 }),
  B('2400', 'Radius Friction Top con borde Heavy-Duty', 385, { paso: 25.4, anchoMin: 101.6, incr: 12.7, factor: 2.2 }),
  B('2400', 'High Radius Friction Top 0,4" con borde Heavy-Duty', 386, { paso: 25.4, anchoMin: 101.6, incr: 12.7, factor: 2.2 }),
  B('2400', 'Radius Raised Rib', 387, { paso: 25.4, anchoMin: 102, incr: 12.7, factor: 2.2 }),
  // Serie 3000 · paso 2,00 pulg.: cadena articulada; el radio se da al centro
  B('3000', 'Knuckle Chain (cadena articulada)', 397, { paso: 50.8, anchoMin: 57, anchoMax: 57, incr: null, rMinEje: 406,
    notas: ['Radio mínimo de 406 mm (16 pulg.) medido al centro de la cadena.', 'Guías de desgaste de sujeción obligatorias en los bordes interno y externo de todas las vueltas.'] }),
  B('3000', 'Mesh Top™', 398, { paso: 50.8, anchoMin: 57.2, incr: null, consultar: true,
    notas: ['Radio mínimo de 406 mm (16 pulg.) medido en la zona central de alineación; el radio interior según el ancho no se publica: consultar a Intralox.', 'Guías de desgaste de sujeción obligatorias en las vueltas.'] }),
];

// Factor de giro para un ancho dado (null si la banda usa radio absoluto)
export function factorDe(b, W) {
  if (b.rangos) { const r = b.rangos.find((x) => W <= x.hasta + 0.5) || b.rangos.at(-1); return r.f; }
  return b.factor ?? null;
}
// Radio interior mínimo (mm) para una banda de ancho W
export function radioMinDe(b, W) {
  if (b.consultar) return null;
  if (b.rMin) return b.rMin;
  if (b.rMinEje) return b.rMinEje - W / 2;
  const f = factorDe(b, W); return f ? f * W : null;
}
// ¿Ese ancho existe para esa banda? (mínimo, máximo e incrementos)
export function anchoValido(b, W) {
  if (b.anchoMin && W < b.anchoMin - 0.5) return false;
  const max = b.anchoMax || b.anchoMaxGiro; if (max && W > max + 0.5) return false;
  return true;
}
// Ancho máximo que cabe en un radio interior dado
export function anchoMaxPara(b, rIn) {
  if (b.consultar) return null;
  if (b.rMin) return rIn >= b.rMin ? (b.anchoMax || null) : 0;
  if (b.rMinEje) return rIn + (b.anchoMin || 0) / 2 >= b.rMinEje ? b.anchoMin : 0;
  let best = 0;
  const top = b.anchoMax || b.anchoMaxGiro || 1400;
  const paso = b.incr || 1;
  for (let W = b.anchoMin || paso; W <= top + 0.1; W += paso) if (factorDe(b, W) * W <= rIn + 0.5) best = W;
  return best;
}

export default {
  id: 'intralox',
  marca: 'Intralox',
  fabricante: 'Intralox',
  tipo: 'bandas',
  catalogo: { titulo: 'Manual técnico · Bandas modulares de plástico · Bandas radiales', edicion: 'Verano 2026 (español)', archivo: 'https://assets-us-01.kc-usercontent.com/19eb64b5-1815-003a-d268-e7109927ccad/a29be2b0-a17d-41ea-b79b-3f75de56efe9/5012156.5%20Summer%202026%20MPB%20Engineering%20Manual_ES-ES.pdf', paginas: '343–400', offsetPdf: 0, pagSeleccion: 343 },
  img: null, paginaImg: null,
  paginas: [[343, 'Análisis técnico de bandas espirales y radiales'], [345, 'Serie 2100 · ZERO TANGENT'], [349, 'Serie 2200'], [361, 'Serie 2300'], [369, 'Resumen de la guía de diseño S2300'], [371, 'Serie 2400'], [395, 'Estructura del transportador S2400'], [397, 'Serie 3000']],
  bandas,
  grupos: [], seleccion: [], versiones: {}, tab: [], rectos: [], materiales: null,
  sistemaHtml: '<h3>Bandas radiales Intralox</h3><p>Intralox no usa curvas maquinadas: la banda modular gira sobre la estructura del transportador, guiada por guías de desgaste. Cada estilo tiene un <b>factor de giro</b>: el radio interior mínimo de la curva es ese factor multiplicado por el ancho de la banda, medido desde el borde interior. Las bandas Tight Turning giran más cerrado (factor 1,7–1,8); las estándar, 2,2; con rodillos insertados, 2,4 a 2,8.</p><p>Para analizar una curva concreta (velocidad, carga, tramos rectos antes y después del giro), Intralox ofrece un formulario de evaluación de radios en su sitio web.</p>',
};
