# Explorador de Curvas de transportadores

Curvas maquinadas para transportadores de cadena de tablillas y bandas modulares, con calculadora de campo.

| Marca | Catálogo | Qué está cargado |
|---|---|---|
| **Rexnord** | FlatTop TableTop/MatTop, Issue 17 EMEA (`catalogos/rexnord-europa/`) | Magnetflex, Tab y Bevel, tramos rectos, materiales, imágenes de páginas |
| **Regina** | Conveyor chains 2020 (`catalogos/regina/`) | 37 curvas magnéticas (series F, H, L, M, U) con códigos por ángulo y pistas |
| **Movex** | General catalogue 2021 (`catalogos/movex/`) | 56 curvas magnéticas (incluye RS Pro) con códigos; en varias solo a 90° |
| **System Plast** | Smart Guide en español 2022 (`catalogos/systemplast/SystemPlast-SmartGuide-ES.pdf`, págs. 198–208) | 49 curvas magnéticas (K1…K97, LBP, KA/KB/KC para mallas y bandas), cada una en línea estándar (KMD) y TOPTRAC (TTM), con códigos a 30°, 45° y 90° |
| **Intralox** | Manual técnico de bandas modulares, verano 2026 (`catalogos/intralox/`, págs. 343–400) | 31 bandas radiales (series 2100, 2200, 2300, 2400 y 3000) con su factor de giro: no son curvas maquinadas. La tabla da el radio interior mínimo según el ancho y qué bandas caben en un radio dado; la calculadora de campo dice qué estilos pueden correr la curva medida (ancho W + radio interior). |

Los datos de Regina, Movex y System Plast se sacaron del texto de los PDF (`pdftotext -table`) con los scripts de la sesión;
no hay imágenes de sus páginas: los enlaces abren el PDF en la página. Pendiente: sus curvas Tab/Bevel y tramos rectos.
Notas de los datos: Regina F06 trae W = 335/400 impreso para 4 y 5 pistas (con P 85 debería ser 355/440; se usa el calculado);
en Movex la altura H no viene en tabla, el material de las cadenas 260/261/520/550 M no se confirmó y el L de la M27 no se pudo leer.

## Cómo abrirlo
```
node server.js
```
Luego abre http://localhost:5180 en Chrome o Edge.

### En el celular
La página se adapta a pantallas chicas: una sección a la vez con la barra de abajo
(**Buscar · Curvas · Campo · Detalle**), campos grandes para escribir con el dedo y el diagrama compacto
(planta y sección se deslizan de lado). Para abrirla desde el celular, conectado a la misma red Wi‑Fi que la computadora:
1. En la computadora, `ipconfig` y busca la "Dirección IPv4" (ej. 192.168.1.50).
2. En el celular abre `http://192.168.1.50:5180`. Si no carga, permite Node.js en el Firewall de Windows (red privada).
3. "Agregar a la pantalla de inicio" la deja como app.

Los proyectos se guardan en el navegador de cada dispositivo: para pasar un levantamiento del celular a la
computadora usa **Más ▾ → Exportar proyecto (.json)** y luego **Importar** en la otra.

### Levantamiento en campo (calculadora)
- **Mediciones**: agrega las que alcances (radios, cuerda y flecha en cualquier borde, cuerda de extremo a extremo,
  arcos con cinta, tangentes T/E, huella). Todas cuentan a la vez; si no sabes el ángulo, cada curva usa el que mejor encaja.
- **Para confirmar en campo**: tabla con lo que debería medir cada geometría posible; ⭐ marca lo que más las distingue.
- **Dibujo**: lo medido aparece con su valor y ✓ / ≈ / ✗ frente a la mejor coincidencia.
- **Proyectos**: proyecto → varias curvas, con notas; se guarda solo, con resumen, duplicar, exportar e importar.

## Qué tiene
- **Tabla de selección** (pág. 102): todas las versiones Magnetflex, filtrables por placa, radio, material, tipo de cadena y pistas.
- **Detalle**: código por ángulo × pistas, ancho W, plano a escala, cadenas compatibles, notas y dibujo del catálogo.
- **Buscador**: por cadena (ej. `RHMP 325`) o por número de parte (ej. `704.06.33`).
- **Tab y Bevel** (págs. 120–125), **tramos rectos** (126–127), **materiales y sistema** (100–101), visor de páginas y **lista para cotizar**.

## 🎯 Identificar (`js/curvas/identificador.js`)
Pestaña junto a las marcas (y en la barra de abajo del celular) para identificar una curva **con el transportador en
marcha**, comparando contra todas las marcas a la vez:
- **Cinta por el bastidor interior**: arco + distancia de la cara del bastidor al centro de la 1ª cadena (d).
- **Cinta por el bastidor exterior**: arco + grosor de la lámina (t) + ancho de la curva (W);
  opcional la separación entre las dos cintas (S), que permite calcular ángulo y radio sin catálogo.
- **Flexómetros desde los extremos** (opcional): del cruce (centro de giro) a cada bastidor.
- Cada curva del catálogo se evalúa con esos bastidores al ángulo que mejor encaja; las que miden igual se agrupan.
- Diagrama grande con bastidores, cintas y flexómetros; selector para encimar 1, 3 o 5 curvas más próximas.
- Por curva: medido, lo que debería medir y la diferencia, más un consejo sobre qué revisar al medir.

## 📏 Calculadora de campo (`js/curvas/calc.js`)

### Diagrama en vivo (`js/curvas/diagrama.js`)
Arriba de la calculadora, fijo al desplazarte, con las mismas cotas que el dibujo del catálogo:
- **Planta**: L, α, R (al eje de la pista interior), W, ejes de cada pista, centro de giro y, si los usas,
  la cuerda y la flecha medidas.
- **Sección**: perfil en corte con cadena superior y de retorno, ½B, P, H y W (con más de 3 pistas se dibuja con línea de corte).
- Se redibuja con cada tecla. Lo que mediste va en línea continua; la mejor coincidencia del catálogo, punteada en gris.
  Cada cota se pinta ✓ verde / ≈ ámbar / ✗ rojo (con el valor del catálogo al lado), y en gris cursiva lo que aún no mides.
- **Ver en el dibujo** (botones que se prenden y apagan; en azul, lo que *debería* medir según el catálogo o,
  al identificar, según la mejor coincidencia):
  - **Lados**: largo del arco interior y exterior, total de cada borde con los tramos rectos, L y W a la salida.
  - **Radios**: borde interior, eje de cada pista y borde exterior.
  - **Cuerdas y flechas**: de extremo a extremo del arco en el borde interior, el eje 1 y el borde exterior.
  - **Regla**: la regla apoyada en el borde interior y la separación que debe haber en cada marca.
  - **Tangentes**: vértice V donde se cruzan los bordes rectos exteriores prolongados, con T (V → inicio del arco)
    y E (V → mitad del arco). Sirve para sacar el radio sin llegar al centro.
  - **Huella**: rectángulo que ocupa en el piso.
  Pasar el cursor por un botón muestra esa capa un momento, aunque esté apagada. **⤢ Ampliar** pone la planta a todo lo ancho.
- Al enfocar un campo se resalta su cota; al tocar una cota te lleva al campo donde se captura.
- El radio también se puede capturar **por tangentes** (T o E, en el borde exterior), con el ángulo elegido o medido con cinta.
- En el modo inverso, pasar el cursor por una fila de la tabla resalta la cota correspondiente.

### Medí una curva → ¿cuál es?
Llenas lo que puedas medir y ordena las curvas por coincidencia (✓ / ≈ / ✗ por medida). Por defecto busca en
**todas las marcas** a la vez (cada resultado dice su marca); también puedes limitarlo a la marca activa.
Cuando varias curvas miden igual (ej. Rexnord C6 = Regina F02 = Movex M6), salen todas empatadas.
- **Radio**, de 5 formas: directo al centro de la cadena interior, directo al borde interior, cuerda y flecha
  (en el borde o en el centro de la cadena) o **cinta flexible por los dos bordes**.
- **Ángulo**, de 3 formas: lo eliges, **cuerda de extremo a extremo** del arco, o **cinta por los dos bordes**
  (ángulo = (arco exterior − arco interior) ÷ W, sin necesidad de llegar al centro de giro).
  El ángulo medido se ajusta al estándar más cercano (15°–90°) y avisa si la diferencia pasa de 4°.
- Captura en **mm o pulgadas** (convierte lo ya escrito al cambiar).
- Campo de **identificación** (línea, ubicación) que viaja al reporte y a la lista.
- **Copiar reporte**: texto listo para WhatsApp/correo con medidas, mejor coincidencia y código.
- **+ Lista**: agrega la curva identificada a la lista para cotizar.
- Lo capturado se guarda en el navegador (no se pierde al recargar).

### Tengo una curva → ¿qué debe medir?
- Eliges la curva del catálogo, **buscas por código o versión** (`704.06.33`, `C2`, `KTX 013`)
  o la tomas de **tu lista para cotizar**.
- Tabla de lo que debe medir con **tolerancia** y equivalente en **pulgadas**: W, P, B/2, L, H, radios por pista,
  cuerda y flecha, largos de arco con cinta, recorrido por cadena y huella en planta.
- **Plantilla de regla**: con una regla del largo que elijas apoyada en el borde interior, la separación
  regla → borde que debe haber a cada distancia del centro.
- **Imprimir hoja** de verificación (solo la tabla, fondo blanco).
- **Probar identificación**: pasa esas medidas al otro modo para comprobar que la reconoce.

Prueba de ida y vuelta: las 428 combinaciones (versión × pistas × 30°/90°) se identifican en primer lugar con su código.

## Catálogos descargados (aún sin cargar al explorador)
Páginas del PDF (no las impresas) donde están las curvas:

| Carpeta | Archivo | Curvas | Fuente |
|---|---|---|---|
| `catalogos/regina/` | Regina-Conveyor-chains.pdf (64 MB) | págs. 280–331: Magnetic curves por versión (radio, ancho básico, paso, entrada), TAB y Bevel | tecnicaindustriale.it |
| `catalogos/movex/` | Movex-General-catalogue.pdf (96 MB) | págs. 110–165: RS Pro y curvas magnéticas, Tab & Bevel por serie (880-881 M42, etc.) | tecnicaindustriale.it |
| `catalogos/systemplast/` | SystemPlast-SmartGuide-ES.pdf (78 MB) | págs. 198–208: curvas magnéticas; 209+: Tab, cónicas (bevel) y Multiflex. También está el folleto SystemPlast-General-Brochure.pdf | systemplastsmartguide.com (oficial) |
| `catalogos/intralox/` | Intralox-Engineering-Manual-MPB-2026-ES.pdf (28 MB) | págs. 349–387: bandas radiales (radio mínimo de giro por serie); no son curvas maquinadas | intralox.com |

El catálogo de Movex prohíbe reproducir su contenido sin permiso escrito; para uso interno está bien.

## Agregar una marca
Crea `js/curvas/data-<marca>.js` con la misma forma que `data-rexnord.js` y regístrala en `js/curvas/marcas.js`.
Las imágenes van en `assets/curvas/<marca>/`.

## Publicación
El sitio es estático (HTML, CSS y JS, sin servidor): se publica en **https://curvas.eleazar.app** desde este repositorio.
`server.js` solo sirve para usarlo en la computadora o en la red local.

**Antes de publicar** correr `node tools/version.js`: pone una versión nueva en las direcciones del código
(`app.js?v=…`) para que ni el navegador ni el CDN de Hostinger entreguen una copia vieja.

No se suben al repositorio (ver `.gitignore`): los catálogos PDF de `catalogos/` (cientos de MB y con derechos de
los fabricantes; la plataforma enlaza a los PDF originales en internet) ni la carpeta `chat/` con la conversación de trabajo.

## Sin internet y guardado en línea
- **Sin internet**: `sw.js` (service worker) guarda la app la primera vez que se abre con señal; después abre y
  funciona sin conexión. Código y páginas se piden primero a la red (siempre la versión nueva); imágenes, a la copia.
- **En línea** (como en fabricas.eleazar.app): en la calculadora, botón **☁ Guardar en línea** → inicia sesión con la
  cuenta de Fábricas (mismo proyecto de Supabase). Todo se guarda primero en el dispositivo y se sincroniza solo:
  al guardar, al volver la señal, al regresar a la pestaña y cada minuto. Baja lo nuevo, sube lo pendiente; en cada
  proyecto y cada curva gana el cambio más reciente, y los borrados también se sincronizan.
- Código: `js/curvas/nube.js` (sesión y sincronización con la API REST de Supabase, sin librerías),
  `js/curvas/proyectos.js` (registro de cambios y borrados), `js/curvas/nube-config.js` (URL y clave pública).
- **Una sola vez**: ejecutar `supabase/curvas.sql` en Supabase → SQL Editor. Crea `curvas_proyectos` y
  `curvas_curvas` con Row Level Security (cada usuario solo ve lo suyo); no toca las tablas de Fábricas.

## Tema
Botón ☀️/🌙 arriba a la derecha: modo claro u oscuro. Recuerda la elección; la primera vez sigue el tema del sistema.
