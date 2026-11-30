// Rexnord FlatTop · TableTop & MatTop Products (EMEA, Issue 17)
// Fuente: catalogos/rexnord-europa/Rexnord-Flattop-Europa.pdf, págs. impresas 100–127.
// Las páginas citadas aquí son las IMPRESAS en el catálogo (página del PDF = impresa + 1).

const IMG = 'assets/curvas/rexnord/';

// Cadenas que se repiten en muchas versiones Magnetflex
const ACERO_325 = ['10/60/66 M 31 M', '60/66 M 31 XM', '66 M 31 RM', '60/66 M 84 XM'];
const PLAST_325 = ['RHMP 325', 'RHMDP 325', 'RHMP 84'];
const PLAST_325_IN = [...PLAST_325, 'RHMP-3.25IN', 'RHMDP-3.25IN'];
const ACERO_450 = ['10/60 M 42 M'];
const PLAST_450 = ['RHM 450', 'RHMD 450', 'RHM-4.5IN', 'RHMD-4.5IN'];
const ACERO_750 = ['10/60/66 M 72 M', '66 M 72 RM'];

const w = (b, p, n) => Array.from({ length: n }, (_, i) => b + i * p);

/* Versiones Magnetflex. Código = prefijo + código de ángulo + (pistas − 1).
   Código de ángulo: 15°→16, 30°→31, 45°→46, 60°→61, 75°→76, 90°→01
   (verificado contra las 33 tablas del catálogo). */
const V = (o) => ({ sistema: 'Magnetflex', material: 'Combi-A', guia: true, acero: [], plastico: [], notas: [], ...o });

const versiones = {
  C1: V({ prefijo: '704.05', anchos: [100, 189, 278, 367, 456, 545], R: 500, P: 89, B: 100, L: 125, H: 82, pag: 103, img: 'v-C1.jpg', acero: ACERO_325, plastico: PLAST_325 }),
  C2: V({ prefijo: '704.06', anchos: [100, 190, 280, 370, 460, 550], R: 500, P: 90, B: 100, L: 100, H: 82, pag: 103, img: 'v-C2.jpg', acero: ACERO_325, plastico: PLAST_325 }),
  C3: V({ prefijo: '704.07', anchos: [110, 200, 290, 380, 470, 560], R: 500, P: 90, B: 110, L: 0, H: 82, pag: 104, img: 'v-C3.jpg', acero: ACERO_325, plastico: PLAST_325 }),
  C4: V({ prefijo: '704.08', anchos: w(111, 85, 6), R: 500, P: 85, B: 111, L: 100, H: 90, pag: 104, img: 'v-C4.jpg', acero: ACERO_325, plastico: PLAST_325 }),
  CIP4: V({ material: 'Combi-A (CIP)', prefijo: '785.45', anchos: w(111, 85, 6), R: 500, P: 85, B: 111, L: 100, H: 100, pag: 105, img: 'v-CIP4.jpg', acero: ACERO_325,
    notas: ['Curva CIP (Cleaning in Place) con boquillas y tubos de rociado; abierta por dentro para limpiar cadena y perfil.', 'Solo cadenas de acero.'] }),
  C5A: V({ prefijo: '704.09', anchos: [100], R: 680, P: null, B: 100, L: 100, H: 82, pag: 105, img: 'v-C5A-C5C.jpg', acero: ACERO_325, plastico: PLAST_325, masPistas: 'Más de 1 pista bajo pedido.' }),
  C5B: V({ prefijo: null, anchos: [100], R: 590, P: 180, B: 100, L: 100, H: 82, pag: null, bajoPedido: true, img: null, acero: ACERO_325, plastico: PLAST_325, notas: ['Bajo pedido: el catálogo no publica códigos ni dibujo.'] }),
  C5C: V({ prefijo: '704.11', anchos: [100], R: 860, P: null, B: 100, L: 125, H: 82, pag: 105, img: 'v-C5A-C5C.jpg', acero: ACERO_325, plastico: PLAST_325, masPistas: 'Más de 1 pista bajo pedido.' }),
  C5D: V({ prefijo: null, anchos: [100], R: 1000, P: null, B: 100, L: 0, H: 82, pag: null, bajoPedido: true, img: null, acero: ACERO_325, plastico: PLAST_325, notas: ['Bajo pedido: el catálogo no publica códigos ni dibujo.'] }),
  C6: V({ prefijo: '704.14', anchos: w(100, 85, 6), R: 500, P: 85, B: 100, L: 100, H: 90, pag: 106, img: 'v-C6.jpg', acero: ACERO_325, plastico: PLAST_325 }),
  CX6: V({ material: 'Combi-X', prefijo: '704.41', anchos: w(100, 85, 6), R: 500, P: 85, B: 100, L: 100, H: 90, pag: 106, img: 'v-CX6.jpg', acero: ACERO_325, plastico: PLAST_325 }),
  C7: V({ prefijo: '704.15', anchos: w(100, 85, 6), R: 500, P: 85, B: 100, L: 0, H: '82 / 89', pag: 107, img: 'v-C7.jpg', guia: false, acero: ACERO_325, plastico: PLAST_325,
    notas: ['Sin zapata guía de retorno (única versión Magnetflex sin ella).', 'La parte de retorno mide 55 mm de alto en la C7 de 1 pista.'] }),
  CX7: V({ material: 'Combi-X', prefijo: '704.42', anchos: w(100, 85, 6), R: 500, P: 85, B: 100, L: 0, H: '82 / 89', pag: 107, img: 'v-CX7.jpg', acero: ACERO_325, plastico: PLAST_325,
    notas: ['La parte de retorno mide 55 mm de alto en la versión de 1 pista.'] }),
  C14: V({ prefijo: '704.19', anchos: w(111, 85, 6), R: 500, P: 85, B: 111, L: 100, H: 90, pag: 108, img: 'v-C14.jpg', acero: ACERO_325, plastico: PLAST_325,
    notas: ['Incluye insertos M8; el patrón de insertos cambia según el ángulo.'] }),
  CF6: V({ prefijo: '624.38', anchos: w(100, 85, 6), R: 500, P: 85, B: 100, L: 100, H: 82, pag: 108, img: 'v-CF6.jpg', acero: ['661 M 31 SM', '661 M 84 SM'],
    notas: ['Para cadena de acero 661.', 'También se surten CF4, CF7, CF42 y CF5C; consultar a Soporte Técnico de Rexnord.'] }),
  C21A: V({ prefijo: '714.08', anchos: w(129, 120, 4), R: 500, P: 120, B: 129, L: 125, H: 90, pag: 109, img: 'v-C21A.jpg', acero: ACERO_450, plastico: PLAST_450, masPistas: 'Más de 4 pistas bajo pedido.' }),
  C22A: V({ prefijo: '714.09', anchos: w(129, 120, 4), R: 610, P: 120, B: 129, L: 125, H: 90, pag: 109, img: 'v-C22A.jpg', acero: ACERO_450, plastico: PLAST_450, masPistas: 'Más de 4 pistas bajo pedido.' }),
  C42: V({ prefijo: '704.28', anchos: w(111, 85, 6), R: 750, P: 85, B: 111, L: 100, H: 90, pag: 110, img: 'v-C42.jpg', acero: ACERO_325, plastico: PLAST_325_IN }),
  C43: V({ prefijo: '704.29', anchos: w(111, 85, 6), R: 1000, P: 85, B: 111, L: 100, H: 90, pag: 110, img: 'v-C43.jpg', acero: [...ACERO_325, 'SSC 581 M-K325'], plastico: PLAST_325_IN }),
  C61: V({ prefijo: '724.05', anchos: w(214, 196, 4), R: 610, P: 196, B: 214, L: 125, H: 90, pag: 111, img: 'v-C61.jpg', acero: ACERO_750, masPistas: 'Más de 4 pistas bajo pedido.' }),
  C6T: V({ prefijo: '704.32', anchos: w(100, 85, 6), R: 500, P: 85, B: 100, L: 100, H: 73, pag: 111, img: 'v-C6T.jpg', guia: false, plastico: PLAST_325_IN, fueraDeTabla: true,
    notas: ['No aparece en la tabla de selección de la pág. 102.', 'Solo cadenas plásticas; no apta para acero. Rodillo de entrada opcional.',
      'El catálogo marca 340 mm para 5 pistas; por el paso de 85 mm debería ser 440 mm (errata probable).',
      'También existen CB6T (chainbelts 1040 FGM, FGM 1050, FTM 1060) y CC6T (chainbelts FTM 1055).'] }),
  C65: V({ prefijo: '724.07', anchos: [214], R: 1000, P: null, B: 214, L: 0, H: 82, pag: 112, img: 'v-C65.jpg', acero: ACERO_750, masPistas: 'Más de 1 pista bajo pedido.' }),
  C66: V({ prefijo: '724.11', anchos: [214], R: 860, P: null, B: 214, L: 0, H: 82, pag: 112, img: 'v-C66.jpg', acero: ACERO_750, masPistas: 'Más de 1 pista bajo pedido.' }),
  C81: V({ prefijo: '724.31', anchos: w(200, 195, 4), R: 610, P: 195, B: 200, L: 100, H: 95, pag: 113, img: 'v-C81.jpg', plastico: ['HDFM 750 LF/SG'], masPistas: 'Más de 4 pistas bajo pedido.' }),
  C86: V({ prefijo: '724.36', anchos: [214], R: 860, P: null, B: 214, L: 0, H: 87, pag: 113, img: 'v-C86.jpg', acero: ['60/66 M 75 M', '66 M 75 RM'], plastico: ['HDFM 750 LF/SG'], masPistas: 'Más de 1 pista bajo pedido.' }),
  C91: V({ prefijo: '724.42', anchos: [290], R: 860, P: null, B: 290, L: 0, H: 87, pag: 114, img: 'v-C91.jpg', plastico: ['HDFM 1000 LF/SG'], masPistas: 'Más de 1 pista bajo pedido.' }),
  C96: V({ prefijo: '724.44', anchos: [340], R: 860, P: null, B: 340, L: 0, H: 87, pag: 114, img: 'v-C96.jpg', plastico: ['HDFM 1200 LF/SG'], masPistas: 'Más de 1 pista bajo pedido.' }),
  LBP2: V({ prefijo: '704.34', anchos: [100, 190, 280, 370, 460, 550], R: 500, P: 90, B: 100, L: 100, H: 90, pag: 115, img: 'v-LBP2.jpg', plastico: ['RHMD 325 LBP'] }),
  LBP861: V({ prefijo: '724.47', anchos: [214], R: 860, P: null, B: 214, L: 0, H: 95, pag: 115, img: 'v-LBP861.jpg', plastico: ['HDFM 750 LBP'], masPistas: 'Más de 1 pista bajo pedido.' }),
  LBP91: V({ prefijo: '724.45', anchos: [290], R: 860, P: null, B: 290, L: 0, H: 95, pag: 116, img: 'v-LBP91.jpg', plastico: ['HDFM 1000 LBP'], masPistas: 'Más de 1 pista bajo pedido.' }),
  LBP96: V({ prefijo: '724.46', anchos: [340], R: 860, P: null, B: 340, L: 0, H: 95, pag: 116, img: 'v-LBP96.jpg', plastico: ['HDFM 1200 LBP'], masPistas: 'Más de 1 pista bajo pedido.' }),
  CB6: V({ prefijo: '604.14', anchos: w(100, 85, 6), R: 500, P: 85, B: 100, L: 100, H: 90, pag: 117, img: 'v-CB6.jpg', plastico: ['FGM 1050', 'FTM 1060', 'FGM 1040', 'FTM 1040'] }),
  CXB6: V({ material: 'Combi-X', prefijo: '604.41', anchos: w(100, 85, 6), R: 500, P: 85, B: 100, L: 100, H: 90, pag: 117, img: 'v-CXB6.jpg', plastico: ['FGM 1050', 'FTM 1060', 'FGM 1040', 'FTM 1040'] }),
  CC6: V({ prefijo: '614.02', anchos: w(100, 85, 6), R: 500, P: 85, B: 100, L: 100, H: 90, pag: 118, img: 'v-CC6.jpg', plastico: ['FTM 1055 K330'] }),
  CXC6: V({ material: 'Combi-X', prefijo: '614.10', anchos: w(100, 85, 6), R: 500, P: 85, B: 100, L: 100, H: 90, pag: 118, img: 'v-CXC6.jpg', plastico: ['FTM 1055 K330'] }),
  CC21: V({ prefijo: '614.08', anchos: w(129, 120, 4), R: 500, P: 120, B: 129, L: 125, H: 90, pag: 119, img: 'v-CC21.jpg', plastico: ['FTM 1055 K450'], masPistas: 'Más de 4 pistas bajo pedido.' }),
};

/* Tabla de selección (pág. impresa 102), fila por fila, en el orden del catálogo.
   pagTabla = lo que dice la columna "See Page" (algunas están desfasadas respecto a la página real). */
const grupos = [
  { id: 'g325', titulo: 'Cadenas con placa de 3.25" / 3.30"' },
  { id: 'gcip', titulo: 'Curva CIP para placa de 3.25" · Cadenas con placa de 4.50"' },
  { id: 'g750', titulo: 'Cadenas con placa de 7.50"' },
  { id: 'g1000', titulo: 'Cadenas con placa de 10.00"' },
  { id: 'g1200', titulo: 'Cadenas con placa de 12.00"' },
  { id: 'glbp', titulo: 'Cadenas LBP (Low Back Pressure)' },
  { id: 'gcb', titulo: 'Chainbelts' },
];
const S = (grupo, cadena, R, P, B, L, H, ver, pagTabla) => ({ grupo, cadena, R, P, B, L, H, versiones: ver.split('-'), etiqueta: ver, pagTabla });
const seleccion = [
  S('g325', 'Steel/Plastic', 500, 85, 100, 0, '82 / 89', 'C7-CX7', '109'),
  S('g325', 'Steel/Plastic', 500, 85, 100, 100, 90, 'C6-CX6', '108'),
  S('g325', 'Steel/Plastic', 500, 85, 111, 100, 90, 'C4', '106'),
  S('g325', 'Steel/Plastic', 500, 85, 111, 100, 90, 'C14', '110'),
  S('g325', 'Steel/Plastic', 500, 89, 100, 125, 82, 'C1', '103'),
  S('g325', 'Steel/Plastic', 500, 90, 100, 100, 82, 'C2', '103'),
  S('g325', 'Steel/Plastic', 500, 90, 110, 0, 82, 'C3', '106'),
  S('g325', 'Steel/Plastic', 590, 180, 100, 100, 82, 'C5B', 'on request'),
  S('g325', 'Steel/Plastic', 680, null, 100, 100, 82, 'C5A', '107'),
  S('g325', 'Steel/Plastic', 750, 85, 111, 100, 90, 'C42', '110'),
  S('g325', 'Steel/Plastic', 860, null, 100, 125, 82, 'C5C', '107'),
  S('g325', 'Steel/Plastic', 1000, null, 100, 0, 82, 'C5D', 'on request'),
  S('g325', 'Steel/Plastic', 1000, 85, 111, 100, 90, 'C43', '112'),
  S('gcip', '661 steel', 500, 85, 100, 100, 82, 'CF6', '110'),
  S('gcip', 'Steel', 500, 85, 111, 100, 100, 'CIP4', '107'),
  S('gcip', 'Steel/Plastic', 500, 120, 129, 125, 90, 'C21A', '111'),
  S('gcip', 'Steel/Plastic', 610, 120, 129, 125, 90, 'C22A', '111'),
  S('g750', 'Steel', 610, 196, 214, 125, 90, 'C61', '113'),
  S('g750', 'Steel', 860, null, 214, 0, 82, 'C66', '112'),
  S('g750', 'Steel', 1000, null, 214, 0, 82, 'C65', '112'),
  S('g750', 'Steel / HDFM 750 (SG)', 610, 195, 200, 100, 95, 'C81', '115'),
  S('g750', 'Steel / HDFM 750 (SG)', 860, null, 214, 0, 87, 'C86', '115'),
  S('g1000', 'HDFM 1000 (SG)', 860, null, 290, 0, 87, 'C91', '116'),
  S('g1200', 'HDFM 1200 (SG)', 860, null, 340, 0, 87, 'C96', '116'),
  S('glbp', 'RHMD 325 LBP', 500, 90, 100, 100, 90, 'LBP2', '117'),
  S('glbp', 'HDFM 750 LBP', 860, null, 214, 0, 95, 'LBP861', '117'),
  S('glbp', 'HDFM 1000 LBP', 860, null, 290, 0, 95, 'LBP91', '118'),
  S('glbp', 'HDFM 1200 LBP', 860, null, 340, 0, 95, 'LBP96', '118'),
  S('gcb', 'FGM/FTM 1040/1060', 500, 85, 100, 100, 90, 'CB6-CXB6', '119'),
  S('gcb', 'FTM 1055 K330', 500, 85, 100, 100, 90, 'CC6-CXC6', '120'),
  S('gcb', 'FTM 1055 K450', 500, 120, 129, 125, 90, 'CC21', '121'),
];

/* Curvas Tab y Bevel (págs. 120–125): códigos sin patrón, transcritos tal cual.
   codigos[ángulo] = [1 pista, 2 pistas, 3 pistas]. "Incluye parte superior e inferior". */
const ANG = [15, 30, 45, 60, 75, 90];
const T = (o, filas) => ({ guia: false, L: 0, acero: [], plastico: [], notas: ['El código incluye parte superior e inferior.'], ...o,
  codigos: Object.fromEntries(ANG.map((a, i) => [a, filas[i]])) });
const SH_ACERO = ['8811 TAB', '881 TAB', '66 T 72 RM'];
const SH_PLAST = ['880 TAB', '880 TAB BO', '879 TAB', '879 TAB BO', '880 TAB BOT', '1050 TAB', '1055 TAB'];
const HD_PLAST = ['882 TAB', '883 TAB', 'HDF'];
const PT = ['1873 TAB', '1874 TAB', '3873 TAB'];

const tab = [
  T({ id: 'KTX 013', familia: 'KTX · Tab, bisagra sencilla', sistema: 'Tab', placa: '3.25"', P: 90, B: 100, R: 500, anchos: [100, 190, 280], pag: 120, acero: SH_ACERO, plastico: SH_PLAST }, [
    ['L0KTX649933', 'L0KTX649943', 'L0KTX649953'], ['L0KTX649963', 'L0KTX649973', 'L0KTX649983'], ['L0KTX649993', 'L0KTX650003', 'L0KTX650013'],
    ['L0KTX650023', 'L0KTX650033', 'L0KTX650043'], ['L0KTX650053', 'L0KTX650063', 'L0KTX650073'], ['L0KTX650083', 'L0KTX650093', 'L0KTX650103']]),
  T({ id: 'KTX 018', familia: 'KTX · Tab, bisagra sencilla', sistema: 'Tab', placa: '4.50"', P: 120, B: 125, R: 610, anchos: [125, 245, 365], pag: 120, acero: SH_ACERO, plastico: SH_PLAST }, [
    ['L0KTX650113', 'L0KTX650123', 'L0KTX650133'], ['L0KTX650143', 'L0KTX650153', 'L0KTX650163'], ['L0KTX650173', 'L0KTX650183', 'L0KTX650193'],
    ['L0KTX650203', 'L0KTX650213', 'L0KTX650223'], ['L0KTX650233', 'L0KTX650243', 'L0KTX650253'], ['L0KTX650263', 'L0KTX650273', 'L0KTX650283']]),
  T({ id: 'KTU 013', familia: 'KTU · Tab, bisagra sencilla', sistema: 'Tab', placa: '3.25"', P: 90, B: 100, R: 500, anchos: [100, 190, 280], pag: 120, acero: SH_ACERO, plastico: SH_PLAST }, [
    ['787.02.77', '787.08.24', '787.08.25'], ['787.05.60', '787.08.29', '787.08.30'], ['787.03.08', '787.04.06', '787.08.34'],
    ['787.05.71', '787.08.38', '787.08.39'], ['787.05.77', '787.08.43', '787.08.44'], ['787.00.02', '787.00.51', '787.00.50']]),
  T({ id: 'KTU 018', familia: 'KTU · Tab, bisagra sencilla', sistema: 'Tab', placa: '4.50"', P: 120, B: 125, R: 610, anchos: [125, 245, 365], pag: 120, acero: SH_ACERO, plastico: SH_PLAST }, [
    ['787.08.49', '787.08.50', '787.08.51'], ['787.08.55', '787.08.56', '787.08.57'], ['787.07.37', '787.08.61', '787.08.62'],
    ['787.08.66', '787.08.67', '787.08.68'], ['787.08.72', '787.08.73', '787.08.74'], ['787.01.09', '787.00.87', '787.01.10']]),
  T({ id: 'KTU 030', familia: 'KTU · Tab, bisagra sencilla', sistema: 'Tab', placa: '7.50"', P: 195, B: 200, R: 610, anchos: [200, 395, 590], pag: 120, acero: SH_ACERO, plastico: SH_PLAST }, [
    ['787.08.80', '787.08.81', '787.08.82'], ['787.08.86', '787.08.87', '787.08.88'], ['787.08.92', '787.08.93', '787.08.94'],
    ['787.08.98', '787.08.99', '787.09.00'], ['787.09.04', '787.09.05', '787.09.06'], ['787.00.07', '787.01.11', '787.01.12']]),
  T({ id: 'KTU 215', familia: 'KTU 200 · Tab, servicio pesado', sistema: 'Tab', placa: '3.25" y 3.75"', P: 100, B: 110, R: 700, anchos: [110, 210, 310], pag: 121, plastico: HD_PLAST }, [
    ['787.12.09', '787.12.10', '787.12.11'], ['787.12.15', '787.12.16', '787.12.17'], ['787.12.21', '787.12.22', '787.12.23'],
    ['787.12.27', '787.12.28', '787.12.29'], ['787.12.33', '787.12.34', '787.12.35'], ['787.00.05', '787.12.39', '787.12.40']]),
  T({ id: 'KTU 218', familia: 'KTU 200 · Tab, servicio pesado', sistema: 'Tab', placa: '4.50"', P: 120, B: 130, R: 610, anchos: [130, 250, 370], pag: 121, plastico: HD_PLAST }, [
    ['787.11.08', '787.11.09', '787.11.10'], ['787.11.14', '787.11.15', '787.11.16'], ['787.04.69', '787.11.20', '787.11.21'],
    ['787.04.07', '787.11.25', '787.11.26'], ['787.11.30', '787.11.31', '787.11.32'], ['787.02.80', '787.07.80', '787.11.36']]),
  T({ id: 'KTU 230', familia: 'KTU 200 · Tab, servicio pesado', sistema: 'Tab', placa: '7.50"', P: 195, B: 210, R: 610, anchos: [210, 405, 600], pag: 121, plastico: HD_PLAST }, [
    ['787.11.40', '787.11.41', '787.11.42'], ['787.11.46', '787.11.47', '787.11.48'], ['787.04.68', '787.11.52', '787.11.53'],
    ['787.11.57', '787.11.58', '787.11.59'], ['787.11.63', '787.11.64', '787.11.65'], ['787.00.54', '787.11.69', '787.11.70']]),
  T({ id: 'KTU 240', familia: 'KTU 200 · Tab, servicio pesado', sistema: 'Tab', placa: '10.00"', P: 260, B: 270, R: 610, anchos: [270, 530, 790], pag: 121, plastico: HD_PLAST }, [
    ['787.11.74', '787.11.75', '787.11.76'], ['787.11.80', '787.11.81', '787.11.82'], ['787.11.86', '787.11.87', '787.11.88'],
    ['787.11.92', '787.11.93', '787.11.94'], ['787.11.98', '787.11.99', '787.12.00'], ['787.00.06', '787.03.26', '787.12.04']]),
  T({ id: 'KTU 248', familia: 'KTU 200 · Tab, servicio pesado', sistema: 'Tab', placa: '12.00"', P: 310, B: 320, R: 610, anchos: [320, 630, 940], pag: 121, plastico: HD_PLAST,
    notas: ['No es para cadenas LBP 1200.', 'El código incluye parte superior e inferior.'] }, [
    ['787.12.44', '787.12.45', '787.12.46'], ['787.12.50', '787.12.51', '787.12.52'], ['787.12.56', '787.12.57', '787.12.58'],
    ['787.12.62', '787.12.63', '787.12.64'], ['787.12.68', '787.12.69', '787.12.70'], ['787.00.21', '787.12.74', '787.12.75']]),
  T({ id: 'KTU 313', familia: 'KTU 300 · Tab, PlateTop', sistema: 'Tab', placa: '3.25"', P: 90, B: 100, R: 500, anchos: [100, 190, 280], pag: 122, acero: PT }, [
    ['787.09.13', '787.09.14', '787.09.15'], ['787.09.19', '787.09.20', '787.09.21'], ['787.09.25', '787.09.26', '787.09.27'],
    ['787.09.31', '787.09.32', '787.09.33'], ['787.09.37', '787.09.38', '787.09.39'], ['787.01.13', '787.01.14', '787.01.15']]),
  T({ id: 'KTU 318', familia: 'KTU 300 · Tab, PlateTop', sistema: 'Tab', placa: '4.50"', P: 120, B: 125, R: 500, anchos: [125, 245, 365], pag: 122, acero: PT }, [
    ['787.09.45', '787.09.46', '787.09.47'], ['787.09.51', '787.09.52', '787.09.53'], ['787.07.50', '787.09.57', '787.09.58'],
    ['787.09.62', '787.09.63', '787.09.64'], ['787.09.68', '787.09.69', '787.09.70'], ['787.01.16', '787.01.17', '787.01.18']]),
  T({ id: 'KTU 324', familia: 'KTU 300 · Tab, PlateTop', sistema: 'Tab', placa: '6.00"', P: 160, B: 160, R: 610, anchos: [160, 320, 480], pag: 122, acero: PT }, [
    ['787.09.77', '787.09.78', '787.09.79'], ['787.09.83', '787.09.84', '787.09.85'], ['787.09.89', '787.09.90', '787.09.91'],
    ['787.09.95', '787.09.96', '787.09.97'], ['787.10.01', '787.10.02', '787.10.03'], ['787.01.19', '787.01.20', '787.01.21']]),
  T({ id: 'KTU 330', familia: 'KTU 300 · Tab, PlateTop', sistema: 'Tab', placa: '7.50"', P: 195, B: 200, R: 610, anchos: [200, 395, 590], pag: 122, acero: PT }, [
    ['787.10.10', '787.10.11', '787.10.12'], ['787.10.16', '787.10.17', '787.10.18'], ['787.10.22', '787.10.23', '787.10.24'],
    ['787.10.28', '787.10.29', '787.10.30'], ['787.10.34', '787.10.35', '787.10.36'], ['787.01.22', '787.01.23', '787.01.24']]),
  T({ id: 'KTU 340', familia: 'KTU 300 · Tab, PlateTop', sistema: 'Tab', placa: '10.00"', P: 260, B: 260, R: 610, anchos: [260, 520, 780], pag: 122, acero: PT }, [
    ['787.10.43', '787.10.44', '787.10.45'], ['787.10.49', '787.10.50', '787.10.51'], ['787.04.70', '787.10.55', '787.10.56'],
    ['787.10.60', '787.10.61', '787.10.62'], ['787.10.66', '787.10.67', '787.10.68'], ['787.01.25', '787.01.26', '787.01.27']]),
  T({ id: 'KTU 348', familia: 'KTU 300 · Tab, PlateTop', sistema: 'Tab', placa: '12.00"', P: 310, B: 310, R: 610, anchos: [310, 620, 930], pag: 122, acero: PT }, [
    ['787.10.75', '787.10.76', '787.10.77'], ['787.10.81', '787.10.82', '787.10.83'], ['787.10.87', '787.10.88', '787.10.89'],
    ['787.10.93', '787.10.94', '787.10.95'], ['787.10.99', '787.11.00', '787.11.01'], ['787.01.28', '787.01.29', '787.01.30']]),
  // KTU 508: las columnas son RADIOS (250 y 500 mm), no pistas. Se modela como dos entradas de 1 pista.
  T({ id: 'KTU 508 R250', familia: 'KTU 500 · Tab, Multiflex', sistema: 'Tab', placa: 'Multiflex', P: null, B: 100, R: 250, L: 50, anchos: [100], pag: 123, plastico: ['1700 TAB K'] },
    [['787.12.79'], ['787.12.80'], ['787.12.81'], ['787.12.82'], ['787.12.83'], ['787.03.31']]),
  T({ id: 'KTU 508 R500', familia: 'KTU 500 · Tab, Multiflex', sistema: 'Tab', placa: 'Multiflex', P: null, B: 100, R: 500, L: 50, anchos: [100], pag: 123, plastico: ['1700 TAB K'] },
    [['787.12.89'], ['787.04.35'], ['787.12.90'], ['787.12.91'], ['787.12.92'], ['787.01.81']]),
  T({ id: 'KSU 013', familia: 'KSU · Bevel, bisagra sencilla', sistema: 'Bevel', placa: '3.25"', P: 90, B: 100, R: 500, anchos: [100, 190, 280], pag: 124, acero: ['8811', '881', '66 B 72 RM'], plastico: ['880', '879'] }, [
    ['787.13.03', '787.13.04', '787.13.05'], ['787.02.50', '787.13.09', '787.13.10'], ['787.02.51', '787.13.14', '787.13.15'],
    ['787.13.19', '787.13.20', '787.13.21'], ['787.13.25', '787.13.26', '787.13.27'], ['787.00.85', '787.00.97', '787.00.75']]),
  T({ id: 'KSU 018', familia: 'KSU · Bevel, bisagra sencilla', sistema: 'Bevel', placa: '4.50"', P: 120, B: 125, R: 610, anchos: [125, 245, 365], pag: 124, acero: ['8811', '881', '66 B 72 RM'], plastico: ['880', '879'] }, [
    ['787.13.33', '787.13.34', '787.13.35'], ['787.13.39', '787.13.40', '787.13.41'], ['787.13.45', '787.13.46', '787.13.47'],
    ['787.13.51', '787.13.52', '787.13.53'], ['787.13.57', '787.13.58', '787.13.59'], ['787.00.17', '787.00.98', '787.00.99']]),
  T({ id: 'KSU 030', familia: 'KSU · Bevel, bisagra sencilla', sistema: 'Bevel', placa: '7.50"', P: 195, B: 200, R: 610, anchos: [200, 395, 590], pag: 124, acero: ['8811', '881', '66 B 72 RM'], plastico: ['880', '879'] }, [
    ['787.13.66', '787.13.67', '787.13.68'], ['787.13.72', '787.13.73', '787.13.74'], ['787.13.78', '787.13.79', '787.13.80'],
    ['787.13.84', '787.13.85', '787.13.86'], ['787.13.90', '787.13.91', '787.13.92'], ['787.00.94', '787.01.00', '787.01.01']]),
  T({ id: 'KSU 218', familia: 'KSU 200 · Bevel, servicio pesado', sistema: 'Bevel', placa: '4.50"', P: 120, B: 125, R: 610, anchos: [125, 245, 365], pag: 125, plastico: ['882'] }, [
    ['787.13.99', '787.14.00', '787.14.01'], ['787.14.05', '787.14.06', '787.14.07'], ['787.14.11', '787.14.12', '787.14.13'],
    ['787.14.17', '787.14.18', '787.14.19'], ['787.14.23', '787.14.24', '787.14.25'], ['787.00.95', '787.01.02', '787.01.03']]),
  T({ id: 'KSU 230', familia: 'KSU 200 · Bevel, servicio pesado', sistema: 'Bevel', placa: '7.50"', P: 195, B: 200, R: 610, anchos: [200, 395, 590], pag: 125, plastico: ['882'] }, [
    ['787.14.32', '787.14.33', '787.14.34'], ['787.14.38', '787.14.39', '787.14.40'], ['787.14.44', '787.14.45', '787.14.46'],
    ['787.14.50', '787.14.51', '787.14.52'], ['787.14.56', '787.14.57', '787.14.58'], ['787.00.96', '787.01.04', '787.01.05']]),
  T({ id: 'KSU 240', familia: 'KSU 200 · Bevel, servicio pesado', sistema: 'Bevel', placa: '10.00"', P: 260, B: 265, R: 610, anchos: [265, 525, 785], pag: 125, plastico: ['882'] }, [
    ['787.14.65', '787.14.66', '787.14.67'], ['787.14.71', '787.14.72', '787.14.73'], ['787.14.77', '787.14.78', '787.14.79'],
    ['787.14.83', '787.14.84', '787.14.85'], ['787.14.89', '787.14.90', '787.14.91'], ['787.01.06', '787.01.07', '787.01.08']]),
];

// Tramos rectos (págs. 126–127). Largo estándar 2 m; otros largos bajo pedido.
const rectos = [
  { tipo: 'STU 013 / 018', codigo: '787.90.09', B: 100, cadenas: '8811 TAB, 881 TAB, 880 TAB/BO/BOT, 879 TAB/BO, RH/RHD, 1050/1055 TAB', familia: 'STU · Tab' },
  { tipo: 'STU 013 / 018', codigo: '787.90.04', B: 130, cadenas: '8811 TAB, 881 TAB, 880 TAB/BO/BOT, 879 TAB/BO, RH/RHD, 1050/1055 TAB', familia: 'STU · Tab' },
  { tipo: 'STU 218', codigo: '787.90.17', B: 130, cadenas: '882 TAB, 883 TAB, HDF', familia: 'STU 200 · Tab servicio pesado' },
  { tipo: 'STU 230', codigo: '787.90.05', B: 210, cadenas: '882 TAB, 883 TAB, HDF', familia: 'STU 200 · Tab servicio pesado' },
  { tipo: 'STU 240', codigo: '787.90.06', B: 270, cadenas: '882 TAB, 883 TAB, HDF', familia: 'STU 200 · Tab servicio pesado' },
  { tipo: 'STU 248', codigo: '787.90.07', B: 320, cadenas: '882 TAB, 883 TAB, HDF', familia: 'STU 200 · Tab servicio pesado' },
  { tipo: 'STU 313', codigo: '787.45.27', B: 100, cadenas: '1873 TAB, 1874 TAB, 3873 TAB', familia: 'STU 300 · PlateTop' },
  { tipo: 'STU 318', codigo: '787.47.56', B: 125, cadenas: '1873 TAB, 1874 TAB, 3873 TAB', familia: 'STU 300 · PlateTop' },
  { tipo: 'STU 324', codigo: '787.47.97', B: 160, cadenas: '1873 TAB, 1874 TAB, 3873 TAB', familia: 'STU 300 · PlateTop' },
  { tipo: 'STU 330', codigo: '787.46.85', B: 200, cadenas: '1873 TAB, 1874 TAB, 3873 TAB', familia: 'STU 300 · PlateTop' },
  { tipo: 'STU 340', codigo: '787.48.04', B: 260, cadenas: '1873 TAB, 1874 TAB, 3873 TAB', familia: 'STU 300 · PlateTop' },
  { tipo: 'STU 348', codigo: '787.90.16', B: 310, cadenas: '1873 TAB, 1874 TAB, 3873 TAB', familia: 'STU 300 · PlateTop' },
  { tipo: 'STU 508', codigo: '787.40.74', B: 100, cadenas: '1700 TAB K, 1713 TAB K', familia: 'STU 500 · Multiflex' },
  { tipo: 'STU 515', codigo: '787.90.11', B: 110, cadenas: '1700 TAB K, 1713 TAB K', familia: 'STU 500 · Multiflex' },
  { tipo: 'STU 540', codigo: '787.90.20', B: 270, cadenas: '1700 TAB K, 1713 TAB K', familia: 'STU 500 · Multiflex' },
  { tipo: 'SSU 013', codigo: '787.90.02', B: 100, cadenas: '8811, 881, 880, 879', familia: 'SSU · Bevel' },
  { tipo: 'SSU 018', codigo: '787.90.18', B: 130, cadenas: '8811, 881, 880, 879', familia: 'SSU · Bevel' },
  { tipo: 'SSU 013 P', codigo: '787.90.03', B: 100, cadenas: '8811, 881, 880, 879', familia: 'SSU · Placas de retorno' },
  { tipo: 'SSU 018 P', codigo: '787.90.19', B: 130, cadenas: '8811, 881, 880, 879', familia: 'SSU · Placas de retorno' },
];

// Matriz de aplicación de materiales (pág. 101). 2 = mejor opción, 1 = opcional.
const materiales = {
  aplicaciones: ['Lubricado, limpio, cadenas inox y plásticas', 'Lubricado, abrasivo, cadenas inox', 'Lubricado, abrasivo, cadenas plásticas',
    'En seco, baja velocidad, abrasivo, cadenas de acero', 'En seco, baja velocidad, limpio, cadenas plásticas', 'En seco, alta velocidad, limpio, cadenas plásticas',
    'En seco, abrasivo, cadenas plásticas'],
  filas: [
    { material: 'Combi-X', v: [2, 1, 2, 0, 2, 2, 2], desc: 'Nueva generación. Mejor límite PV que el Nylatron original: apta para alta velocidad en seco.' },
    { material: 'Combi-A', v: [2, 0, 0, 0, 2, 0, 0], desc: 'Material estándar: polietileno de alto grado. Para la mayoría de aplicaciones lubricadas con acero y plástico.' },
    { material: 'Combi-S', v: [0, 0, 0, 1, 0, 1, 2], desc: 'Para TableTop plásticas en seco; el campo de aplicación más amplio.' },
    { material: 'Combi-G', v: [0, 2, 0, 2, 0, 0, 0], desc: 'Polietileno reforzado con cerámica: máxima resistencia al desgaste (descarga de llenadora, vidrierías).' },
  ],
  extra: 'Combi-L (no aparece en la matriz) ofrece mejor reducción de ruido que Combi-S en seco con TableTop plásticas. El programa de cálculo de Rexnord determina la carga PV y recomienda Combi-L o Combi-S.',
  pv: [{ m: 'UHMPWE', f: 580 }, { m: 'Nylon con lubricante sólido', f: 950 }, { m: 'Combi-X', f: 1340 }],
};

export default {
  id: 'rexnord',
  marca: 'Rexnord',
  fabricante: 'Regal Rexnord',
  catalogo: {
    titulo: 'FlatTop · TableTop® and MatTop® Products',
    edicion: 'Issue 17 · EMEA',
    archivo: 'https://mycoinsa.com/wp-content/uploads/2024/11/Rexnord-Flattop-Europa.pdf',
    paginas: '100–127',
    offsetPdf: 1, // página del PDF = página impresa + 1
  },
  img: IMG,
  paginaImg: (p) => `${IMG}pag-${p}.jpg`,
  grupos, seleccion, versiones, tab, rectos, materiales,
};
