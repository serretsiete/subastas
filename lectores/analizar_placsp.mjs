// Ventas de vehiculos, inmuebles y otros bienes de ayuntamientos, diputaciones y ministerios, a partir de los
// datos abiertos de la Plataforma de Contratacion. Sin red, para poder probarlo aparte.
import { fechaMadrid, PROVINCIAS_CATALUNYA } from './analizar.mjs';
import { anioMatricula, limpiar, marcaModelo } from './analizar_seg_social.mjs';
import { municipioExacto } from './lugares.mjs';

export const VEHICULO = /veh[ií]cul|\bvehicles?\b|\bturismos\b|motocicl|ciclomotor|\bmotos?\b|furgon|\bcami[oó]n(?:es)?\b|\btractor(?:es|a|as)?\b|autob[uú]s|autocar|ambulancia|embarcaci|\bbarcos?\b|\bbuques?\b|remolque|todoterreno/i;
const VENTA = /enajenaci|subasta|alienaci|subhasta|\bventa\b|\bvenda\b|alleamento|\bpoxa\b/i;
const VENTA_AL_INICIO = /^\W*(?:\S+\s+){0,3}?(?:enajenaci|subasta p[uú]blica|subasta de|venta de|alienaci|subhasta)/i;
export const NO_VENTA = /adquisici|arrend|alquil|concesi[oó]n|licencia|aprovechamiento|recarga/i;
export const INMUEBLE = /inmueble|inmoble|immoble|\bfincas?\b|viviendas?\b|habitatge|\bsolar(?:es)?\b|parcel|terreno|\bnaves?\b|\blocal(?:es)?\b|garaje|garatge|aparcam|edificio|trastero|\bpisos?\b|\bcasas?\b|\bsuelo\b|r[uú]stic|bien(?:es)? patrimonial/i;
// Lo que se vende y no es un bien que se pueda llevar o escriturar.
export const NO_BIENES = /madera|le[ñn]as?\b|corcho|pastos|\bcaza\b|cinegétic|pi[ñn]as?\b|resina|chatarra|residuo|energ[ií]a|excedente|entradas|publicidad|ganado|reses|usufructo/i;
const NO_CONTRATO = /suministr|\bservicios? de|\bobras?\b|\bseguros?\b|renting|mantenimiento/i;

// Codigo de zona europeo (NUTS) a provincia.
const ZONAS = Object.fromEntries('111:15 112:27 113:32 114:36 120:33 12:33 130:39 13:39 211:01 212:20 213:48 220:31 22:31 230:26 23:26 241:22 242:44 243:50 300:28 30:28 411:05 412:09 413:24 414:34 415:37 416:40 417:42 418:47 419:49 421:02 422:13 423:16 424:19 425:45 431:06 432:10 511:08 512:17 513:25 514:43 521:03 522:12 523:46 531:07 532:07 533:07 53:07 611:04 612:11 613:14 614:18 615:21 616:23 617:29 618:41 620:30 62:30 630:51 63:51 640:52 64:52 703:38 704:35 705:35 706:38 707:38 708:35 709:38'.split(' ').map((x) => x.split(':')));

const dentro = (x, etiqueta) => x.match(new RegExp(`<[\\w-]+:${etiqueta}(?:\\s[^>]*)?>([\\s\\S]*?)</[\\w-]+:${etiqueta}>`))?.[1] ?? '';
const texto = (x, etiqueta) => limpiar(dentro(x, etiqueta));
const recortar = (s, n) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
const sinBastidor = (s) => s.replace(/,?\s*(?:y\s+)?(?:con\s+)?(?:el\s+)?(?:n(?:[uú]mero|[º°.]+)\s*)?(?:de\s+)?(?:bastidor|chasis)\s*(?:n[º°.]*)?\s*:?\s*[A-Z0-9*-]{6,}/gi, '').trim();

const MARCAS = 'Alfa Romeo|Audi|BMW|Chevrolet|Chrysler|Citro[eë]n|Cupra|Dacia|DAF|Derbi|Ducati|Fiat|Ford|Honda|Hyundai|Isuzu|Iveco|Jaguar|Jeep|Kawasaki|Kia|KTM|Kymco|Land Rover|Lexus|MAN|Mazda|Mercedes(?:[- ]Benz)?|Mini|Mitsubishi|Nissan|Opel|Pegaso|Peugeot|Piaggio|Porsche|Renault|Scania|Seat|Skoda|SsangYong|Subaru|Suzuki|SYM|Toyota|Vespa|Volkswagen|VW|Volvo|Yamaha';

/** Marca, modelo, matricula, año y kilometros que se puedan leer en una frase. */
export function vehiculoDeTexto(t) {
  const d = {};
  // Hay quien escribe "NissanTerrano" o "Toyota_LandCruiser".
  t = t.replace(/_/g, ' ').replace(/(\p{Ll}{3})(\p{Lu}\p{Ll})/gu, '$1 $2');
  const m = t.match(new RegExp(`(?<![\\p{L}\\d])(${MARCAS})(?![\\p{L}\\d])[\\s,:-]*(?:modelo\\s*:?\\s*)?([^,;()\\n]*)`, 'iu'));
  if (m) {
    const resto = ` ${m[2]}`.split(/\s+(?:con\b|matr|n[º°ú]|de\b|del\b|y\b|\d{4}\s?-?[A-Z]{3}\b|[A-Z]{1,2}\s?-?\d{4})|\s[–-]\s|\.\s|\.$/i)[0].trim().split(/\s+/).slice(0, 3).join(' ');
    const { marca, modelo } = marcaModelo(m[1], resto);
    if (marca) d.marca = marca;
    if (modelo) d.modelo = modelo;
  }
  const placas = [...t.matchAll(/\b(\d{4})\s?-?\s?([B-DF-HJ-NP-TV-Z]{3})\b|\b([A-Z]{1,2})[\s-]{1,3}(\d{4})[\s-]{1,3}([A-Z]{1,2})\b/g)];
  if (placas.length === 1) {
    const [, n, l, a, b, c] = placas[0];
    d.matricula = n ? n + l : `${a}-${b}-${c}`;
    const anio = anioMatricula(n ? n + l : '');
    if (anio) { d.anio = anio; d.anio_estimado = true; }
  }
  const km = t.match(/(\d{1,3}(?:\.\d{3})+|\d{4,6})\s*(?:km|kil[oó]metros)\b/i);
  if (km) d.kilometros = Number(km[1].replace(/\./g, ''));
  return d;
}

const numeroDe = (id) => id.match(/(\d+)\s*$/)?.[1] ?? null;

/** Meses (AAAAMM) que hay que leer: el actual, y el anterior si aun no se habia terminado. */
export function mesesPorLeer(ultima, ahora = Date.now()) {
  const d = new Date(ahora), inicio = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1);
  const mes = (t) => new Date(t).toISOString().slice(0, 7).replace('-', '');
  // Los ultimos anuncios de un mes pueden llegar a su paquete con dias de retraso.
  return ultima != null && ultima >= inicio && d.getUTCDate() > 10 ? [mes(ahora)] : [mes(inicio - 86_400_000), mes(ahora)];
}

// Un trozo de texto mantiene en memoria el archivo entero del que sale: se copia para poder soltarlo.
const suelto = (x) => (x == null ? x : JSON.parse(JSON.stringify(x)));
/** Junta varios archivos quedandose con la version mas nueva de cada anuncio. */
export function reunir(lugares, { agregada = false, ahora = Date.now() } = {}) {
  const ultimas = new Map(), anuladas = new Set();
  return {
    leidas: 0, nueva: null, anuladas,
    sumar(a) {
      this.leidas += a.entradas.length;
      if (a.nueva != null) this.nueva = Math.max(this.nueva ?? 0, a.nueva);
      a.anuladas.forEach((n) => anuladas.add(n));
      for (const e of a.entradas) {
        const n = numeroDe(e.match(/<id>([^<]+)/)?.[1] ?? ''), t = Date.parse(e.match(/<updated>([^<]+)/)?.[1]) || 0;
        if (!n || (ultimas.get(n)?.t ?? -1) >= t) continue;
        ultimas.set(suelto(n), { t, s: suelto(analizarPlacsp(e, lugares, { agregada, ahora })), r: suelto(adjudicaciones(e, lugares, { agregada })) });
        if (/StatusCode[^>]*>ANUL</.test(e)) anuladas.add(n);
      }
    },
    abiertas: () => [...ultimas].filter(([n, x]) => x.s && !anuladas.has(n)).map(([, x]) => x.s),
    adjudicadas: () => [...ultimas].filter(([n]) => !anuladas.has(n)).flatMap(([, x]) => x.r),
  };
}

/** Lo que trae un archivo: { entradas, anuladas, nueva }. */
export function leerArchivo(xml) {
  if (!/<feed[\s>]/.test(xml)) throw new Error('el archivo no tiene el formato esperado');
  const entradas = [];
  for (let i = xml.indexOf('<entry>'); i >= 0; i = xml.indexOf('<entry>', i + 7)) {
    const f = xml.indexOf('</entry>', i);
    if (f < 0) break;
    entradas.push(xml.slice(i, f));
  }
  const fechas = entradas.map((e) => Date.parse(e.match(/<updated>([^<]+)/)?.[1])).filter(Number.isFinite);
  return {
    entradas,
    anuladas: [...xml.matchAll(/<at:deleted-entry ref="([^"]+)"/g)].map((m) => numeroDe(m[1])).filter(Boolean),
    nueva: fechas.length ? Math.max(...fechas) : null,
  };
}

/** Nombre del archivo anterior al que apunta uno del canal en directo; null si es el ultimo. */
export function archivoSiguiente(xml) {
  const link = xml.slice(0, 20_000).match(/<link\b[^>]*\brel="next"[^>]*>/)?.[0];
  return link?.match(/href="(?:[^"]*\/)?([\w.-]+\.atom)"/)?.[1] ?? null;
}

/** Sigue el canal en directo, del archivo mas nuevo hacia atras, hasta enlazar con lo ya leido (`desde`).
    Devuelve cuantos archivos ha leido y si ha llegado a enlazar. */
export async function seguirCanal(primero, desde, r, bajar, { maximo = 120, tope = Infinity } = {}) {
  let archivo = primero, n = 0;
  const vistos = new Set();
  while (archivo && !vistos.has(archivo) && n < maximo && Date.now() < tope) {
    vistos.add(archivo);
    const xml = await bajar(archivo), a = leerArchivo(xml);
    r.sumar(a); n++;
    if (a.nueva != null && a.nueva <= desde) return { n, enlazado: true };
    archivo = archivoSiguiente(xml);
  }
  return { n, enlazado: false };
}

export const idDe = (numero, agregada) => `PLACSP-${agregada ? 'A' : ''}${numero}`;

const antes = (a, b, t) => { const x = t.search(a), y = t.search(b); return x >= 0 && (y < 0 || x < y); };
/** De que es un lote: manda su nombre y, si no dice nada, el titulo del anuncio. */
export const tipoDe = (...textos) => {
  for (const t of textos) {
    if (antes(INMUEBLE, VEHICULO, t)) return 'inmueble';
    if (VEHICULO.test(t)) return 'vehiculo';
  }
  return 'pertenencia';
};
export function inmuebleDeTexto(t) {
  const d = {}, m2 = [...t.matchAll(/(\d[\d.]*(?:,\d+)?)\s*(?:m2\b|m²|metros cuadrados)/gi)].map((m) => Number(m[1].replace(/\./g, '').replace(',', '.')));
  if (new Set(m2).size === 1 && m2[0] > 1) d.superficie = m2[0];
  const ref = t.match(/\b\d{7}[A-Z]{2}\d{4}[A-Z]\d{4}[A-Z]{2}\b/)?.[0];
  if (ref) d.referencia_catastral = ref;
  return d;
}

/** Lo comun a una venta abierta y a una ya adjudicada; null si no vende bienes. */
function leerVenta(entrada, { provincias, municipios }) {
  const titulo = limpiar(entrada.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? '');
  const trozos = [...entrada.matchAll(/<cac:ProcurementProjectLot>([\s\S]*?)<\/cac:ProcurementProjectLot>/g)].map((m) => m[1]);
  const proyecto = dentro(entrada.replace(/<cac:ProcurementProjectLot>[\s\S]*?<\/cac:ProcurementProjectLot>/g, ''), 'ProcurementProject');
  const clase = texto(proyecto, 'TypeCode'), patrimonial = ['50', '7', '8'].includes(clase);
  if (!VENTA.test(titulo) || NO_VENTA.test(titulo)) return null;
  if (!patrimonial && !VENTA_AL_INICIO.test(titulo)) return null;
  if (!['50', '7'].includes(clase) && NO_CONTRATO.test(titulo)) return null;


  let validos = trozos.map((x) => ({ x, nombre: texto(x, 'Name') || titulo }));
  if (!validos.length) validos = [{ x: proyecto, nombre: titulo }];
  validos = validos.map((l) => ({ ...l, tipo: tipoDe(l.nombre, titulo) }))
    // Los contratos corrientes solo valen si venden vehiculos: el resto suelen ser servicios.
    .filter((l) => l.tipo === 'vehiculo' || (patrimonial && !NO_BIENES.test(`${titulo} ${l.nombre}`)));
  if (!validos.length) return null;

  const quien = dentro(entrada, 'LocatedContractingParty');
  const organismo = texto(dentro(quien, 'PartyName'), 'Name') || null;
  const cp = texto(quien, 'PostalZone').match(/^\d{5}$/)?.[0];
  const zona = texto(dentro(proyecto, 'RealizedLocation'), 'CountrySubentityCode').replace(/^ES/, '');
  const prov = ZONAS[zona] ?? (provincias.some((p) => p.cod === cp?.slice(0, 2)) ? cp.slice(0, 2) : null);
  const pueblo = texto(quien, 'CityName') || organismo?.match(/ayuntamiento de (.+)$/i)?.[1];
  const cod = prov && pueblo ? municipioExacto(pueblo, municipios, [prov]) : null;

  const importe = (x) => { const n = Number(texto(x, 'TaxExclusiveAmount') || texto(x, 'TotalAmount')); return n > 0 ? n : null; };
  const lote = ({ x, nombre, tipo }) => {
    const desc = sinBastidor(nombre.replace(/^L\d+\s*-\s*/, ''));
    // Con un solo lote, el importe a veces solo esta en el conjunto.
    const valor = importe(dentro(x, 'BudgetAmount')) ?? (trozos.length < 2 ? importe(dentro(proyecto, 'BudgetAmount')) : null);
    return { tipo, descripcion: recortar(desc, 1500), cod_provincia: prov, cod_municipio: cod, valor_subasta: valor, detalles: tipo === 'vehiculo' ? vehiculoDeTexto(desc) : tipo === 'inmueble' ? inmuebleDeTexto(desc) : {} };
  };
  return { titulo, organismo, prov, cod, trozos, validos, lote };
}

const numeroEntrada = (e) => numeroDe(e.match(/<id>([^<]+)/)?.[1] ?? '');

/** Una entrada pasa a subasta solo si vende bienes y sigue abierta; si no, null. */
export function analizarPlacsp(entrada, lugares, { agregada = false, ahora = Date.now() } = {}) {
  if (!VENTA.test(entrada)) return null; // descarte rapido
  if (texto(entrada, 'ContractFolderStatusCode') !== 'PUB') return null;
  const plazo = dentro(entrada, 'TenderSubmissionDeadlinePeriod');
  const f = texto(plazo, 'EndDate').match(/^(\d{4})-(\d\d)-(\d\d)/), h = texto(plazo, 'EndTime').match(/^(\d\d):(\d\d)/);
  const fin = f ? fechaMadrid(+f[1], +f[2], +f[3], h ? +h[1] : 23, h ? +h[2] : 59) : null;
  if (fin && Date.parse(fin) < ahora) return null;
  const v = leerVenta(entrada, lugares);
  if (!v) return null;
  const { titulo, organismo, prov, validos, lote } = v;
  // La Seguridad Social ya se lee en su propia web, con mas datos.
  if (/^TGSS|tesorer[ií]a general de la seguridad social/i.test(organismo ?? '')) return null;
  // Las ventas catalanas ya llegan por CIDO; no hace falta tenerlas dos veces.
  if (agregada && PROVINCIAS_CATALUNYA.includes(prov)) return null;
  const lotes = validos.map(lote);
  for (const l of lotes) l.detalles.expediente = texto(entrada, 'ContractFolderID') || undefined;
  const enlace = entrada.match(/<link href="([^"]+)"/)?.[1].replace(/&amp;/g, '&') ?? null;
  return {
    id_oficial: idDe(numeroEntrada(entrada), agregada), fuente: 'placsp', organismo, titulo: recortar(sinBastidor(titulo), 220),
    publicada: entrada.match(/<updated>(\d{4}-\d\d-\d\d)/)?.[1] ?? null, fin, enlace: /^https?:\/\//.test(enlace ?? '') ? enlace : null, lotes,
  };
}

const RESULTADO = { 1: 'vendida', 2: 'vendida', 8: 'vendida', 9: 'vendida', 3: 'desierta' };
/** Precios a los que se han adjudicado los lotes de una venta ya resuelta. Nunca se guarda quien compra. */
export function adjudicaciones(entrada, lugares, { agregada = false } = {}) {
  if (!VENTA.test(entrada) || !['ADJ', 'RES'].includes(texto(entrada, 'ContractFolderStatusCode'))) return [];
  const v = leerVenta(entrada, lugares);
  if (!v) return [];
  const numero = (x) => { const m = texto(x, 'ID'); return m || null; };
  const salida = new Map();
  for (const [, r] of entrada.matchAll(/<cac:TenderResult>([\s\S]*?)<\/cac:TenderResult>/g)) {
    const estado = RESULTADO[texto(r, 'ResultCode')], n = texto(r, 'ProcurementProjectLotID') || null;
    // Con varios lotes hay que saber de cual es cada resultado.
    const suyo = v.trozos.length > 1 ? v.validos.find((l) => n && numero(l.x) === n) : v.validos[0];
    if (!estado || !suyo) continue;
    const { tipo, descripcion, cod_provincia, cod_municipio, valor_subasta, detalles } = v.lote(suyo);
    const importe = estado === 'vendida' ? Number(texto(dentro(r, 'LegalMonetaryTotal'), 'TaxExclusiveAmount')) : null;
    // Un importe disparatado suele ser un precio por metro o el de otro lote.
    if (!valor_subasta || (importe != null && !(importe >= valor_subasta * 0.3 && importe <= valor_subasta * 5))) continue;
    const id = `${idDe(numeroEntrada(entrada), agregada)}-${n ?? 1}`, ofertas = Number(texto(r, 'ReceivedTenderQuantity'));
    salida.set(id, {
      id, estado, tipo, descripcion: recortar(v.trozos.length > 1 && !v.titulo.includes(descripcion) ? `${descripcion}. ${v.titulo}` : descripcion, 400), organismo: v.organismo, cod_provincia, cod_municipio,
      superficie: detalles.superficie ?? null, salida: valor_subasta, importe, ofertas: Number.isInteger(ofertas) ? ofertas : null,
      fecha: texto(r, 'AwardDate').match(/^\d{4}-\d\d-\d\d/)?.[0] ?? entrada.match(/<updated>(\d{4}-\d\d-\d\d)/)?.[1] ?? null,
      version: entrada.match(/<updated>([^<]+)/)?.[1] ?? null, // para que un archivo viejo no pise uno nuevo
    });
  }
  return [...salida.values()];
}
