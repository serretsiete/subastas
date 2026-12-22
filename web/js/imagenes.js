// Imagenes: fotos propias, fachada del Catastro o Street View, vista aerea y fotos orientativas.

// Cada clase de bien, con las palabras que la delatan. El orden importa: gana la primera.
export const SUBTIPOS = {
  inmueble: {
    garaje: ['Aparcamiento', /garaje|garatge|aparcamiento|aparcament|parking/],
    trastero: ['Trastero', /trastero|traster\b/],
    nave: ['Nave', /\bnave|\bnau\b/],
    vivienda: ['Vivienda', /vivienda|habitatge|\bpis(o|os)?\b|\bcasa\b|chalet|apartamento|duplex|\batico|habitaciones/],
    local: ['Local u oficina', /\blocal|oficina|lonja|despacho/],
    terreno: ['Terreno', /solar\b|terreno|terreny|parcel|rustic|\bsuelo|\bsol\b/],
    otro: ['Otro inmueble', null],
  },
  vehiculo: {
    moto: ['Moto', /\bmoto(s|cicleta|cicletas)?\b|ciclomotor|scooter|\bquad\b|\bsym\b|symphony|kymco|piaggio|wottan|rieju|sanben|peugeot tweet|suzuki uh|yamaha/],
    camion: ['Camión', /camion|tractora|semirremolque|\bremolque|atleon|eurocargo|autobus|autocar/],
    furgoneta: ['Furgoneta', /furgon|kangoo|berlingo|transporter|\bvito\b|\btransit\b|partner|sprinter|jumpy|scudo|boxer|doblo|dokker|\bnemo\b|renault master|movano|iveco|nv250|\bexpert\b|ducato|vivaro|\btrafic\b|caddy/],
    barco: ['Embarcación', /embarcacion|\bbarco|velero|lancha|\byate/],
    coche: ['Coche', null],
  },
  pertenencia: {
    joyas: ['Joyas', /joya|anillo|reloj|\boro\b|diamante|collar|pulsera/],
    hosteleria: ['Hostelería', /nevera|frig|congelador|freidora|cocina|microo?ndas|cafe|lavaplatos|botellero|vitrina/],
    maquinaria: ['Maquinaria', /maquina|sierra|\btorno|carretilla|generador|herramienta/],
    mobiliario: ['Mobiliario', /mueble|mobiliario|\bsilla|\bmes(a|as|ita)\b|sofa|estanteria/],
    electronica: ['Electrónica', /ordenador|portatil|movil|televis|electronic|informatic|impresora/],
    derechos: ['Derechos', /participacion|acciones|\bmarca\b|derecho|credito|licencia/],
    otro: ['Otros', null],
  },
};

/** Clases en el orden en que se ensenan: primero la mas habitual. */
export const clasesDe = (tipo) => {
  const primera = { inmueble: 'vivienda', vehiculo: 'coche' }[tipo];
  return Object.entries(SUBTIPOS[tipo] ?? {}).map(([k, [t]]) => [k, t]).sort((a, b) => (b[0] === primera) - (a[0] === primera));
};

const plano = (s) => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function subtipo(s, l) {
  const clases = SUBTIPOS[l.tipo];
  if (!clases) return null;
  if (clases[l.detalles?.subtipo]) return l.detalles.subtipo;
  const textos = [plano(l.descripcion), plano(s.titulo)];
  if (l.tipo !== 'inmueble') textos.reverse(); // el titulo es la marca o el objeto; la descripcion habla de mas cosas
  for (const texto of textos) {
    for (const [k, [, patron]] of Object.entries(clases)) if (patron?.test(texto)) return k;
  }
  return Object.keys(clases).at(-1);
}

// ---------------------------------------------------------------- Imagenes oficiales
const REF = /^\d{7}[A-Z]{2}\d{4}[A-Z](\d{4}[A-Z]{2})?$/i;
export const refCatastral = (l) => (l.tipo === 'inmueble' && REF.test(l.detalles?.referencia_catastral ?? '') ? l.detalles.referencia_catastral.toUpperCase() : null);
export const fachada = (ref) => `https://ovc.catastro.meh.es/OVCServWeb/OVCWcfLibres/OVCFotoFachada.svc/RecuperarFotoFachadaGet?ReferenciaCatastral=${ref.slice(0, 14)}`;

/** Fotos que publica el organismo en su web. Se enlazan, no se copian. */
export const oficiales = (l) => (Array.isArray(l.detalles?.fotos) ? l.detalles.fotos : []).filter((u) => /^https:\/\//.test(u));

const lugares = new Map();
/** Punto y direccion que da el Catastro para una referencia, o null. */
export function situar(ref) {
  const parcela = ref.slice(0, 14);
  if (!lugares.has(parcela)) {
    lugares.set(parcela, (async () => {
      const r = await fetch(`https://ovc.catastro.meh.es/ovcservweb/OVCSWLocalizacionRC/OVCCoordenadas.asmx/Consulta_CPMRC?Provincia=&Municipio=&SRS=EPSG:4326&RC=${parcela}`);
      const x = new DOMParser().parseFromString(await r.text(), 'text/xml');
      const v = (n) => x.getElementsByTagName(n)[0]?.textContent;
      const lon = Number(v('xcen')), lat = Number(v('ycen'));
      return lon && lat ? { lon, lat, direccion: v('ldt') } : null;
    })().catch(() => { lugares.delete(parcela); return null; }));
  }
  return lugares.get(parcela);
}

export function aerea({ lon, lat }) {
  const dy = 0.0007, dx = (dy * 4 / 3) / Math.cos(lat * Math.PI / 180);
  return `https://www.ign.es/wms-inspire/pnoa-ma?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap&LAYERS=OI.OrthoimageCoverage&STYLES=&SRS=EPSG:4326&BBOX=${[lon - dx, lat - dy, lon + dx, lat + dy].map((n) => n.toFixed(6)).join(',')}&WIDTH=1000&HEIGHT=750&FORMAT=image/jpeg`;
}

// ---------------------------------------------------------------- Exterior: Catastro o Street View
let claveGoogle = '';
export const usarClaveGoogle = (c) => { claveGoogle = c ?? ''; exteriores.clear(); };

async function deCatastro(ref) {
  const r = await fetch(fachada(ref));
  const b = r.ok ? await r.blob() : null;
  if (!b?.type.startsWith('image/') || b.size < 3000) return null;
  // La fecha de la toma viene dentro de la propia foto (EXIF).
  const f = (await b.slice(0, 4096).text()).match(/((?:19|20)\d\d):([01]\d):([0-3]\d) \d\d:/);
  return { origen: 'catastro', nombre: 'Catastro', src: URL.createObjectURL(b), fecha: f ? `${f[1]}-${f[2]}` : null, credito: '© Dirección General del Catastro' };
}

async function deGoogle(ref) {
  if (!claveGoogle) return null;
  const sitio = await situar(ref);
  if (!sitio) return null;
  const q = `location=${sitio.lat},${sitio.lon}&source=outdoor&key=${encodeURIComponent(claveGoogle)}`;
  const m = await (await fetch(`https://maps.googleapis.com/maps/api/streetview/metadata?${q}`)).json();
  if (m.status !== 'OK') {
    if (m.status !== 'ZERO_RESULTS') console.warn('Street View:', m.status, m.error_message ?? '');
    return null;
  }
  return { origen: 'google', nombre: 'Street View', src: `https://maps.googleapis.com/maps/api/streetview?size=640x480&fov=85&pitch=8&return_error_code=true&${q}`, fecha: m.date ?? null, credito: m.copyright ?? '© Google' };
}

const exteriores = new Map();
/** Fotos del exterior de una parcela, la mas reciente primero. */
export function exterior(ref) {
  const parcela = ref.slice(0, 14);
  if (!exteriores.has(parcela)) {
    exteriores.set(parcela, Promise.all([deCatastro(parcela), deGoogle(parcela)].map((p) => p.catch(() => null)))
      .then((xs) => xs.filter(Boolean).sort((a, b) => (b.fecha ?? '').localeCompare(a.fecha ?? ''))));
  }
  return exteriores.get(parcela);
}

/** Comprueba la clave con una consulta gratuita. Devuelve null si vale, o el motivo. */
export async function probarClave(clave) {
  const m = await (await fetch(`https://maps.googleapis.com/maps/api/streetview/metadata?location=41.4036,2.1744&key=${encodeURIComponent(clave)}`)).json();
  return m.status === 'OK' ? null : m.error_message ?? m.status;
}

// ---------------------------------------------------------------- Fotos orientativas (Wikipedia)
const hasta = (anio, ...tramos) => tramos.find(([tope]) => anio && anio <= tope)?.[1] ?? tramos.at(-1)[1];
// Modelos con varias generaciones muy distintas: se elige la del año del vehiculo.
const GENERACIONES = [
  [/^volkswagen golf/, (a) => `Volkswagen Golf Mk${hasta(a, [2003, 4], [2008, 5], [2012, 6], [2019, 7], [9999, 8])}`],
  [/^ford focus/, (a) => `Ford Focus (${hasta(a, [2004, 'first generation'], [2010, 'second generation, Europe'], [2018, 'third generation'], [9999, 'fourth generation'])})`],
  [/^bmw (serie )?3(\d\d|\b)/, (a) => `BMW 3 Series (${hasta(a, [2004, 'E46'], [2011, 'E90'], [2018, 'F30'], [9999, 'G20'])})`],
  [/^bmw (serie )?1(\d\d|\b)/, (a) => `BMW 1 Series (${hasta(a, [2011, 'E87'], [2019, 'F20'], [9999, 'F40'])})`],
  [/^mercedes-benz (clase )?c ?\d/, (a) => `Mercedes-Benz C-Class (${hasta(a, [2006, 'W203'], [2013, 'W204'], [2020, 'W205'], [9999, 'W206'])})`],
  [/^mercedes-benz (clase )?a ?\d/, (a) => `Mercedes-Benz A-Class (${hasta(a, [2011, 'W169'], [2017, 'W176'], [9999, 'W177'])})`],
  [/^mercedes-benz (clase )?s ?\d/, (a) => `Mercedes-Benz S-Class (${hasta(a, [2005, 'W220'], [2013, 'W221'], [2020, 'W222'], [9999, 'W223'])})`],
];
const NOMBRES = [
  [/^bmw (serie )?3(\d\d|\b)/, 'BMW 3 Series'], [/^bmw (serie )?1(\d\d|\b)/, 'BMW 1 Series'], [/^bmw (serie )?5(\d\d|\b)/, 'BMW 5 Series'], [/^bmw .*\bx([1-7])/, (m) => `BMW X${m[1]}`],
  [/^mercedes-benz (clk|cla|clc|cls|gla|glb|glc|gle|slk|ml|gl)\b/, (m) => `Mercedes-Benz ${m[1].toUpperCase()}-Class`], [/^mercedes-benz (?:clase )?([abcegs]) ?\d/, (m) => `Mercedes-Benz ${m[1].toUpperCase()}-Class`],
  [/^audi rs ?(\d)/, (m) => `Audi RS ${m[1]}`], [/^iveco 35|^iveco daily/, 'Iveco Daily'], [/jumpy/, 'Citroën Jumpy'], [/^citroen .*c4 (picasso|spacetourer)/, 'Citroën C4 Picasso'],
  [/^renault megane/, 'Renault Mégane'], [/^fiat doblo/, 'Fiat Doblò'], [/^kia cee/, 'Kia Ceed'], [/^nissan nv250/, 'Renault Kangoo'], [/^smart/, 'Smart Fortwo'], [/^skoda octavia/, 'Škoda Octavia'], [/^seat leon/, 'SEAT León'],
  [/^hyundai i(\d\d)/, (m) => `Hyundai i${m[1]}`], [/^yamaha (yp|x-?max)/, 'Yamaha XMAX'], [/^yamaha (gpd|n-?max)/, 'Yamaha NMAX'], [/^suzuki (uh|uk|burgman)/, 'Suzuki Burgman'], [/^land rover discovery sport/, 'Land Rover Discovery Sport'],
];
const GENERICAS = { moto: 'Scooter (motorcycle)', camion: 'Iveco EuroCargo', joyas: 'Watch', hosteleria: 'Restaurant', mobiliario: 'Office chair', electronica: 'Laptop', maquinaria: 'Lathe' };

/** Articulos de Wikipedia que pueden tener foto, del mas concreto al mas general. */
export function articulos(s, l, municipio) {
  const clase = subtipo(s, l), d = l.detalles ?? {};
  if (l.tipo === 'inmueble') {
    if (!municipio) return [];
    const [base, art] = municipio.split('/')[0].split(', ');
    const n = art ? (art.endsWith("'") ? art + base : `${art} ${base}`) : base;
    return [`ca:${n}`, `en:${n}`, `es:${n}`];
  }
  const lista = [];
  if (l.tipo === 'vehiculo') {
    const nombre = (d.marca ? `${d.marca} ${d.modelo ?? ''}` : s.titulo.replace(/^EJEMPLO · /, '')).replace(/\bnuevo\s+/i, '').trim(), t = plano(nombre);
    const g = GENERACIONES.find(([r]) => r.test(t));
    // Un "CDI" matriculado aqui hace poco es un coche antiguo importado.
    if (g) lista.push(g[1](/\d ?cdi/.test(t) && !(d.anio < 2010) ? 2010 : Number(d.anio) || 0));
    const n = NOMBRES.find(([r]) => r.test(t));
    if (n) lista.push(typeof n[1] === 'string' ? n[1] : n[1](t.match(n[0])));
    const p = nombre.split(/\s+/);
    if (p.length > 2) lista.push(p.slice(0, 3).join(' '));
    if (p.length > 1) lista.push(p.slice(0, 2).join(' '));
  }
  if (GENERICAS[clase]) lista.push(GENERICAS[clase]);
  return [...new Set(lista)].map((x) => `en:${x}`);
}

const wiki = (idioma, q) => fetch(`https://${idioma}.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&origin=*&${q}`).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
const NO_ES_FOTO = /\.svg$|\.gif$|flag|bander|escut|escudo|coat_of|localitz|location|mapa|logo|collage/i;
const portadas = new Map(); // articulo -> { src, archivo, titulo } o null
let cola = new Map(), aviso = null;

// Se piden todas las de la pantalla en una sola consulta.
function portadaDe(clave) {
  if (!portadas.has(clave)) {
    portadas.set(clave, new Promise((r) => cola.set(clave, r)));
    aviso ??= setTimeout(vaciarCola, 40);
  }
  return portadas.get(clave);
}

async function vaciarCola() {
  const pedidos = cola;
  cola = new Map();
  aviso = null;
  const grupos = {};
  for (const clave of pedidos.keys()) (grupos[clave.slice(0, 2)] ??= []).push(clave);
  await Promise.all(Object.entries(grupos).flatMap(([idioma, claves]) => Array.from({ length: Math.ceil(claves.length / 50) }, (_, i) => claves.slice(i * 50, i * 50 + 50)).map(async (parte) => {
    try {
      const { query: q } = await wiki(idioma, `redirects=1&prop=pageimages&piprop=thumbnail|name&pilimit=50&pithumbsize=800&titles=${encodeURIComponent(parte.map((c) => c.slice(3)).join('|'))}`);
      const cambios = new Map([...(q.normalized ?? []), ...(q.redirects ?? [])].map((x) => [x.from, x.to]));
      const paginas = new Map((q.pages ?? []).map((p) => [p.title, p]));
      for (const clave of parte) {
        let t = clave.slice(3);
        for (let i = 0; i < 4 && cambios.has(t); i++) t = cambios.get(t);
        const p = paginas.get(t);
        pedidos.get(clave)(p?.thumbnail && !NO_ES_FOTO.test(p.pageimage) ? { src: p.thumbnail.source, archivo: p.pageimage, titulo: p.title } : null);
      }
    } catch (e) {
      console.warn('Wikipedia:', e.message);
      for (const clave of parte) { portadas.delete(clave); pedidos.get(clave)(null); }
    }
  })));
}

/** Foto de otro bien igual o parecido, o del municipio. Nunca es el bien subastado. */
export async function orientativa(s, l, municipio) {
  const xs = await Promise.all(articulos(s, l, municipio).map(portadaDe));
  return xs.find(Boolean) ?? null;
}
export const fotoDe = (articulo) => portadaDe(`en:${articulo}`);

/** Autor y licencia de una foto orientativa: hay que citarlos junto a ella. */
export async function credito(archivo) {
  const enlace = `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(archivo)}`;
  try {
    const { query: q } = await wiki('en', `prop=imageinfo&iiprop=extmetadata&iiextmetadatafilter=Artist|LicenseShortName&titles=${encodeURIComponent(`File:${archivo}`)}`);
    const m = q.pages[0].imageinfo[0].extmetadata;
    const autor = new DOMParser().parseFromString(m.Artist?.value ?? '', 'text/html').body.textContent.trim().replace(/\s+/g, ' ').slice(0, 80);
    return { enlace, texto: [autor, m.LicenseShortName?.value, 'Wikimedia Commons'].filter(Boolean).join(', ') };
  } catch { return { enlace, texto: 'Wikimedia Commons' }; }
}

/** Reduce una foto para guardarla: 1100 px de lado como mucho y unos 300 KB. */
export async function reducir(archivo) {
  let bmp;
  try { bmp = await createImageBitmap(archivo, { imageOrientation: 'from-image' }); } catch { throw new Error(`${archivo.name || 'el archivo'} no es una imagen válida`); }
  const lienzo = document.createElement('canvas');
  for (let lado = 1100, calidad = 0.78; lado > 300; lado *= 0.8, calidad -= 0.05) {
    const e = Math.min(1, lado / Math.max(bmp.width, bmp.height));
    lienzo.width = Math.round(bmp.width * e);
    lienzo.height = Math.round(bmp.height * e);
    const c = lienzo.getContext('2d');
    c.fillStyle = '#fff';
    c.fillRect(0, 0, lienzo.width, lienzo.height);
    c.drawImage(bmp, 0, 0, lienzo.width, lienzo.height);
    const datos = lienzo.toDataURL('image/jpeg', calidad);
    if (datos.length <= 400_000) return datos;
  }
  throw new Error('la foto es demasiado grande');
}
