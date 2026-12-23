// Convierte anuncios del BOE en subastas. Sin red ni base de datos, para poder probarlo aparte.

export const PROVINCIAS_CATALUNYA = ['08', '17', '25', '43'];

import { municipioExacto } from './lugares.mjs';

export const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const ALIAS = { gerona: '17', 'lérida': '25', lerida: '25', vizcaya: '48', 'guipúzcoa': '20', orense: '32', 'la coruña': '15', baleares: '07', alicante: '03', valencia: '46', 'castellón': '12', 'álava': '01' };

const lista = (x) => (x == null ? [] : Array.isArray(x) ? x : [x]);
const escapar = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Los 49 partidos judiciales de Cataluña. El BOE titula cada anuncio judicial con el nombre del suyo, en mayusculas y sin acentos.
const PARTIDOS = ['Arenys de Mar', 'Badalona', 'Barcelona', 'Berga', 'Cerdanyola del Vallès', 'Cornellà de Llobregat', 'Esplugues de Llobregat', 'Gavà', 'Granollers',
  "L'Hospitalet de Llobregat", 'Igualada', 'Manresa', 'Martorell', 'Mataró', 'Mollet del Vallès', 'El Prat de Llobregat', 'Rubí', 'Sabadell', 'Sant Boi de Llobregat',
  'Sant Feliu de Llobregat', 'Santa Coloma de Gramenet', 'Terrassa', 'Vic', 'Vilafranca del Penedès', 'Vilanova i la Geltrú',
  'Blanes', 'Figueres', 'Girona', "La Bisbal d'Empordà", 'Olot', 'Puigcerdà', 'Ripoll', 'Sant Feliu de Guíxols', 'Santa Coloma de Farners',
  'Balaguer', 'Cervera', 'Lleida', "La Seu d'Urgell", 'Solsona', 'Tremp', 'Vielha e Mijaran',
  'Amposta', 'El Vendrell', 'Falset', 'Gandesa', 'Reus', 'Tarragona', 'Tortosa', 'Valls'];
/** Sin acentos, articulos ni orden: "BISBAL (LA)" y "La Bisbal" dan lo mismo. */
const esencia = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z]+/)
  .filter((x) => x && !['l', 'la', 'el', 'las', 'los', 'les', 'els', 'a', 'o', 'as', 'os', 'd', 'de', 'del', 'i', 'y', 'e'].includes(x)).join(' ');
const PARTIDO = new Map([...PARTIDOS.map((p) => [esencia(p), p]), ['bisbal', "La Bisbal d'Empordà"], ['vielha', 'Vielha e Mijaran']]);
export const partidoCatalan = (titulo) => PARTIDO.get(esencia(titulo)) ?? null;

const alDerecho = (n) => { const [b, art] = n.split(', '); return art ? (art.endsWith("'") ? art + b : `${art} ${b}`) : b; };
// Nombres que se repiten en varias provincias, o que el BOE escribe a su manera.
const FIJOS = [['Granada', '18'], ['Palma de Mallorca', '07'], ['Arrecife de Lanzarote', '35'], ['Cangas', '36', 'CANGAS-CANGAS'], ['Tenerife', '38', 'S.C. TENERIFE'], ['Santa Cruz de Tenerife', '38']];
let pueblos, origen;
/** Municipios por su nombre simplificado: { nombre, prov }, o null si hay varios iguales. */
function puebloDe(titulo, municipios) {
  if (origen !== municipios) {
    origen = municipios;
    pueblos = new Map();
    for (const [cod, nombre] of municipios) for (const n of nombre.split('/')) {
      const k = esencia(n), prov = cod.slice(0, 2);
      pueblos.set(k, pueblos.has(k) && pueblos.get(k)?.prov !== prov ? null : { nombre: alDerecho(n), prov });
    }
    for (const [nombre, prov, comoVa = nombre] of FIJOS) pueblos.set(esencia(comoVa), { nombre, prov });
  }
  return String(titulo).split('/').map((t) => pueblos.get(esencia(t))).find(Boolean) ?? null;
}
const MINUSCULAS = /^(?:de|del|la|las|los|el|y|i)$/i;
const enTitulo = (s) => s.toLowerCase().split(' ').map((w, i) => (i && MINUSCULAS.test(w) ? w : w.replace(/\p{L}/u, (c) => c.toUpperCase()))).join(' ');

const nombreDe = (s) => enTitulo(s.replace(/\.$/, '').replace(/\s*-\s*/g, ' - ')).replace(/(?<=\s)(?:E|En|Para|Por|A|Con)(?=\s)/g, (x) => x.toLowerCase()).replace(/ de a coruña$/i, ' de A Coruña').replace(/\bD'(\p{Ll})/gu, (_, l) => `d'${l.toUpperCase()}`).replace('( Opaef)', '(OPAEF)');
const CCAA = [[/catalu/i, 'Cataluña'], [/canaria/i, 'Canarias'], [/andaluc/i, 'Andalucía'], [/valenciana/i, 'Comunitat Valenciana'], [/extremadura/i, 'Extremadura'], [/castilla.la mancha/i, 'Castilla-La Mancha'], [/castilla y le/i, 'Castilla y León'], [/galicia/i, 'Galicia'], [/arag[oó]n/i, 'Aragón'], [/pa[ií]s vasco|euskadi/i, 'País Vasco']];
/** Agencia autonomica, diputacion o ayuntamiento que anuncia, y de donde es. Su numero de subasta suele empezar por el codigo postal de su sede. */
function entidadQueSubasta(titulo, departamento, id, { provincias, municipios }) {
  const pueblo = titulo.match(/ayuntamiento de (.+)$/i)?.[1], local = pueblo && puebloDe(pueblo.replace(/\s+-\s+/g, '/'), municipios)?.prov;
  const ccaa = !pueblo && CCAA.find(([r]) => r.test(titulo))?.[1], cp = id.match(/^SUB-\w+-\d{4}-(\d{2})\d{3}00/)?.[1];
  const suya = ccaa ? null : local ?? (pueblo ? null : buscarProvincia(titulo, provincias)), prov = suya ?? (!ccaa && provincias.some((p) => p.cod === cp) ? cp : null);
  // "Direccion General de Tributos" no dice de que comunidad.
  const anonima = !ccaa && !suya && /^(?:sub)?direcci/i.test(titulo);
  return { organismo: nombreDe(titulo) + (anonima ? ` · ${nombreDe(departamento)}` : ''), detalles: prov ? { prov_organismo: prov } : ccaa ? { ccaa_organismo: ccaa } : {} };
}
/** Juzgado que anuncia, con su provincia si se reconoce. El BOE solo pone el nombre del partido. */
export function juzgadoDe(tal, municipios) {
  const titulo = tal.replace(/^juzgado.*?\bn\S*\s*\d+\s+de\s+/i, '');
  const catalan = partidoCatalan(titulo);
  const x = catalan ? { nombre: catalan, prov: puebloDe(catalan, municipios)?.prov ?? null }
    : puebloDe(titulo, municipios) ?? { nombre: enTitulo(titulo.replace(/^(.+?)\s*\((\w+)\)$/, '$2 $1')), prov: null };
  return { ...x, organismo: `Juzgado de ${x.nombre}`.replace(/ de El /, ' del ') };
}

/** Codigo de provincia a partir del nombre de la provincia o de una ciudad (delegaciones de Hacienda). */
export function provinciaDe(nombre, provincias, municipios) {
  if (!nombre) return null;
  const ks = nombre.split('/').map(esencia).filter(Boolean);
  return provincias.find((p) => p.nombre.split('/').some((n) => ks.includes(esencia(n))))?.cod ?? puebloDe(nombre, municipios)?.prov ?? null;
}

/** Anuncios de subasta de un sumario de la API del BOE: seccion V, y seccion IV (juzgados). */
// Patrimonio del Estado vende a veces una finca a precio fijo, sin subasta: "expediente de venta de un inmueble patrimonial".
const VENTA_ESTADO = /(?:expediente|procedimiento) de (?:venta|enajenaci[oó]n)(?: directa)? de (?:un |una |varios |varias )?(?:inmueble|finca|solar|parcela|vivienda|local|edificio)/i;

// Agencias autonomicas, diputaciones y ayuntamientos titulan su subasta solo con su nombre, en mayusculas: "AGENCIA TRIBUTARIA CANARIA".
// Que es una subasta solo se sabe al abrir el anuncio.
const soloNombre = (seccion, dep, titulo) => String(seccion) === '5B' && !/^(?:MINISTERIO|UNIVERSIDAD)/i.test(dep) && !/\p{Ll}/u.test(titulo);

export function anunciosDeSubasta(sumario) {
  const salida = [];
  for (const diario of lista(sumario?.data?.sumario?.diario)) {
    for (const seccion of lista(diario.seccion)) {
      const judicial = String(seccion.codigo) === '4';
      if (!judicial && !String(seccion.codigo).startsWith('5')) continue;
      for (const dep of lista(seccion.departamento)) {
        const items = [...lista(dep.item), ...lista(dep.epigrafe).flatMap((e) => lista(e.item))];
        for (const i of items) {
          if (judicial) {
            salida.push({ id: i.identificador, titulo: i.titulo, departamento: dep.nombre, juzgado: true });
            continue;
          }
          if (soloNombre(seccion.codigo, dep.nombre, i.titulo) && !/subasta|enajena/i.test(i.titulo)) {
            salida.push({ id: i.identificador, titulo: i.titulo, departamento: dep.nombre, entidad: true });
            continue;
          }
          // Guardia Civil, Policia y otros anuncian a veces la venta sin decir "subasta".
          const vende = /enajenaci[oó]n|\bventa de\b/i.test(i.titulo) && /veh[ií]cul|motocicl|turismos\b|embarcaci|aeronave|ganado/i.test(i.titulo);
          if (!vende && !/subasta/i.test(i.titulo) && !VENTA_ESTADO.test(i.titulo)) continue;
          if (/letras del tesoro|formalizaci[oó]n de contrato|desierta|adjudicaci[oó]n de la subasta/i.test(i.titulo)) continue;
          salida.push({ id: i.identificador, titulo: i.titulo, departamento: dep.nombre });
        }
      }
    }
  }
  return salida;
}

/** Parrafos del cuerpo del anuncio, sin la firma (lleva nombres de personas). */
export function parrafos(html) {
  const ini = html.indexOf('id="textoxslt"');
  const fin = html.indexOf('<!-- #textoxslt -->');
  if (ini < 0 || fin < 0) throw new Error('El anuncio no tiene el formato esperado');
  return [...html.slice(ini, fin).matchAll(/<p class="parrafo">([\s\S]*?)<\/p>/g)].map((m) => limpiar(m[1]));
}

function limpiar(s) {
  const entidades = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
  return s.replace(/<[^>]+>/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&(amp|lt|gt|quot|apos|nbsp);/g, (_, n) => entidades[n])
    .replace(/\s+/g, ' ').trim();
}

const IMPORTE = String.raw`(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:,\d{1,2})?)(?:\.-)?\s*(?:€|euros)`;
const numero = (s) => Number(s.replace(/\./g, '').replace(',', '.'));

function importeTras(texto, patron) {
  const m = texto.match(new RegExp(`${patron}[\\s\\S]{0,250}?${IMPORTE}`, 'i'));
  return m ? numero(m[1]) : null;
}

/** Hora de Madrid a ISO con su desfase real (verano o invierno). */
export function fechaMadrid(anio, mes, dia, h = 23, min = 59) {
  const utc = Date.UTC(anio, mes - 1, dia, h, min);
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: 'Europe/Madrid', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric',
  }).formatToParts(new Date(utc)).map((x) => [x.type, +x.value]));
  return new Date(2 * utc - Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute)).toISOString();
}

function fechaTras(texto, prefijo) {
  const m = texto.match(new RegExp(
    String.raw`${prefijo}\s+las\s+(\d{1,2})(?:[:.](\d{2}))?\s*(?:horas|h\.?)\s+del\s+(?:día\s+)?(\d{1,2})\s+de\s+(${MESES.join('|')})\s+de\s+(\d{4})`, 'i'));
  return m ? fechaMadrid(+m[5], MESES.indexOf(m[4].toLowerCase()) + 1, +m[3], +m[1], +(m[2] ?? 0)) : null;
}

function buscarProvincia(texto, provincias) {
  const nombres = [...provincias.flatMap((p) => p.nombre.split('/').map((n) => [n, p.cod])), ...Object.entries(ALIAS)];
  let mejor = null;
  for (const [nombre, cod] of nombres) {
    const m = texto.match(new RegExp(String.raw`(?<![\p{L}])${escapar(nombre)}(?![\p{L}])`, 'iu'));
    if (m && (!mejor || m.index < mejor.pos)) mejor = { cod, pos: m.index };
  }
  return mejor?.cod ?? null;
}

function buscarMunicipio(texto, prov, municipios) {
  if (!prov) return null;
  let mejor = null;
  for (const [cod, nombre] of municipios) {
    if (!cod.startsWith(prov)) continue;
    for (const n of nombre.split('/')) {
      // El INE escribe "Hospitalet de Llobregat, L'"; los anuncios, "L'Hospitalet de Llobregat".
      const [base, art] = n.split(', ');
      const natural = art ? (art.endsWith("'") ? art + base : `${art} ${base}`) : base;
      if (mejor && natural.length <= mejor.largo) continue;
      if (new RegExp(String.raw`(?:\bde|\ben|localidad|\()\s*${escapar(natural)}(?![\p{L}])`, 'iu').test(texto)) mejor = { cod, largo: natural.length };
    }
  }
  return mejor?.cod ?? null;
}

function tipoDe(titulo, texto) {
  for (const t of [titulo, texto]) {
    if (/inmueble|finca|vivienda|solar\b|parcela|local comercial/i.test(t)) return 'inmueble';
    if (/veh[ií]culo|turismo|motocicleta|furgoneta|cami[oó]n|embarcaci[oó]n/i.test(t)) return 'vehiculo';
  }
  return 'pertenencia';
}

const recortar = (s, n) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

const UNIDADES = 'uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciseis diecisiete dieciocho diecinueve veinte veintiuno veintidos veintitres veinticuatro veinticinco veintiseis veintisiete veintiocho veintinueve treinta treintaiuno'.split(' ');
const enCifra = (s) => { const t = s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim(); return /^\d+$/.test(t) ? +t : UNIDADES.indexOf(t.replace(/^primero$/, 'uno').replace(/ y /, 'ai')) + 1 || null; };
/** "hasta el dia veinticinco de enero de dos mil veintisiete" o "hasta el dia 12 de enero de 2027". */
function hastaElDia(texto) {
  const m = texto.match(new RegExp(String.raw`hasta el (?:día )?([\p{L}\d]+(?: y uno)?) de (${MESES.join('|')}) (?:de|del) (\d{4}|dos mil \p{L}+)`, 'iu'));
  const dia = m && enCifra(m[1]), anio = m && (/^\d/.test(m[3]) ? +m[3] : 2000 + (enCifra(m[3].replace(/^dos mil /i, '')) ?? NaN));
  return dia && anio ? fechaMadrid(anio, MESES.indexOf(m[2].toLowerCase()) + 1, dia) : null;
}

/** Venta de una finca del Estado a precio fijo. El anuncio nombra a la persona interesada: solo se guardan los datos de la finca. */
function ventaDelEstado(texto, base, id, enlace, municipios) {
  const ref = texto.match(/referencia catastral\s+([0-9A-Z]{20}|[0-9A-Z]{14})\b/i)?.[1] ?? null, prov = ref && /^\d{5}[A-Z]/.test(ref) ? ref.slice(0, 2) : null;
  const m = texto.match(/término municipal de ([^:,.;]{3,60})\s*:\s*([\s\S]{10,600}?)(?:,?\s*(?:referencia catastral|encontrándose|con una extensión|con una superficie|\.\s))/i);
  const cod = m && municipioExacto(m[1], municipios, prov ? [prov] : [...new Set(municipios.map(([c]) => c.slice(0, 2)))]);
  const sup = texto.match(/(\d[\d.]*(?:,\d+)?)\s*m[2²]/i), valor = importeTras(texto, String.raw`(?:tasaci[oó]n|precio)[\s\S]{0,140}?\bes de`), bien = m?.[2].trim();
  const clase = /rústic|no urbanizable/i.test(bien ?? '') ? 'finca rústica' : /urban/i.test(bien ?? '') ? 'finca urbana' : 'inmueble';
  const superficie = sup ? numero(sup[1]) : null, lugar = m?.[1].trim();
  return {
    ...base, id_oficial: id, enlace, organismo: 'Patrimonio del Estado',
    titulo: `Venta directa a precio fijo: ${clase}${superficie ? ` de ${superficie.toLocaleString('es-ES')} m²` : ''}${lugar ? ` en ${lugar}` : ''}`,
    fin: hastaElDia(texto), celebracion: null,
    lotes: [{
      tipo: 'inmueble', descripcion: `Venta directa del Estado, sin subasta, al precio de tasación.${bien ? ` ${bien[0].toUpperCase()}${bien.slice(1)}.` : ''}${/ocupad[oa] por un tercero/i.test(texto) ? ' Está ocupada por un tercero.' : ''} Hay que mandar un escrito a la Delegación de Economía y Hacienda dentro del plazo.`,
      cod_provincia: cod?.slice(0, 2) ?? prov, cod_municipio: cod ?? null, valor_subasta: valor, deposito: importeTras(texto, String.raw`un dep[oó]sito`),
      detalles: { ...(superficie ? { superficie } : {}), ...(ref ? { referencia_catastral: ref } : {}) },
    }],
  };
}

/** Devuelve la subasta lista para guardar, o null si el anuncio no es de una subasta. */
export function analizar({ id, titulo, departamento, juzgado, entidad, fecha, html }, { provincias, municipios }) {
  const ps = parrafos(html);
  const texto = ps.join('\n');
  const enlaceBoe = `https://www.boe.es/diario_boe/txt.php?id=${id}`;
  const portal = texto.match(/https:\/\/subastas\.boe\.es\/\S*?[?&]\w+=(SUB-[A-Z]+-\d{4}-\w+)/);
  const base = { fuente: 'boe_api', publicada: fecha, enlace_boe: enlaceBoe };

  if (juzgado) {
    // Tampoco dicen que se vende. El juzgado no es la ubicacion del bien, asi que su provincia va aparte.
    const { organismo, prov } = juzgadoDe(titulo, municipios);
    return portal && {
      ...base, id_oficial: portal[1], enlace: portal[0], organismo, titulo: `Subasta judicial ${portal[1]}`,
      lotes: [{ tipo: 'sin_clasificar', descripcion: null, detalles: prov ? { prov_organismo: prov } : {} }],
    };
  }

  if (entidad) {
    if (!portal) return null; // otro anuncio suyo, no una subasta
    const { organismo, detalles } = entidadQueSubasta(titulo, departamento, portal[1], { provincias, municipios });
    return { ...base, id_oficial: portal[1], enlace: portal[0], organismo, titulo: `Subasta ${portal[1]}`, lotes: [{ tipo: 'sin_clasificar', descripcion: null, detalles }] };
  }
  if (portal) {
    // Estos anuncios solo traen el identificador: ni bien, ni precio, ni fechas.
    const unidad = titulo.match(/SUBASTAS[\s.]+(?:SEDE\s+)?(.+)$/i)?.[1]?.trim() ?? null;
    const esAeat = portal[1].startsWith('SUB-AT-'), prov = provinciaDe(unidad ?? '', provincias, municipios) ?? buscarProvincia(departamento, provincias);
    // Hacienda agrupa a veces por comunidades enteras.
    const ccaa = !prov && unidad ? provincias.find((p) => esencia(p.ccaa) === esencia(unidad))?.ccaa : null;
    return {
      ...base, id_oficial: portal[1], enlace: portal[0],
      organismo: esAeat ? `Agencia Tributaria${unidad ? ` · ${unidad}` : ''}` : departamento,
      titulo: `Subasta ${portal[1]}`,
      lotes: [{ tipo: 'sin_clasificar', descripcion: null, detalles: prov ? { prov_organismo: prov } : ccaa ? { ccaa_organismo: ccaa } : {} }],
    };
  }

  if (VENTA_ESTADO.test(titulo)) return ventaDelEstado(texto, base, id, enlaceBoe, municipios);

  const provincia = buscarProvincia(titulo, provincias) ?? buscarProvincia(texto, provincias);
  const tipo = tipoDe(titulo, texto);

  // Un bloque por lote; si no hay lotes numerados, el anuncio entero es uno.
  const bloques = [];
  for (const p of ps) {
    if (/^[-–−\s]*lote\s+(?:n[º.°]*\s*)?\d+/i.test(p)) bloques.push([p]);
    else if (bloques.length) bloques.at(-1).push(p);
  }
  if (!bloques.length) bloques.push(ps);

  const lotes = bloques.map((b) => {
    const t = b.join('\n');
    const desc = b.find((p) => p.length > 40 && /finca|urbana|local|vivienda|solar|parcela|veh[ií]culo|lote/i.test(p) && !/autoriz/i.test(p)) ?? titulo;
    const detalles = {};
    // Con varias superficies solo vale la que se declara total; una parcial engañaría.
    const sups = [...t.matchAll(/superficie([^.]{0,40}?)(\d[\d.]*(?:,\d+)?)\s*m[2²]/gi)];
    const sup = sups.find((m) => /total/i.test(m[1])) ?? (sups.length === 1 ? sups[0] : null);
    if (tipo === 'inmueble' && sup) detalles.superficie = numero(sup[2]);
    const ref = t.match(/\b\d{7}[A-Z]{2}\d{4}[A-Z]\d{4}[A-Z]{2}\b/);
    if (ref) detalles.referencia_catastral = ref[0];
    const lugar = buscarMunicipio(desc, provincia, municipios) ?? buscarMunicipio(titulo, provincia, municipios);
    return {
      tipo, descripcion: recortar(desc, 600), cod_provincia: provincia, cod_municipio: lugar,
      valor_subasta: importeTras(t, String.raw`tipo\s+(?:m[ií]nimo\s+)?(?:de\s+)?(?:licitaci[oó]n|salida|subasta)`),
      deposito: importeTras(t, String.raw`(?:garant[ií]a\s+a\s+constituir|dep[oó]sito|fianza)`),
      detalles,
    };
  });

  return {
    ...base, id_oficial: id, enlace: enlaceBoe,
    organismo: /seguridad social/i.test(titulo) ? 'Tesorería General de la Seguridad Social' : departamento,
    titulo: recortar(titulo, 300),
    fin: fechaTras(texto, 'hasta'), celebracion: fechaTras(texto, String.raw`\ba`),
    lotes,
  };
}
