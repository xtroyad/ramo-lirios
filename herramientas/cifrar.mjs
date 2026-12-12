// Cifra las fotos de originales/ y genera fotos-cifradas.js.
// Uso, desde la carpeta del proyecto:  node herramientas/cifrar.mjs CODIGO
import { readFile, writeFile } from 'node:fs/promises';

const FOTOS = [
  { archivo: 'acuario.jpg', alt: 'Foto en un acuario', foco: '50% 40%' },
  { archivo: 'catedral.jpg', alt: 'Foto de noche frente a una catedral iluminada', foco: '60% 62%' },
  { archivo: 'cena.jpg', alt: 'Foto cenando en un restaurante', foco: '50% 40%' },
  { archivo: 'gato.jpg', alt: 'Foto de un gato con pajarita roja', foco: '50% 30%' },
];
const ITERACIONES = 600000;

const codigo = process.argv[2];
if (!codigo) {
  console.error('Falta el código: node herramientas/cifrar.mjs CODIGO');
  process.exit(1);
}

const base64 = (datos) => Buffer.from(datos).toString('base64');
const sal = crypto.getRandomValues(new Uint8Array(16));
const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(codigo), 'PBKDF2', false, ['deriveKey']);
const clave = await crypto.subtle.deriveKey(
  { name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: ITERACIONES },
  material,
  { name: 'AES-GCM', length: 256 },
  false,
  ['encrypt'],
);

const fotos = [];
for (const { archivo, alt, foco } of FOTOS) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const original = await readFile(new URL(`../originales/${archivo}`, import.meta.url));
  const datos = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, clave, original);
  fotos.push({ alt, foco, iv: base64(iv), datos: base64(datos) });
}

const contenido = JSON.stringify({ sal: base64(sal), iteraciones: ITERACIONES, fotos });
await writeFile(
  new URL('../fotos-cifradas.js', import.meta.url),
  `/* Generado por herramientas/cifrar.mjs: no editar a mano */\nwindow.FOTOS_CIFRADAS = ${contenido};\n`,
);
// Cambia la versión en index.html para que ningún navegador use las fotos antiguas
const pagina = new URL('../index.html', import.meta.url);
const html = await readFile(pagina, 'utf8');
await writeFile(pagina, html.replace(/fotos-cifradas\.js(\?v=\w+)?/, `fotos-cifradas.js?v=${Date.now()}`));
console.log(`${fotos.length} fotos cifradas en fotos-cifradas.js`);
