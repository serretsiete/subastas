// Convierte anuncios del BOE en subastas. Sin red ni base de datos, para poder probarlo aparte.

export const PROVINCIAS_CATALUNYA = ['08', '17', '25', '43'];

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
          // Guardia Civil, Policia y otros anuncian a veces la venta sin decir "subasta".
          const vende = /enajenaci[oó]n|\bventa de\b/i.test(i.titulo) && /veh[ií]cul|motocicl|turismos\b|embarcaci|aeronave/i.test(i.titulo);
          if (!vende && !/subasta/i.test(i.titulo)) continue;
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

/** Devuelve la subasta lista para guardar, o null si el anuncio no es de una subasta. */
export function analizar({ id, titulo, departamento, juzgado, fecha, html }, { provincias, municipios }) {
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
