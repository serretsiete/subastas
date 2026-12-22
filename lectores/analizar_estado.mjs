// Bienes decomisados (Plan Nacional sobre Drogas) y subastas de Aduanas. Sin red.
import { fechaMadrid, MESES } from './analizar.mjs';
import { limpiar } from './analizar_seg_social.mjs';
import { VEHICULO } from './analizar_placsp.mjs';
import { municipioExacto } from './lugares.mjs';

const mes = (s) => MESES.indexOf(s.toLowerCase()) + 1;
const M = MESES.join('|');
const enlacesDe = (html, base) => [...html.matchAll(/<a\s[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => {
  try { return { url: new URL(m[1].replace(/&amp;/g, '&'), base).href, titulo: limpiar(m[2]) }; } catch { return null; }
}).filter(Boolean);
const reciente = (titulo, ahora) => { const a = titulo.match(/\b(20\d\d)\b/)?.[1]; return !!a && Number(a) >= new Date(ahora).getUTCFullYear() - 1; };
const unicos = (xs) => [...new Map(xs.map((x) => [x.url, x])).values()];

// ---------------------------------------------------------------- Bienes decomisados
export const paginasDecomisos = (html, base, ahora = Date.now()) => unicos(enlacesDe(html, base)
  .filter((e) => e.url.startsWith('https://pnsd.sanidad.gob.es/') && e.url.endsWith('.htm') && /veh[ií]cul|embarcaci|\bmoto/i.test(e.titulo) && reciente(e.titulo, ahora)));

/** Cada enlace a una subasta concreta es una subasta; las fechas van antes o despues. */
export function leerDecomisos(html, { municipios, provincias }, ahora = Date.now()) {
  const cuerpo = html.slice(Math.max(0, html.indexOf('id="contenido"')));
  const titulo = limpiar(cuerpo.match(/<h2[^>]*>([\s\S]*?)<\/h2>/)?.[1] ?? '');
  const anio = Number(titulo.match(/\b(20\d\d)\b/)?.[1]);
  if (!anio) throw new Error('la página de decomisos no tiene el formato esperado');
  const lineas = cuerpo
    .replace(/<a\s[^>]*href="(https:\/\/www\.escrapalia\.com\/es\/(?:evento|lote)\/[^"]+)"[\s\S]*?<\/a>/g, ' @@$1@@ ')
    .split(/<\/?(?:p|li|ul|div|h\d|br)\b[^>]*>/).map(limpiar).filter(Boolean);
  const fechas = (t) => {
    const m = t.match(new RegExp(`(\\d{1,2})(?:\\s+de\\s+(${M}))?(?:\\s+de\\s+(\\d{4}))?\\D{1,60}?(\\d{1,2})\\s+de\\s+(${M})(?:\\s+de\\s+(\\d{4}))?`, 'i'));
    if (!m) return null;
    const m1 = mes(m[2] ?? m[5]), m2 = mes(m[5]), a2 = Number(m[6] ?? (m[3] ? +m[3] + (m2 < m1) : anio + (m2 < m1))), a1 = Number(m[3] ?? a2 - (m2 < m1));
    // Solo dan el dia; las que se han visto cierran a partir del mediodia.
    return { inicio: fechaMadrid(a1, m1, +m[1], 0, 0), fin: fechaMadrid(a2, m2, +m[4], 12, 0) };
  };
  const salida = new Map();
  let evento = null, terminado = false, anterior = '';
  lineas.forEach((l, i) => {
    if (/^evento\s+\d+/i.test(l)) { terminado = /finalizad/i.test(l); evento = null; anterior = ''; return; }
    const url = l.match(/@@(.+?)@@/)?.[1];
    if (!url) { const f = fechas(l); if (f) evento = f; else anterior = l; return; }
    if (terminado || /finalizad/i.test(l + anterior)) return;
    let f = null;
    for (let j = i + 1; j < lineas.length && !/@@|^evento\s+\d+/i.test(lineas[j]) && !f; j++) f = fechas(lineas[j]);
    f ??= evento;
    if (!f || Date.parse(f.fin) < ahora) return;
    const slug = url.split('/').pop(), barco = /embarcaci/i.test(titulo);
    const antes = l.split('@@')[0].replace(/[\s–:-]+$/, '').trim();
    const deSlug = slug.match(/ubicad[oa]s?-en-(.+?)(?:-\d{9,})?$/)?.[1].replace(/-/g, ' ');
    const cods = provincias.map((p) => p.cod);
    const cod = [antes, deSlug, deSlug?.split(' ').slice(0, -1).join(' ')].map((x) => (x ? municipioExacto(x, municipios, cods) : null)).find(Boolean) ?? null;
    const lugar = cod && municipios.find(([c]) => c === cod)[1].split('/')[0].split(', ').reverse().join(' ');
    const nombre = !antes && anterior.length > 8 ? anterior.replace(/\.$/, '') : `${barco ? 'Embarcaciones decomisadas' : 'Vehículos decomisados'}${lugar || antes ? ` en ${lugar ?? antes}` : ''}`;
    salida.set(url, {
      id_oficial: `FBD-${slug}`, fuente: 'decomisos', organismo: 'Fondo de Bienes Decomisados (Plan Nacional sobre Drogas)', titulo: nombre.slice(0, 220),
      inicio: f.inicio, fin: f.fin, enlace: url,
      lotes: [{ tipo: 'vehiculo', cod_provincia: cod?.slice(0, 2) ?? null, cod_municipio: cod, detalles: barco ? { subtipo: 'barco' } : {},
        descripcion: `${titulo}. Bienes intervenidos en operaciones contra el narcotráfico. El anuncio oficial solo da el día de cierre: la hora es aproximada, y los lotes, las fotos y las pujas están en la web de la subasta.` }],
    });
  });
  return [...salida.values()];
}

// ---------------------------------------------------------------- Aduanas
export const paginasAduanas = (html, base, ahora = Date.now()) => unicos(enlacesDe(html, base)
  .filter((e) => e.url.includes('/otras-subastas/') && e.url.endsWith('.html') && /subasta/i.test(e.titulo) && reciente(e.titulo, ahora)));

const SEDES = [[/vasco/i, '48'], [/galicia/i, '15'], [/farga/i, '25'], [/catalu/i, '08'], [/valencia/i, '46'], [/andaluc/i, '29'], [/madrid/i, '28'], [/canarias/i, '35'], [/balear/i, '07'], [/murcia/i, '30'], [/arag/i, '50']];

export function leerAduana(html, { url, titulo }, { provincias }, ahora = Date.now()) {
  const t = limpiar(html.replace(/<(script|style|nav|header|footer)\b[\s\S]*?<\/\1>/g, ' '));
  const directa = /adjudicaci/i.test(titulo);
  const hasta = t.match(new RegExp(`hasta\\s+las\\s+(\\d{1,2})(?:[:.](\\d\\d))?\\s*(?:horas|h\\.?)?\\s*(?:de la \\p{L}+\\s+)?del\\s+(?:d[ií]a\\s+)?(\\d{1,2}) de (${M}) de (\\d{4})`, 'iu'));
  const acto = !directa && t.match(new RegExp(`(\\d{1,2}) de (${M})(?: de)? (\\d{4})\\s*,?\\s*a\\s+las\\s+(\\d{1,2})(?:[:.](\\d\\d))?`, 'i'));
  const fin = hasta ? fechaMadrid(+hasta[5], mes(hasta[4]), +hasta[3], +hasta[1], +(hasta[2] ?? 0)) : null;
  const celebracion = acto ? fechaMadrid(+acto[3], mes(acto[2]), +acto[1], +acto[4], +(acto[5] ?? 0)) : null;
  if (!fin && !celebracion) return null;
  if (Math.max(...[fin, celebracion].filter(Boolean).map((x) => Date.parse(x))) < ahora) return null;
  const cp = t.match(/\b(\d{5})\s+\p{Lu}{4}/u)?.[1].slice(0, 2);
  const prov = provincias.some((p) => p.cod === cp) ? cp : SEDES.find(([r]) => r.test(titulo))?.[1] ?? null;
  const documentos = unicos(enlacesDe(html, url).filter((e) => /\.pdf$/i.test(e.url)).map((e) => {
    const archivo = decodeURIComponent(e.url.split('/').pop());
    const nombre = /fot/i.test(archivo) ? 'Fotos de los lotes' : /anexo[\s_-]*i(?![iv])|lotes/i.test(archivo) && !/adjudicad/i.test(archivo) ? 'Lista de lotes' : null;
    return nombre && { nombre, url: e.url };
  }).filter(Boolean));
  return {
    id_oficial: `ADUANA-${url.split('/').pop().replace('.html', '')}`, fuente: 'aduanas', organismo: 'Agencia Tributaria · Aduanas', titulo: titulo.slice(0, 220),
    fin, celebracion: celebracion, enlace: url,
    lotes: [{ tipo: directa || VEHICULO.test(t) ? 'vehiculo' : 'pertenencia', cod_provincia: prov, cod_municipio: null, detalles: documentos.length ? { documentos } : {},
      descripcion: 'Bienes intervenidos en aduanas, repartidos en lotes: suele haber vehículos y también otra mercancía. Los precios y los depósitos están en la lista de lotes.' }],
  };
}
