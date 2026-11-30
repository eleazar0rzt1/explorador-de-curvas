// Registro de marcas del explorador. Para agregar una marca: crea js/curvas/data-<marca>.js
// con la misma forma que data-rexnord.js (o data-regina.js) e impórtala aquí.
import rexnord from './data-rexnord.js?v=20261130005720';
import regina from './data-regina.js?v=20261130005720';
import movex from './data-movex.js?v=20261130005720';
import systemplast from './data-systemplast.js?v=20261130005720';
import intralox from './data-intralox.js?v=20261130005720';

export const MARCAS = [
  { id: 'rexnord', nombre: 'Rexnord', data: rexnord },
  { id: 'regina', nombre: 'Regina', data: regina },
  { id: 'movex', nombre: 'Movex', data: movex },
  { id: 'systemplast', nombre: 'System Plast', data: systemplast },
  { id: 'intralox', nombre: 'Intralox', data: intralox },
];
