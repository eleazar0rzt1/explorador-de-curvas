// Pone un número de versión en las direcciones del código y los estilos (app.js?v=…, curvas.css?v=…).
// Así, cada publicación usa direcciones nuevas y ningún caché (navegador ni CDN de Hostinger)
// puede entregar una copia vieja. Correr antes de cada commit que se vaya a publicar:
//   node tools/version.js
const fs = require('fs');
const path = require('path');

const raiz = path.join(__dirname, '..');
const d = new Date();
const V = [d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds()].map((n) => String(n).padStart(2, '0')).join('');

const cambiar = (rel, fn) => {
  const f = path.join(raiz, rel);
  const antes = fs.readFileSync(f, 'utf8');
  const despues = fn(antes);
  if (despues !== antes) fs.writeFileSync(f, despues);
};
const conV = (url) => `${url.replace(/\?v=[\w-]*$/, '')}?v=${V}`;

// index.html: hojas de estilo y módulo principal
cambiar('index.html', (s) => s
  .replace(/(href=")(css\/[\w-]+\.css)(\?v=[\w-]*)?(")/g, (_, a, u, __, b) => a + conV(u) + b)
  .replace(/(src=")(js\/curvas\/[\w-]+\.js)(\?v=[\w-]*)?(")/g, (_, a, u, __, b) => a + conV(u) + b));

// Imports entre módulos: todos con la misma versión (un mismo módulo debe tener una sola dirección)
for (const f of fs.readdirSync(path.join(raiz, 'js/curvas')).filter((x) => x.endsWith('.js'))) {
  cambiar(`js/curvas/${f}`, (s) => s.replace(/(from\s+['"])(\.\/[\w-]+\.js)(\?v=[\w-]*)?(['"])/g, (_, a, u, __, b) => a + conV(u) + b));
}

// Service worker: nombre de la copia guardada y lista de archivos con la misma versión
cambiar('sw.js', (s) => s
  .replace(/const VERSION = '[^']*';/, `const VERSION = 'curvas-${V}';`)
  .replace(/'((?:css|js\/curvas)\/[\w-]+\.(?:css|js))(\?v=[\w-]*)?'/g, (_, u) => `'${conV(u)}'`));

console.log(`Versión ${V}`);
