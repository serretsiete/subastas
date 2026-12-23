// Los correos de alerta del Portal de Subastas, tal como llegan. Sin red, para poder probarlo aparte.
import { leerTexto } from '../web/js/rellenar.js';

const SIGNOS = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", euro: '€', ordm: 'º', ordf: 'ª', ntilde: 'ñ', Ntilde: 'Ñ', ccedil: 'ç', Ccedil: 'Ç', uuml: 'ü', Uuml: 'Ü', iuml: 'ï', middot: '·' };
const signo = (todo, k) => {
  if (k[0] === '#') { const n = /^#x/i.test(k) ? parseInt(k.slice(2), 16) : Number(k.slice(1)); return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : todo; }
  if (SIGNOS[k]) return SIGNOS[k];
  const m = k.match(/^([A-Za-z])(acute|grave)$/);
  return m ? (m[1] + (m[2] === 'acute' ? '\u0301' : '\u0300')).normalize('NFC') : todo;
};
/** El texto que se veria en pantalla. */
export const textoDeCorreo = (html) => html.replace(/<(style|script|title)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<!--[\s\S]*?-->/g, ' ')
  .replace(/<\/?[a-z][^>]*>/gi, ' ').replace(/&(#x?[\da-f]+|[a-z]+);/gi, signo).replace(/[ \t\r\u00a0]+/g, ' ').trim();

/** { lista, busquedas }. Falla si dice que hay resultados y no se entiende ninguno. */
export function leerCorreo(html, lugares) {
  const texto = textoDeCorreo(html), cabezas = [...texto.matchAll(/Mi b[uú]squeda "([^"]*)"[^:]{0,40}: (\d+) resultado/g)];
  const { lista } = leerTexto(texto, lugares);
  const dichas = cabezas.reduce((n, m) => n + Number(m[2]), 0);
  if (!lista.length && (dichas || !cabezas.length)) throw new Error('el correo no tiene el formato esperado');
  return { lista, busquedas: cabezas.map((m) => m[1].trim()) };
}
