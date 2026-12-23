// Lee el texto que se copia del portal de subastas del BOE, o de sus correos de alerta.
// Sin red ni pagina, para poder probarlo aparte.
const plano = (s) => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const recortar = (s, n) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
const ID = /SUB-[A-Z]{2}-\d{4}-\w+/;
export const esDelPortal = (s) => /^SUB-/.test(s.id_oficial ?? '');
const enlaceDe = (id) => `https://subastas.boe.es/detalleSubasta.php?idSub=${id}`;

/** Hora de Madrid a ISO. */
function aIso(a, mes, d, h = 23, min = 59) {
  const utc = Date.UTC(a, mes - 1, d, h, min);
  const alli = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Madrid', dateStyle: 'short', timeStyle: 'short' }).format(utc).replace(' ', 'T');
  return new Date(2 * utc - Date.parse(`${alli}Z`)).toISOString();
}
function fechaDe(v) {
  const iso = v.match(/ISO:\s*(\d{4}-\d\d-\d\dT[\d:]+(?:[+-]\d\d:?\d\d|Z))/)?.[1];
  if (iso && !Number.isNaN(Date.parse(iso))) return new Date(iso).toISOString();
  const m = v.match(/(\d{1,2})[-/](\d{1,2})[-/](\d{4})(?:\D{1,8}(\d{1,2}):(\d\d))?/);
  return m ? aIso(+m[3], +m[2], +m[1], m[4] && +m[4], m[5] && +m[5]) : null;
}
const euros = (v) => { const m = v.match(/(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?\s*(?:€|euros?\b)/i); return m ? Number(`${m[1].replace(/\./g, '')}.${m[2] ?? 0}`) : null; };

// ---------------------------------------------------------------- Numeros escritos con letras
const CIFRAS = { un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19, veinte: 20, veintiun: 21, veintiuno: 21, veintiuna: 21, veintidos: 22, veintitres: 23, veinticuatro: 24, veinticinco: 25, veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29, treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90, cien: 100, ciento: 100, doscient: 200, trescient: 300, cuatrocient: 400, quinient: 500, seiscient: 600, setecient: 700, ochocient: 800, novecient: 900, mil: 1000 };
const PALABRA = `(?:${Object.keys(CIFRAS).sort((a, b) => b.length - a.length).map((k) => (k.endsWith('cient') || k === 'quinient' ? `${k}[oa]s` : k)).join('|')})\\b`;
const LETRAS = `${PALABRA}(?:\\s+(?:y\\s+)?${PALABRA})*`;
const NUMERO = `(\\d{1,3}(?:\\.\\d{3})+(?:,\\d+)?|\\d+(?:[.,]\\d+)?|${LETRAS})`;
export function cantidad(t) {
  if (/^\d/.test(t)) return Number(/^\d{1,3}(?:\.\d{3})+(?:,|$)/.test(t) ? t.replace(/\./g, '').replace(',', '.') : t.replace(',', '.'));
  let total = 0, parcial = 0;
  for (const p of t.split(/\s+/)) {
    if (p === 'y') continue;
    const n = CIFRAS[p] ?? CIFRAS[p.replace(/[oa]s$/, '')];
    if (n === 1000) { total += (parcial || 1) * 1000; parcial = 0; } else parcial += n;
  }
  return total + parcial;
}

/** Superficie, solo si no hay duda: la construida; si no, la util. Nunca la del solar en una vivienda. */
export function superficieDe(texto, clase) {
  const t = plano(texto), vistas = [];
  const r = new RegExp(`(superficie|\\bmide\\b|\\bextension\\b|\\by construida\\b)([^.;,]{0,60}?)\\b${NUMERO}\\s*(?:m2\\b|m²|metros?)(?:\\s*,?\\s*(?:y\\s+|con\\s+)?${NUMERO}[\\s,]*decimetros)?`, 'g');
  for (const m of t.matchAll(r)) {
    const antes = t.slice(Math.max(0, m.index - 30), m.index), valor = cantidad(m[3]) + (m[4] ? cantidad(m[4]) / 100 : 0);
    const suelo = /solar|parcela|terreno|terraza|jardin|garaje/.test(antes + m[2]);
    if (/\blarg|\banch/.test(m[2]) || valor < 2 || (suelo && clase !== 'terreno')) continue;
    vistas.push({ valor, tipo: /construid/.test(m[1] + m[2]) ? 'construida' : /util/.test(m[2]) ? 'util' : '', total: /total/.test(m[2]) });
  }
  const unica = (xs) => (new Set(xs.map((x) => x.valor)).size === 1 ? xs[0].valor : null);
  const construidas = vistas.filter((x) => x.tipo === 'construida');
  if (construidas.length) return unica(construidas) ?? unica(construidas.filter((x) => x.total));
  const utiles = vistas.filter((x) => x.tipo === 'util');
  if (utiles.length) return unica(utiles);
  return clase === 'vivienda' && /\bcasa\b|unifamiliar/.test(t) ? null : unica(vistas);
}

// ---------------------------------------------------------------- Lugares
const suelto = (s) => ` ${plano(s).replace(/[^a-z0-9]+/g, ' ').trim()} `;
let indice, origen;
function pueblos(municipios) {
  if (origen !== municipios) {
    origen = municipios;
    indice = municipios.flatMap(([cod, nombre]) => nombre.split('/').flatMap((n) => {
      const [base, art] = n.split(', ');
      return (art ? [`${art} ${base}`, base] : [base]).map((f) => ({ cod, f: suelto(f), pegado: suelto(f).replace(/ /g, '') }));
    })).sort((a, b) => b.f.length - a.f.length);
  }
  return indice;
}
const TRAS = [/\d{5} /g, / (?:termino(?: municipal)?|terme(?: municipal)?|municipio) (?:de|del) /g, / (?:sit[oa]s?|situad[oa]s?|ubicad[oa]s?|radicad[oa]s?) (?:en|a) (?:el municipio de )?/g, / en (?:termino de )?/g];
export function municipioDe(texto, prov, municipios) {
  const t = suelto(texto), lista = pueblos(municipios).filter((x) => x.cod.startsWith(prov));
  for (const r of TRAS) for (const m of t.matchAll(r)) {
    const resto = ` ${t.slice(m.index + m[0].length)}`;
    // Tras un codigo postal, Hacienda escribe a veces los nombres sin apostrofos.
    const x = lista.find((y) => resto.startsWith(y.f)) ?? (r === TRAS[0] ? lista.find((y) => y.pegado.length > 5 && resto.replace(/ /g, '').startsWith(y.pegado)) : null);
    if (x) return x.cod;
  }
  // "08718 PUEBLO (BARCELONA)" acaba en la provincia, no en el municipio.
  return / \d{5} | rp | registro /.test(t) ? null : lista.find((x) => x.f.length > 5 && t.endsWith(x.f))?.cod ?? null;
}
const provinciaDe = (nombre, provincias) => {
  const n = suelto(nombre);
  return n.trim() ? provincias.find((p) => p.nombre.split('/').some((x) => suelto(x) === n || suelto(x.split(', ').reverse().join(' ')) === n))?.cod ?? null : null;
};

// ---------------------------------------------------------------- Bienes
const CLASES = [['garaje', 'Plaza de aparcamiento', /garaje|aparcament|aparcamiento|park[il]ng/], ['trastero', 'Trastero', /trastero/], ['nave', 'Nave', /\bnave\b/], ['vivienda', 'Vivienda', /vivi?enda|habitatge|\bpiso\b(?! con )|\bcasa\b|chalet|apartamento|\bduplex|\batico\b/], ['local', 'Local', /\blocal\b|oficina/], ['terreno', 'Terreno', /\bsolar(?:es)?\b|terreno|\brustica\b|pieza de tierra|parcela/]];
const claseDe = (t) => CLASES.map(([k, n, r]) => [k, n, t.search(r)]).filter((x) => x[2] >= 0).sort((a, b) => a[2] - b[2])[0] ?? null;
const ES_VEHICULO = /vehiculo|turismo|motocicl|ciclomotor|furgoneta|\bcamion\b|embarcacion|remolque|\bmatricula\b|bastidor/;
const ES_INMUEBLE = /\bfinca\b|\burbana\b|\brustica\b|inmueble|registral|pleno dominio/;

const MARCAS = 'Alfa Romeo|Aprilia|Audi|BMW|Chevrolet|Chrysler|Citro[eë]n|Cupra|Dacia|DAF|Daewoo|Derbi|DFSK|DS|Ducati|Fiat|Ford|Harley[- ]Davidson|Honda|Hyundai|Infiniti|Isuzu|Iveco|Jaguar|Jeep|Kawasaki|Kia|KTM|Kymco|Lancia|Land Rover|Lexus|MAN|Maserati|Mazda|Mercedes(?:[- ]Benz)?|MG|Mini|Mitsubishi|Nissan|Opel|Peugeot|Piaggio|Porsche|Renault|Rover|Saab|Scania|Seat|Skoda|Smart|SsangYong|Subaru|Suzuki|SYM|Tesla|Toyota|Triumph|Vespa|Volkswagen|VW|Volvo|Yamaha';
const SIGLAS = /^(?:BMW|DAF|DFSK|DS|KTM|MAN|MG|SYM)$/i;
const PROPIAS = { mercedes: 'Mercedes-Benz', 'mercedes benz': 'Mercedes-Benz', 'mercedes-benz': 'Mercedes-Benz', vw: 'Volkswagen', citroen: 'Citroën', skoda: 'Škoda', ssangyong: 'SsangYong' };
const capital = (s) => s.toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());
const marcaBonita = (m) => PROPIAS[plano(m)] ?? (SIGLAS.test(m) ? m.toUpperCase() : capital(m));
const modeloBonito = (s) => s.split(' ').map((w) => (/^\p{L}{4,}$/u.test(w) ? capital(w) : w)).join(' ');
// Primera matricula aproximada de cada año. La misma tabla que lectores/analizar_seg_social.mjs.
const SERIES = [['BBB', 2000], ['BDR', 2001], ['BSL', 2002], ['CDV', 2003], ['CVR', 2004], ['DFZ', 2005], ['DVX', 2006], ['FHY', 2007], ['FYY', 2008], ['GKS', 2009], ['GTH', 2010], ['HBP', 2011], ['HJC', 2012], ['HRF', 2013], ['HVN', 2014], ['JCK', 2015], ['JLN', 2016], ['JVZ', 2017], ['KGN', 2018], ['KTB', 2019], ['LBR', 2020], ['LKG', 2021], ['LTK', 2022], ['MBR', 2023], ['MLG', 2024], ['MYB', 2025], ['NKX', 2026]];

function vehiculo(texto) {
  const d = {}, placa = texto.match(/\b(\d{4})\s?-?([B-DF-HJ-NP-TV-Z]{3})\b/);
  const m = texto.match(new RegExp(`(?<![\\p{L}\\d])(${MARCAS})(?![\\p{L}\\d])[\\s,:-]*(?:modelo\\s*:?\\s*)?([^,;()\\n]*)`, 'iu'));
  if (m) {
    d.marca = marcaBonita(m[1]);
    const modelo = m[2].split(/\s+(?=con\b|matr|bastidor|y\b|n[º°ú]|\d{4}\s?[A-Z]{3}\b)|\.\s|\.$/i)[0].trim().replace(new RegExp(`^${m[1]}\\s+`, 'i'), '');
    if (modelo && !/^(?:con|matr|bastidor|y)\b/i.test(modelo)) d.modelo = modeloBonito(modelo.split(/\s+/).slice(0, 5).join(' '));
  }
  if (placa) {
    d.matricula = placa[1] + placa[2];
    if (placa[2] >= 'BBB') Object.assign(d, { anio: SERIES.filter(([s]) => s <= placa[2]).at(-1)[1], anio_estimado: true });
  }
  return d;
}

function parteDe(t) {
  if (/mitad indivisa/.test(t)) return '1/2';
  // El numero entero con sus decimales: "100,00 %" no es "00 %".
  const pct = t.match(/(?<![\d.,])(\d{1,3}(?:[.,]\d+)?) ?% (?:del? |en )?pleno/);
  if (pct) {
    const n = Number(pct[1].replace(',', '.'));
    if (n === 50) return '1/2';
    if (n > 0 && n < 100) return `${pct[1].replace('.', ',')} %`;
  }
  const f = t.match(/\b(\d{1,2})\/(\d{1,3})\b(?=[^.]{0,30}(?:indivis|pleno dominio))/);
  return f && +f[1] < +f[2] ? `${f[1]}/${f[2]}` : null;
}
/** Sin los linderos ni el bastidor: llevan nombres de vecinos y no ayudan a decidir. */
const limpiarDescripcion = (s) => s.replace(/^(?:DESCRIPCI[OÓ]N(?: COMPLETA DEL LOTE| DE LA FINCA HIPOTECADA)?\s*:\s*)/i, '')
  .replace(/\s*[-–.,;y]*\s*\b(?:LINDA(?:NTE|NDO|N)?|Linda(?:nte|ndo|n)?|LIMITA|Limita)\b[\s\S]*$/, '.')
  .replace(/,?\s*(?:y\s+)?(?:n[uú]mero de\s+)?bastidor\s*(?:n[º°.]*)?\s*:?\s*[A-HJ-NPR-Z\d]{11,17}/gi, '').replace(/\.\.+$/, '.').trim();
const VACIA = /^(?:ver detalle en|seg[uú]n consta|vehiculo$|inmueble$|vehículo$)/i;

/** Un lote a partir de su descripcion. `pista` es el tipo que ya se sabe. */
export function loteDeTexto(crudo, { pista = null, prov = null, municipios = [] } = {}) {
  const texto = crudo.replace(/_/g, ' '); // "FR 1270_CASA"
  const t = plano(texto), clase = claseDe(t), detalles = {};
  // "Plaza de garaje para vehículo" es un inmueble; "Turismo depositado en una nave", no.
  const enCoche = t.search(ES_VEHICULO), delInmueble = clase && pista !== 'vehiculo' && clase[2] < enCoche;
  const tipo = /^inmueble$/.test(t.trim()) ? 'inmueble' : enCoche >= 0 && !ES_INMUEBLE.test(t) && !delInmueble ? 'vehiculo' : ES_INMUEBLE.test(t) || (clase && pista !== 'vehiculo') ? 'inmueble' : pista ?? 'sin_clasificar';
  const lote = { tipo, descripcion: VACIA.test(texto.trim()) ? null : recortar(limpiarDescripcion(texto), 1500), detalles };
  if (tipo === 'vehiculo') Object.assign(detalles, vehiculo(texto));
  if (tipo === 'inmueble') {
    if (clase) [detalles.subtipo] = clase;
    const sup = superficieDe(texto, clase?.[0]), ref = texto.match(/\b\d{7}[A-Z]{2}\d{4}[A-Z]\d{4}[A-Z]{2}\b/)?.[0], parte = parteDe(t);
    if (sup) detalles.superficie = sup;
    if (ref) detalles.referencia_catastral = ref;
    if (parte) detalles.parte = parte;
    if (/nuda propiedad/.test(t)) detalles.derecho = 'Nuda propiedad';
    if (prov) Object.assign(lote, { cod_provincia: prov, cod_municipio: municipioDe(texto, prov, municipios) });
  }
  return lote;
}

// ---------------------------------------------------------------- Correo de alerta
const ESTADOS = [['suspendida', /suspend/], ['cancelada', /cancel|anulad/], ['finalizada', /conclu|finaliz/], ['activa', /celebr|proxim|abiert/]];
const estadoDe = (v) => ESTADOS.find(([, r]) => r.test(plano(v)))?.[0] ?? null;

/** Los lotes de una descripcion, con el numero que les da el portal. */
function partesDe(texto) {
  if (!/^Subasta con varios lotes/i.test(texto)) return [[1, texto]];
  const cortes = [];
  // Un "Lote 3:" dentro de una descripcion no cuenta si rompe el orden.
  for (const m of texto.matchAll(/(?:^|\s)Lote (\d{1,6}): /g)) if (+m[1] > (cortes.at(-1)?.n ?? 0)) cortes.push({ n: +m[1], en: m.index, desde: m.index + m[0].length });
  return !cortes.length ? [[1, texto]] : cortes.map((c, i) => [c.n, texto.slice(c.desde, cortes[i + 1]?.en).trim()]);
}

function leerAlerta(texto, lugares) {
  const t = texto.replace(/\s+/g, ' ');
  const cortes = [...t.matchAll(/Mi b[uú]squeda "([^"]*)"/g)].map((m) => ({ en: m.index, nombre: m[1] }));
  const cabezas = [...t.matchAll(/SUBASTA: (SUB-[A-Z]{2}-\d{4}-\w+)/g)];
  // Cada anuncio se lee por separado: si a uno le falta un dato, no se coge el del siguiente.
  return cabezas.map((m, i) => {
    const trozo = t.slice(m.index + m[0].length, cabezas[i + 1]?.index).split(/Ver subasta:|Mi b[uú]squeda "/)[0].replace(/\s\d+\.\s*$/, '');
    const d = trozo.search(/Descripci[oó]n:/), cabeza = d < 0 ? trozo : trozo.slice(0, d), desc = d < 0 ? '' : trozo.slice(d).replace(/^Descripci[oó]n:\s*/, '').trim();
    const nombre = cortes.filter((c) => c.en < m.index).at(-1)?.nombre ?? '', b = plano(nombre);
    const pista = /inmueble/.test(b) ? 'inmueble' : /vehiculo/.test(b) ? 'vehiculo' : /otros bienes|\bmuebles/.test(b) ? 'pertenencia' : null;
    const prov = pista === 'inmueble' ? provinciaDe(nombre.replace(/inmuebles?/i, ''), lugares.provincias) : null;
    return {
      id: m[1], alerta: true, estado: estadoDe(cabeza.match(/Estado:([^[]*?)(?=\[|Fecha prevista|$)/)?.[1]), organismo: null,
      fin: fechaDe((cabeza.match(/Fecha prevista de finalizaci[oó]n:([^\]]*)/)?.[1] ?? '').replace(/ a las /, ' ')),
      lotes: partesDe(desc).map(([numero, x]) => ({ numero, ...loteDeTexto(x, { pista, prov: prov ?? provinciaDelTexto(x, null, lugares), municipios: lugares.municipios }) })),
    };
  });
}

// ---------------------------------------------------------------- Resultados de una busqueda del portal
const organismoDe = (id, linea) => {
  if (!linea || /^SUB-AT/.test(id)) return null;
  const i = linea.lastIndexOf(' - '), quien = i < 0 ? linea : linea.slice(0, i), sitio = i < 0 ? '' : linea.slice(i + 3).trim();
  return recortar(/^juzgado|^tribunal|^seccion|^servicio|^s\.?c\.?/.test(plano(quien)) && sitio ? `Juzgado de ${capital(sitio)}` : quien.trim(), 200);
};
/** Provincia de "REUS", "Lleida" o "Palma de Mallorca", si no hay duda. */
function provinciaDeSitio(sitio, { provincias, municipios }) {
  const directa = provinciaDe(sitio, provincias);
  if (directa || !sitio) return directa;
  const provs = new Set(pueblos(municipios).filter((x) => x.f === suelto(sitio)).map((x) => x.cod.slice(0, 2)));
  return provs.size === 1 ? [...provs][0] : null;
}
/** Provincia de un inmueble: la que dice el texto, o la del organismo si nombra uno de sus municipios. */
function provinciaDelTexto(texto, delOrganismo, { provincias, municipios }) {
  const dichas = new Set([...texto.matchAll(/\(([^()]{3,30})\)|provincia de ([\p{L} ]{3,25})/giu)].map((m) => provinciaDe(m[1] ?? m[2], provincias)).filter(Boolean));
  if (dichas.size) return dichas.size === 1 ? [...dichas][0] : null;
  // "08718 CABRERA": el codigo postal vale si detras va un municipio de esa provincia.
  const postal = [...texto.matchAll(/\b(\d\d)\d{3}\b/g)].map((m) => m[1]).find((c) => provincias.some((p) => p.cod === c) && municipioDe(texto, c, municipios));
  if (postal) return postal;
  return delOrganismo && municipioDe(texto, delOrganismo, municipios) ? delOrganismo : null;
}

/**
 * Provincia probable de un inmueble que no la publica: la del registro de la propiedad que nombra;
 * si no, la del juzgado o ayuntamiento que subasta. Hacienda subasta bienes de toda España: solo vale el texto.
 */
export function provinciaProbable(s, l, lugares) {
  if (l.tipo !== 'inmueble' || l.cod_provincia) return null;
  // El codigo registral unico (14 cifras) empieza por la provincia del registro.
  const cru = (l.descripcion ?? '').match(/(?:CRU|IDUFIR|c[oó]digo registral [uú]nico)\D{0,12}((?:0[1-9]|[1-4]\d|5[0-2])\d{12})(?!\d)/i)?.[1];
  if (cru) return cru.slice(0, 2);
  const casa = suelto(s.organismo).match(/ (?:ayuntamiento|juzgado) (?:de|del) (.+)$/)?.[1], deCasa = casa && new Set(pueblos(lugares.municipios).filter((y) => y.f === ` ${casa}` || (casa.includes('san sebastian') && y.f === ' donostia ')).map((y) => y.cod.slice(0, 2)));
  const suya = l.detalles?.prov_organismo ?? (deCasa?.size === 1 ? [...deCasa][0] : null), t = suelto(l.descripcion ?? ''), dichas = new Set();
  const deHacienda = /^SUB-AT/.test(s.id_oficial ?? '') || /^agencia tributaria/.test(plano(s.organismo));
  const tras = [/ registro de la propiedad (?:(?:n|no|num|numero) ?\d* )?(?:\d+ )?(?:de |del )/g, ...(deHacienda ? [/ (?:vivienda|piso|local|finca|solar|garaje|apartamento|nave) (?:en )?/g] : [])];
  for (const r of tras) for (const m of t.matchAll(r)) {
    const resto = ` ${t.slice(m.index + m[0].length)}`, lista = pueblos(lugares.municipios), x = lista.find((y) => y.f.length > 5 && resto.startsWith(y.f));
    // El mismo nombre en varias provincias solo vale si una es la de quien subasta.
    const provs = x ? [...new Set(lista.filter((y) => y.f === x.f).map((y) => y.cod.slice(0, 2)))] : [];
    if (provs.length === 1) dichas.add(provs[0]); else if (provs.includes(suya)) dichas.add(suya);
  }
  if (dichas.size) return dichas.size === 1 ? [...dichas][0] : null;
  return deHacienda ? null : suya;
}

/** Hasta 500 subastas de una vez. `busqueda` es lo que se eligio en el portal: { pista, prov }. */
function leerResultados(texto, lugares, { pista = null, prov = null } = {}) {
  const cabezas = [...texto.matchAll(/^[ \t]*SUBASTA[ \t]+(SUB-[A-Z]{2}-\d{4}-\w+)([^\n]*)$/gim)];
  return cabezas.flatMap((m, i) => {
    const trozo = texto.slice(m.index + m[0].length, cabezas[i + 1]?.index);
    const e = trozo.match(/Estado:\s*([^[\n]*)(?:\[([^\]]*)\])?/);
    if (!e) return [];
    const id = m[1].toUpperCase(), linea = trozo.slice(0, e.index).split('\n').map((x) => x.trim()).find((x) => x && !/^expediente/i.test(x)) ?? '';
    const desc = trozo.slice(e.index + e[0].length).split(/\n?\s*M[aá]s\s*(?:\.{3}|…)|\(Referencia SUB-/)[0].replace(/\s+/g, ' ').trim();
    const suya = provinciaDeSitio(linea.includes(' - ') ? linea.slice(linea.lastIndexOf(' - ') + 3) : '', lugares);
    return [{
      id, alerta: true, estado: estadoDe(e[1]), organismo: organismoDe(id, linea), fin: /conclusi/i.test(e[2] ?? '') ? fechaDe(e[2].replace(/ a las /, ' ')) : null,
      lotes: partesDe(desc).map(([numero, x]) => {
        const l = loteDeTexto(x, { pista, prov: prov ?? provinciaDelTexto(x, suya, lugares), municipios: lugares.municipios });
        if (suya && !l.cod_provincia) l.detalles.prov_organismo = suya;
        return { numero, ...l };
      }),
    }];
  });
}

/** La misma subasta en dos alertas: se queda lo que sepa cualquiera de las dos. */
function juntarAlertas(a, b) {
  const completar = (x, y) => ({ ...y, ...Object.fromEntries(Object.entries(x).filter(([, v]) => !vacio(v))) });
  const lotes = [...a.lotes];
  for (const l of b.lotes) {
    const i = lotes.findIndex((x) => x.numero === l.numero), x = lotes[i];
    if (!x) lotes.push(l);
    else if (x.tipo === l.tipo || vacio(x.tipo) || vacio(l.tipo)) lotes[i] = { ...completar(x, l), tipo: vacio(x.tipo) ? l.tipo : x.tipo, detalles: completar(x.detalles, l.detalles) };
  }
  return { ...completar(a, b), lotes: lotes.sort((x, y) => x.numero - y.numero) };
}
// ---------------------------------------------------------------- Ficha del portal
const CAMPOS = ['identificador', 'tipo de subasta', 'cuenta expediente', 'fecha de inicio', 'fecha de conclusion', 'cantidad reclamada', 'lotes', 'anuncio boe', 'valor subasta', 'valor de subasta', 'tasacion', 'puja minima', 'tramos entre pujas', 'importe del deposito', 'descripcion', 'idufir', 'referencia catastral', 'direccion', 'codigo postal', 'localidad', 'provincia', 'vivienda habitual', 'situacion posesoria', 'visitable', 'cargas', 'inscripcion registral', 'titulo juridico', 'informacion adicional', 'marca', 'modelo', 'matricula', 'numero de bastidor', 'fecha de matriculacion', 'fecha de adquisicion', 'codigo', 'telefono', 'fax', 'correo electronico', 'superficie', 'kilometros'];
const ETIQUETA = new RegExp(`^(${[...CAMPOS].sort((a, b) => b.length - a.length).join('|')})(?:\\s*:\\s*|\\t\\s*|\\s{2,}|$)`);

/** Pares etiqueta y valor, y las marcas de bien o lote, en el orden en que salen. */
function trocear(texto) {
  const salida = [];
  let abierta = null;
  for (const cruda of texto.split(/\r?\n/)) {
    const linea = cruda.trim();
    if (!linea) continue;
    const p = plano(linea), marca = p.match(/^(?:datos (?:del|relacionados con el) )?(bien|lote)\s+(\d+)\b\s*[-:–]?\s*(.*)$/), e = p.match(ETIQUETA);
    if (marca && linea.length < 120) { salida.push({ [marca[1]]: +marca[2], resto: marca[3] }); abierta = null; } else if (e) {
      // Los acentos no cambian el largo una vez compuestos, asi que el corte vale para el original.
      salida.push(abierta = { campo: e[1], valor: linea.normalize('NFC').slice(e[0].length).trim() });
    } else if (abierta && (!abierta.valor || abierta.campo === 'descripcion')) abierta.valor = `${abierta.valor} ${linea}`.trim();
    else abierta = null;
  }
  return salida;
}

const IMPORTES = { 'valor subasta': 'valor_subasta', 'valor de subasta': 'valor_subasta', tasacion: 'tasacion', 'puja minima': 'puja_minima', 'importe del deposito': 'deposito' };
const DE_UN_BIEN = ['descripcion', 'cargas', 'referencia catastral', 'provincia', 'localidad', 'marca', 'modelo', 'matricula', 'direccion'];
const SIN_LOTE = 'No se sabe de qué lote son los datos. Escribe «Lote 2» en una línea, justo encima de lo que has pegado.';

/** Las fichas de varias subastas pegadas seguidas, cada una con lo suyo: [[id, texto]]. */
function porSubasta(texto) {
  const trozos = new Map();
  let actual = null, antes = '';
  for (const linea of texto.split(/\r?\n/)) {
    const id = linea.match(/^\s*(?:(?:portal de )?subastas?|identificador)?[\s:]*(SUB-[A-Z]{2}-\d{4}-\w+).{0,40}$/i)?.[1].toUpperCase();
    if (id && id !== actual) {
      actual = id;
      trozos.set(id, `${trozos.get(id) ?? ''}\n${antes}`);
      antes = '';
    }
    if (actual) trozos.set(actual, `${trozos.get(actual)}\n${linea}`); else antes += `${linea}\n`;
  }
  return trozos.size ? [...trozos] : [[texto.match(ID)?.[0] ?? null, texto]];
}

function leerFicha(id, texto, { provincias, municipios }) {
  const s = { id, inicio: null, fin: null, organismo: null, lotes: [] }, avisos = [];
  const cosas = trocear(texto), esDato = (c) => c.bien || IMPORTES[c.campo] || DE_UN_BIEN.includes(c.campo);
  // "Lote 1, Lote 2, Lote 3" seguidos son el menu: por si solos no dicen cual se esta viendo.
  for (let i = 0; i < cosas.length; i++) if (cosas[i].lote) {
    let j = i, k = i - 1;
    while (cosas[j + 1]?.lote === cosas[j].lote + 1) j++;
    if (j === i) continue;
    while (k >= 0 && !cosas[k].lote && !esDato(cosas[k])) k--;
    const dicho = cosas[j + 1]?.lote ? null : cosas[k]?.lote; // el que se ha escrito encima de lo pegado
    if (!cosas[j + 1]?.lote && !dicho) avisos.push(SIN_LOTE);
    cosas.splice(i, j - i + 1, ...(cosas[j + 1]?.lote ? [] : [dicho ? { lote: dicho } : { dudoso: true }]));
    i--;
  }
  let numero = 1, bien = 0, autoridad = false, dudoso = false, varios = false, general = true, sinUsar = false;
  const lote = () => { sinUsar = false; let l = s.lotes.find((x) => x.numero === numero); if (!l) s.lotes.push(l = { numero, bienes: [], v: {} }); return l; };
  const tipoDicho = (r) => (/inmueble/.test(r) ? 'inmueble' : /vehiculo|embarcacion|aeronave/.test(r) ? 'vehiculo' : /mueble|joya|otros|derecho/.test(r) ? 'pertenencia' : null);
  for (const x of cosas) {
    if (x.dudoso) { dudoso = true; continue; }
    if (x.lote) { numero = x.lote; bien = 0; autoridad = dudoso = general = false; sinUsar = true; continue; }
    const suelto = varios && general; // con varios lotes, lo general no es de ninguno
    if (x.bien) { bien = x.bien; autoridad = false; if (suelto) avisos.push(SIN_LOTE); else if (!dudoso) lote().bienes[bien - 1] ??= { tipo: tipoDicho(x.resto), clase: claseDe(x.resto)?.[0] ?? null }; continue; }
    const { campo: k, valor: v } = x;
    if (k === 'identificador') { autoridad = false; bien = 0; if (!sinUsar) { numero = 1; general = true; } } else if (k === 'codigo') autoridad = true;
    else if (k === 'fecha de inicio') s.inicio = fechaDe(v);
    else if (k === 'fecha de conclusion') s.fin = fechaDe(v);
    else if (k === 'lotes') varios = Number(v.match(/^\d+/)?.[0] ?? 0) > 1;
    else if (autoridad) { if (k === 'descripcion' && v) s.organismo = v; } else if (!dudoso && !suelto && v) {
      if (IMPORTES[k]) { const n = euros(v), l = lote(); if (n != null) l.v[IMPORTES[k]] = n; } else if (bien || DE_UN_BIEN.includes(k)) (lote().bienes[Math.max(0, bien - 1)] ??= {})[k] ??= v;
    }
  }
  s.lotes = s.lotes.filter((l) => Object.keys(l.v).length || l.bienes.length).map(({ numero: n, bienes, v }) => {
    const todos = bienes.filter(Boolean), [b = {}] = todos, dichoDe = (y, k) => (y[k] && !/^(?:no consta|sin |-)/i.test(y[k]) ? y[k] : null), dicho = (k) => dichoDe(b, k);
    const prov = provinciaDe(dicho('provincia'), provincias), textos = bienes.filter(Boolean).map((x) => x.descripcion).filter(Boolean);
    if (!bienes.length) return { numero: n, ...v, detalles: {} };
    const l = loteDeTexto(textos.join(' / '), { pista: b.tipo ?? null, prov, municipios }), d = l.detalles;
    if (b.tipo) l.tipo = b.tipo;
    if (l.tipo === 'inmueble' && prov) Object.assign(l, { cod_provincia: prov, cod_municipio: (dicho('localidad') && municipioDe(`en ${dicho('localidad')}`, prov, municipios)) || municipioDe(textos.join(' '), prov, municipios) });
    if (l.tipo === 'inmueble' && b.clase) d.subtipo = b.clase;
    // Las cargas son las de todos los bienes. Si alguno no las dice, no se puede afirmar que no haya.
    const cargas = todos.map((y) => euros(y.cargas ?? '')), suma = cargas.reduce((n, c) => n + (c ?? 0), 0);
    if (!cargas.includes(null)) Object.assign(d, { cargas: suma, cargas_minimo: false });
    else if (suma) Object.assign(d, { cargas: suma, cargas_minimo: true });
    for (const [de, a] of [['situacion posesoria', 'posesion'], ['visitable', 'visitable'], ['vivienda habitual', 'vivienda_habitual']]) {
      const xs = [...new Set(todos.map((y) => dichoDe(y, de) ?? 'No consta'))];
      if (xs.some((y) => y !== 'No consta')) d[a] = xs.length === 1 ? xs[0] : todos.map((y, i) => `Bien ${i + 1}: ${dichoDe(y, de) ?? 'no consta'}`).join('. ');
    }
    for (const [de, a] of [['referencia catastral', 'referencia_catastral'], ['direccion', 'direccion'], ['codigo postal', 'codigo_postal'], ['matricula', 'matricula']]) if (dicho(de)) d[a] = dicho(de);
    if (dicho('marca')) d.marca = marcaBonita(dicho('marca'));
    if (dicho('modelo')) d.modelo = modeloBonito(dicho('modelo'));
    const anio = dicho('fecha de matriculacion')?.match(/\b(19|20)\d\d\b/)?.[0];
    if (anio) { d.anio = +anio; delete d.anio_estimado; }
    return { ...l, numero: n, ...v, descripcion: l.descripcion || null };
  });
  return { lista: s.lotes.length || s.inicio || s.fin || s.organismo ? [s] : [], avisos };
}

/** Lo que se entiende de un texto pegado: { lista, avisos }. */
export function leerTexto(texto, lugares, busqueda) {
  const alertas = [...leerAlerta(texto, lugares), ...leerResultados(texto.replace(/\r/g, ''), lugares, busqueda)];
  if (alertas.length) {
    const m = new Map();
    for (const s of alertas) m.set(s.id, m.has(s.id) ? juntarAlertas(m.get(s.id), s) : s);
    return { lista: [...m.values()], avisos: [] };
  }
  const fichas = porSubasta(texto).map(([id, x]) => leerFicha(id, x, lugares));
  return { lista: fichas.flatMap((f) => f.lista), avisos: [...new Set(fichas.flatMap((f) => f.avisos))] };
}
// ---------------------------------------------------------------- Juntar con lo guardado
const vacio = (v) => v == null || v === '' || v === 'sin_clasificar';
function tituloDe({ lotes }, municipios) {
  const nombre = (l) => {
    const d = l.detalles ?? {};
    if (l.tipo === 'vehiculo') return [d.marca, d.modelo].filter(Boolean).join(' ') || 'Vehículo';
    if (l.tipo !== 'inmueble') return l.descripcion ? recortar(l.descripcion, 90) : null;
    const pueblo = municipios.find(([c]) => c === l.cod_municipio)?.[1].split('/')[0], [b, art] = pueblo?.split(', ') ?? [];
    const lugar = pueblo && (art ? (art.endsWith("'") ? art + b : `${art} ${b}`) : b);
    return `${CLASES.find(([k]) => k === d.subtipo)?.[1] ?? 'Inmueble'}${lugar ? ` en ${lugar}` : ''}`;
  };
  const primero = nombre(lotes[0]);
  return primero && lotes.length > 1 ? `${primero} y ${lotes.length - 1} ${lotes.length === 2 ? 'lote' : 'lotes'} más` : primero;
}

/** La subasta lista para guardar. La ficha oficial manda; una alerta solo rellena huecos. */
export function combinar(previa, leido, municipios) {
  const pisa = !leido.alerta, junta = (a, b) => (vacio(b) ? a ?? null : vacio(a) || pisa ? b : a);
  const viejos = [...(previa?.lotes ?? [])].sort((a, b) => a.numero - b.numero), base = viejos.length === 1 && viejos[0].tipo === 'sin_clasificar' ? viejos[0] : null;
  const numeros = [...new Set([...viejos.map((l) => l.numero), ...leido.lotes.map((l) => l.numero)])].sort((a, b) => a - b);
  const lotes = numeros.map((n) => {
    const v = viejos.find((l) => l.numero === n) ?? (base && { detalles: base.detalles }) ?? {}, x = leido.lotes.find((l) => l.numero === n) ?? {};
    const l = Object.fromEntries(['tipo', 'descripcion', 'cod_provincia', 'cod_municipio', 'valor_subasta', 'tasacion', 'puja_minima', 'deposito'].map((k) => [k, junta(v[k], x[k])]));
    // Un municipio de otra provincia no vale.
    if (l.cod_municipio && l.cod_municipio.slice(0, 2) !== l.cod_provincia) l.cod_municipio = null;
    const detalles = { ...v.detalles };
    for (const [k, valor] of Object.entries(x.detalles ?? {})) detalles[k] = junta(detalles[k], valor);
    if (x.detalles?.anio && detalles.anio === x.detalles.anio && !x.detalles.anio_estimado) delete detalles.anio_estimado;
    return { ...l, numero: n, tipo: l.tipo ?? 'sin_clasificar', detalles };
  });
  if (!lotes.length) lotes.push({ numero: 1, tipo: 'sin_clasificar', descripcion: null, detalles: {} });
  // El titulo que puso esta misma lectura se puede mejorar; el escrito a mano, no.
  const generico = !previa || /^Subasta (?:judicial )?SUB-/.test(previa.titulo) || (viejos.length > 0 && previa.titulo === recortar(tituloDe({ lotes: viejos }, municipios) ?? '', 300));
  return {
    id_oficial: previa?.id_oficial ?? leido.id, fuente: previa?.fuente ?? 'boe_alertas', publicada: previa?.publicada ?? null, enlace_boe: previa?.enlace_boe ?? null, celebracion: previa?.celebracion ?? null,
    titulo: recortar((generico && tituloDe({ lotes }, municipios)) || previa?.titulo || `Subasta ${leido.id}`, 300),
    organismo: previa?.organismo && !pisa ? previa.organismo : leido.organismo ?? previa?.organismo ?? (/^SUB-AT/.test(leido.id) ? 'Agencia Tributaria' : null),
    estado: leido.estado ?? previa?.estado ?? 'activa', enlace: previa?.enlace ?? enlaceDe(leido.id), inicio: junta(previa?.inicio, leido.inicio), fin: junta(previa?.fin, leido.fin), lotes,
  };
}
