// Convierte las paginas de bienes embargados de la Seguridad Social en subastas.
// Sin red, para poder probarlo aparte.
import { fechaMadrid, interesa, PROVINCIAS_CATALUNYA } from './analizar.mjs';
import { municipioExacto, municipioTras } from './lugares.mjs';

const ENTIDADES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', euro: '€', ordm: 'º', ordf: 'ª', aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', ntilde: 'ñ', uuml: 'ü', ccedil: 'ç', agrave: 'à', egrave: 'è', ograve: 'ò', middot: '·', ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’', ndash: '–', mdash: '—', laquo: '«', raquo: '»', iquest: '¿', iexcl: '¡', hellip: '…' };
export const limpiar =(s) => s.replace(/<[^>]+>/g, ' ')
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
  .replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&([a-z]+);/gi, (t, n) => { const v = ENTIDADES[n.toLowerCase()]; return v ? (n[0] !== n[0].toLowerCase() ? v.toUpperCase() : v) : t; })
  .replace(/\s+/g, ' ').trim();
const plano = (s) => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const importe = (s) => { const m = String(s ?? '').match(/\d[\d.]*(?:,\d+)?/); return m ? Number(m[0].replace(/\./g, '').replace(',', '.')) : null; };

export function leerLista(html) {
  const total = html.match(/de un total de\s*(?:<[^>]+>)?\s*(\d+)/)?.[1];
  if (total == null) throw new Error('la lista no tiene el formato esperado');
  const filas = [...html.matchAll(/<a href="[^"]*opcion=13&amp;EMB_ID=(\d+)[^"]*"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => ({ id: m[1], titulo: limpiar(m[2]) }));
  return { total: Number(total), filas };
}

/** La provincia de la lista es la que subasta; la finca puede estar en otra. */
export function mereceFicha({ titulo }, { municipios }) {
  const pueblo = titulo.match(/\(([^()]+)\)\s*$/)?.[1];
  return !pueblo || !!municipioExacto(pueblo, municipios, PROVINCIAS_CATALUNYA);
}

export function leerFicha(html) {
  const titulo = html.match(/<h3 class="datos">([\s\S]*?)<\/h3>/)?.[1];
  if (!titulo) throw new Error('la ficha no tiene el formato esperado');
  const campos = {};
  for (const m of html.matchAll(/<dt>\s*<strong>([\s\S]*?)<\/strong>\s*<\/dt>\s*<dd>([\s\S]*?)<\/dd>/g)) campos[plano(limpiar(m[1])).replace(/:$/, '')] ??= limpiar(m[2]);
  return { titulo: limpiar(titulo), campos };
}

// ---------------------------------------------------------------- Texto
const MINUSCULAS = new Set(['de', 'del', 'la', 'las', 'los', 'les', 'el', 'els', 'i', 'y', 'en', 'dels', 'con']);
const capital = (w) => w.toLowerCase().replace(/^\p{L}/u, (c) => c.toUpperCase());
const nombrePropio = (s) => s.split(' ').map((w, i) => (i && MINUSCULAS.has(w.toLowerCase()) ? w.toLowerCase() : /\d/.test(w) ? w : capital(w))).join(' ');

/** Pasa a minusculas los textos escritos enteros en mayusculas. */
export function frase(s) {
  const l = s.replace(/[^\p{L}]/gu, '');
  if (!l || l.replace(/[^\p{Lu}]/gu, '').length < l.length * 0.6) return s;
  return s.toLowerCase().replace(/(^|[.!?]\s+)(\p{L})/gu, (_, a, b) => a + b.toUpperCase()).replace(/\b(itv|gps|led|abs|cru|vpo|tdi|hdi|cdi)\b/g, (x) => x.toUpperCase());
}

/** Quita el nombre de la persona embargada, que a veces va dentro de la descripcion. */
export const sinDeudor = (s) => s.replace(/\bDEUDOR(?:A|ES|AS)?\b\s*:?[\s\S]*?(?=\b(?:LOTE|N[UÚ]MERO DE LOTE|PRIMERA SUBASTA|SEGUNDA SUBASTA|TERCERA SUBASTA|BIEN|MARCA|VEH[IÍ]CULO|FINCA|URBANA|R[UÚ]STICA)\b|$)/gi, '').trim();

const recortar = (s, n) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

// ---------------------------------------------------------------- Vehiculos
const MARCAS = { mercedes: 'Mercedes-Benz', 'mercedes-benz': 'Mercedes-Benz', bmw: 'BMW', 's.y.m': 'SYM', sym: 'SYM', kia: 'Kia', volkswagen: 'Volkswagen', vw: 'Volkswagen', citroen: 'Citroën', skoda: 'Škoda', 'jaguar land rover limit': 'Land Rover', mg: 'MG', ktm: 'KTM', man: 'MAN', daf: 'DAF', gmc: 'GMC' };
const modeloBonito = (s) => s.split(' ').map((w) => (/^\p{L}{4,}$/u.test(w) ? capital(w) : w)).join(' ');

export function marcaModelo(marca, modelo) {
  let a = String(marca ?? '').trim(), b = String(modelo ?? '').trim();
  if (/^n\/?a$|^-$|^desconocid/i.test(b)) b = '';
  b = b.replace(/^modelo\s+/i, '');
  if (a && b.toLowerCase().startsWith(a.toLowerCase())) b = b.slice(a.length).trim();
  const conocida = b.match(/^(renault|citroen|peugeot|ford|fiat|opel|nissan|iveco|toyota|seat)\s+/i);
  if (conocida) { a = conocida[1]; b = b.slice(conocida[0].length); } // "ERKE RENAULT KANGOO"
  return { marca: a ? MARCAS[a.toLowerCase()] ?? nombrePropio(a) : null, modelo: b ? modeloBonito(b) : null };
}

// Primera matricula aproximada de cada año, para estimar la antiguedad.
const SERIES = [['BBB', 2000], ['BDR', 2001], ['BSL', 2002], ['CDV', 2003], ['CVR', 2004], ['DFZ', 2005], ['DVX', 2006], ['FHY', 2007], ['FYY', 2008], ['GKS', 2009], ['GTH', 2010], ['HBP', 2011], ['HJC', 2012], ['HRF', 2013], ['HVN', 2014], ['JCK', 2015], ['JLN', 2016], ['JVZ', 2017], ['KGN', 2018], ['KTB', 2019], ['LBR', 2020], ['LKG', 2021], ['LTK', 2022], ['MBR', 2023], ['MLG', 2024], ['MYB', 2025], ['NKX', 2026]];
export function anioMatricula(m) {
  const l = String(m ?? '').toUpperCase().match(/^\d{4}\s*-?\s*([B-DF-HJ-NP-TV-Z]{3})$/)?.[1];
  return l && l >= 'BBB' ? SERIES.filter(([s]) => s <= l).at(-1)[1] : null;
}

function detallesVehiculo(c, texto) {
  const t = plano(texto), d = {};
  const { marca, modelo } = marcaModelo(c.marca, c.modelo);
  if (marca) d.marca = marca;
  if (modelo) d.modelo = modelo;
  const placa = c.matricula?.match(/\b(?:\d{4}\s?[A-Z]{3}|[A-Z]{1,2}\s?\d{4}\s?[A-Z]{1,3})\b/)?.[0];
  if (placa) d.matricula = placa;
  const f = t.match(/matriculacion[:\s]*(?:el\s+)?\d{1,2}[-/.]\d{1,2}[-/.](\d{4})/) ?? t.match(/\b(?:ano|matriculado en|matriculacion)[:\s]*((?:19|20)\d\d)\b/);
  if (f) d.anio = Number(f[1]);
  else {
    // Un turismo "CDI" con matricula reciente es importado: su año no sale de la placa.
    const a = anioMatricula(placa);
    if (a && !(a > 2015 && /^[a-z]\s?\d{3}\s?cdi/.test(plano(modelo)))) { d.anio = a; d.anio_estimado = true; }
  }
  const km = t.match(/\bkm\.?s?\.?\s*:\s*(\d[\d.,]*\d)/) ?? t.match(/(\d[\d.,]*\d)\s*(?:km\b|kms\b|kilometros)/);
  const recorrido = km && Number(km[1].replace(/,\d{1,2}$/, '').replace(/[.,]/g, ''));
  if (recorrido && recorrido < 2_000_000) d.kilometros = recorrido;
  const comb = [['GLP', /\bglp\b/], ['Híbrido', /hibrid/], ['Eléctrico', /combustible\s*:?\s*electric|\bvehiculo electrico|\bturismo electrico/], ['Diésel', /diesel|gasoil|gasoleo|\b(?:tdi|hdi|cdi|dci|cdti|tdci)\b/], ['Gasolina', /gasolina/]].find(([, r]) => r.test(t) || (r.test(plano(c.modelo)) && r.source.includes('tdi')));
  if (comb) d.combustible = comb[0];
  // "LLAVES SI", "LLAVE: SI", "NO TIENE LLAVE NI DOCUMENTACION", "LA URE NO DISPONE DE LLAVES".
  const tiene = (cosa) => {
    const directo = t.match(new RegExp(`\\b${cosa}\\s*:?\\s*(si|no)\\b`));
    if (directo) return directo[1] === 'si' ? 'Sí' : 'No';
    if (new RegExp(`(?:no|sin)\\s+(?:tiene|dispone de|se dispone de)?[^.]{0,25}\\b${cosa}`).test(t)) return 'No';
    return new RegExp(`(?:tiene|con|dispone de)\\s+[^.]{0,20}\\b${cosa}`).test(t) ? 'Sí' : null;
  };
  const llaves = tiene('llaves?'), papeles = tiene('documentacion');
  if (llaves) d.llaves = llaves;
  if (papeles) d.documentacion = papeles;
  return d;
}

// ---------------------------------------------------------------- Inmuebles
const CLASES = [['garaje', 'Plaza de aparcamiento', /garaje|aparcamiento|parking|parquin/], ['trastero', 'Trastero', /tras?r?tero/], ['nave', 'Nave', /\bnave\b/], ['vivienda', 'Vivienda', /vivienda|\bpiso\b|\bcasa\b|chalet|apartamento|bungalow|\bduplex/], ['local', 'Local', /\blocal\b|oficina|almacen/], ['terreno', 'Terreno', /\bsolar\b|terreno|parcela|\brustica\b/]];
const VIAS = { CL: 'Calle', AV: 'Avenida', PZ: 'Plaza', PL: 'Plaza', PS: 'Paseo', PA: 'Paseo', CR: 'Carretera', RB: 'Rambla', CM: 'Camino', UR: 'Urbanización', PG: 'Polígono', TR: 'Travesía', PJ: 'Pasaje', RD: 'Ronda' };

function referencia(texto) {
  const directa = texto.match(/\b\d{7}[A-Z]{2}\d{4}[A-Z]\d{4}[A-Z]{2}\b/);
  if (directa) return directa[0];
  const tras = texto.match(/CATAST\w*\s*:?\s*(?:N[º°.]*\s*)?([\dA-Z][\dA-Z\s-]{12,40})/i)?.[1].replace(/[\s-]/g, '').toUpperCase();
  return tras?.match(/^\d{7}[A-Z]{2}\d{4}[A-Z](?:\d{4}[A-Z]{2})?/)?.[0] ?? null;
}

function parte(t) {
  const m = t.match(/\b(\d{1,2})\s*\/\s*(\d{1,3})\b(?=[^.]{0,30}(?:indivis|pleno|plena|nuda|p\.i|propiedad))/) ?? t.match(/(?:propiedad|dominio)\s+(\d{1,2})\s*\/\s*(\d{1,3})\b/);
  if (m && +m[1] < +m[2]) return `${m[1]}/${m[2]}`;
  const pct = t.match(/\b(\d{1,2}(?:,\d+)?)\s*%(?=[^.]{0,30}(?:indivis|pleno|plena|nuda|propiedad))/);
  if (pct) return pct[1] === '50' ? '1/2' : pct[1] === '25' ? '1/4' : `${pct[1]} %`;
  return /mitad indivis/.test(t) ? '1/2' : /cuarta parte indivis/.test(t) ? '1/4' : /tercera parte indivis/.test(t) ? '1/3' : null;
}

function inmueble(c, titulo, texto, { municipios }) {
  const breve = plano(c['descripcion general del bien']), t = `${breve} ${plano(texto)}`;
  const [clase, nombre] = CLASES.map(([k, n, r]) => [k, n, t.search(r)]).filter((x) => x[2] >= 0).sort((a, b) => a[2] - b[2])[0] ?? ['otro', 'Inmueble'];
  const lugar = c.localizacion?.match(/^(.*?)\s*\((\d{5})?\)\s*(.*)$/);
  const cp = lugar?.[2] ?? null;
  const oficina = c.expediente?.slice(0, 2);
  const provincia = cp?.slice(0, 2) ?? oficina ?? null;
  const cod = provincia && (municipioTras(texto, /t[eé]rmi?ni?o(?: municipal)? de\s+/gi, municipios, provincia)
    ?? (lugar?.[3] ? municipioExacto(lugar[3], municipios, [provincia]) : null)
    ?? municipioTras(`${c['descripcion general del bien'] ?? ''}. ${texto}`, /\b(?:en|de|municipio:?|parking n[ºo°.]*\s*\d+|trastero n[ºo°.]*\s*\d+)\s+/gi, municipios, provincia));
  const d = { subtipo: clase };
  const ref = referencia(texto);
  if (ref) d.referencia_catastral = ref;
  const sups = [...plano(texto).matchAll(/(\d[\d.]*(?:,\d+)?)\s*(?:m2\b|m²|metros cuadrados|mts2)/g)].map((m) => importe(m[1])).filter((x) => x > 1);
  if (new Set(sups).size === 1) d.superficie = sups[0];
  const quota = parte(breve) ?? parte(plano(texto).slice(0, 400));
  if (quota) d.parte = quota;
  if (/nuda propiedad/.test(t)) d.derecho = 'Nuda propiedad';
  else if (/usufructo/.test(breve)) d.derecho = 'Usufructo';
  if (lugar?.[1]) {
    const via = lugar[1].match(/^([A-Z]{2})\s+(.*)$/);
    d.direccion = via && VIAS[via[1]] ? `${VIAS[via[1]]} ${nombrePropio(via[2])}` : nombrePropio(lugar[1]);
    d.direccion = d.direccion.replace(/\s+de$/, '');
    if (cp) d.codigo_postal = cp;
  }
  const pueblo = cod && municipios.find(([x]) => x === cod)[1].split('/')[0];
  return { nombre, provincia, cod, pueblo, detalles: d };
}

// ---------------------------------------------------------------- Subastas
const numeroLote = (c) => c.lote?.match(/N[uú]mero\s+(\d+)/i)?.[1] ?? '1';
const enComposicion = (c) => /composici/i.test(plano(c.lote));

const WEB = 'https://w6.seg-social.es/subastas/SubaSeControladorInter';
/** La ficha exacta. La web oficial pide haber buscado antes: de eso se ocupa web/js/oficial.js. */
const enlaceExacto = (id) => (id ? `${WEB}?opcion=13&EMB_ID=${id}&opcion2=1&tipoOperacion=0` : `${WEB}?opcion=3&avanzada=0`);

/** Un codigo propio, que ya usan las subastas guardadas. */
function identificador(x) {
  const [d, m, a] = x.campos.fecha.split(/[\s/]/);
  const propio = enComposicion(x.campos) ? '' : x.campos.matricula || (x.campos.finca ? `F${x.campos.finca}` : '');
  return ['TGSS', x.campos.expediente.replace(/\s/g, ''), `L${numeroLote(x.campos)}`, `${a}${m}${d}`, propio.replace(/[^\w]/g, '')].filter(Boolean).join('-');
}

/** Junta los bienes que se venden en un mismo lote y devuelve las subastas que interesan. */
export function agrupar(bienes, lugares) {
  const grupos = new Map();
  for (const x of bienes) {
    if (!x.campos.expediente || !/^\d\d\/\d\d\/\d{4}/.test(x.campos.fecha ?? '')) throw new Error(`Ficha incompleta: ${x.titulo}`);
    const id = identificador(x);
    grupos.set(id, [...(grupos.get(id) ?? []), x]);
  }
  return [...grupos].map(([id, xs]) => subasta(id, xs, lugares)).filter((s) => interesa(s.lotes[0]));
}

function subasta(id, xs, lugares) {
  const [x] = xs, c = x.campos;
  const texto = sinDeudor(c['descripcion detallada'] ?? '');
  let titulo, provincia = c.expediente.slice(0, 2), cod = null, detalles = {};
  if (x.tipo === 'vehiculo') {
    detalles = detallesVehiculo(c, texto);
    if (x.subtipo) detalles.subtipo = x.subtipo;
    titulo = [detalles.marca, detalles.modelo].filter(Boolean).join(' ') || frase(x.titulo);
  } else if (x.tipo === 'inmueble') {
    const i = inmueble(c, x.titulo, texto, lugares);
    ({ provincia, cod, detalles } = i);
    titulo = `${i.nombre} en ${i.pueblo ?? `la provincia de ${lugares.provincias.find((p) => p.cod === provincia)?.nombre ?? '?'}`}`;
  } else {
    titulo = frase(x.titulo);
  }
  if (xs.length > 1) {
    detalles.bienes = xs.map((y) => ({ nombre: frase(y.titulo), tasacion: importe(y.campos['importe de tasacion']) }));
    titulo = x.tipo === 'pertenencia' ? `Lote de ${xs.length} bienes: ${xs.slice(0, 3).map((y) => frase(y.titulo).toLowerCase()).join(', ')}…` : `${titulo} y ${xs.length - 1} más`;
  }
  const cargas = importe(c.cargas);
  if (cargas) detalles.cargas = cargas;
  else if (/sin carga/i.test(c.cargas ?? '')) detalles.cargas = 0;
  detalles.expediente = c.expediente;
  detalles.lote_oficial = numeroLote(c);
  if (c.lugar) detalles.lugar_acto = nombrePropio(c.lugar);
  const [d, m, a, h = 23, min = 59] = c.fecha.match(/\d+/g).map(Number);
  const tasaciones = xs.map((y) => importe(y.campos['importe de tasacion'])).filter((n) => n != null);
  return {
    id_oficial: id, fuente: 'seg_social', organismo: 'Tesorería General de la Seguridad Social', titulo: recortar(titulo, 300),
    celebracion: fechaMadrid(a, m, d, h, min), enlace: enlaceExacto(x.id),
    lotes: [{
      tipo: x.tipo, descripcion: texto && xs.length === 1 ? recortar(frase(texto), 1500) : null, cod_provincia: provincia, cod_municipio: cod,
      valor_subasta: importe(c['tipo de enajenacion']), tasacion: tasaciones.length ? Math.round(tasaciones.reduce((p, q) => p + q, 0) * 100) / 100 : null, detalles,
    }],
  };
}
