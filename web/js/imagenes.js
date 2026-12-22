// Imagenes: fotos propias, fachada del Catastro, vista aerea del IGN e ilustraciones.

// Cada clase de bien, con las palabras que la delatan. El orden importa: gana la primera.
export const SUBTIPOS = {
  inmueble: {
    garaje: ['Garaje', /garaje|aparcamiento|parking/],
    trastero: ['Trastero', /trastero/],
    nave: ['Nave', /\bnave/],
    vivienda: ['Vivienda', /vivienda|\bpiso|\bcasa\b|chalet|apartamento|duplex|\batico|habitaciones/],
    local: ['Local u oficina', /\blocal|oficina|lonja|despacho/],
    terreno: ['Terreno', /solar\b|terreno|parcela|rustic|\bsuelo/],
    otro: ['Otro inmueble', null],
  },
  vehiculo: {
    moto: ['Moto', /\bmoto|ciclomotor|scooter|quad/],
    furgoneta: ['Furgoneta', /furgon|kangoo|berlingo|transporter|\bvito\b|\btransit\b|partner|sprinter/],
    camion: ['Camión', /camion|tractora|semirremolque|remolque/],
    barco: ['Embarcación', /embarcacion|barco|velero|lancha|yate|moto de agua/],
    coche: ['Coche', null],
  },
  pertenencia: {
    joyas: ['Joyas', /joya|anillo|reloj|\boro\b|diamante|collar|pulsera/],
    maquinaria: ['Maquinaria', /maquina|sierra|torno|carretilla|generador|herramienta/],
    mobiliario: ['Mobiliario', /mueble|mobiliario|\bsilla|\bmesas?\b|sofa/],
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
  for (const texto of [plano(l.descripcion), plano(s.titulo)]) {
    for (const [k, [, patron]] of Object.entries(clases)) if (patron?.test(texto)) return k;
  }
  return Object.keys(clases).at(-1);
}

// ---------------------------------------------------------------- Ilustraciones
// a: tono suave, b: tono principal, c: detalle claro. Los colores salen del CSS.
const ruedas = (...xs) => xs.map((x) => `<circle class="b" cx="${x}" cy="206" r="25"/><circle class="c" cx="${x}" cy="206" r="11"/>`).join('');
const ventanas = (x0, y0, cols, filas, w, h, dx, dy) => Array.from({ length: cols * filas }, (_, i) => `<rect class="c" x="${x0 + (i % cols) * dx}" y="${y0 + Math.floor(i / cols) * dy}" width="${w}" height="${h}" rx="2"/>`).join('');
const DIBUJOS = {
  vivienda: `<rect class="a" x="70" y="130" width="80" height="101"/><rect class="a" x="260" y="105" width="75" height="126"/><rect class="b" x="135" y="62" width="135" height="169" rx="3"/>${ventanas(153, 82, 3, 3, 24, 26, 38, 40)}<rect class="c" x="188" y="201" width="30" height="30"/>`,
  garaje: '<path class="b" d="M85 122 200 68l115 54v109H85z"/><rect class="c" x="125" y="140" width="150" height="91" rx="3"/><path class="m" d="M134 163h132M134 186h132M134 209h132"/>',
  trastero: '<rect class="a" x="95" y="75" width="210" height="156" rx="4"/><rect class="b" x="118" y="164" width="78" height="67" rx="3"/><rect class="b" x="206" y="150" width="78" height="81" rx="3"/><rect class="b" x="134" y="110" width="62" height="50" rx="3"/><path class="l" d="M118 188h78M206 176h78M134 128h62"/>',
  nave: '<path class="b" d="M75 231V92l62 38V92l62 38V92l62 38V92l64 38v101z"/><rect class="c" x="170" y="170" width="60" height="61"/><rect class="c" x="98" y="155" width="46" height="22" rx="2"/><rect class="c" x="256" y="155" width="46" height="22" rx="2"/>',
  local: '<rect class="a" x="85" y="60" width="230" height="60"/><rect class="b" x="85" y="112" width="230" height="119"/><path class="c" d="M78 104h244v14a20 20 0 0 1-40.600 0 20 20 0 0 1-40.700 0 20 20 0 0 1-40.700 0 20 20 0 0 1-40.700 0 20 20 0 0 1-40.600 0 20 20 0 0 1-40.700 0z"/><rect class="c" x="105" y="155" width="118" height="54" rx="3"/><rect class="c" x="245" y="155" width="48" height="76" rx="3"/>',
  terreno: '<circle class="c" cx="300" cy="82" r="24"/><path class="a" d="M0 180q100-70 200-20t200-15v155H0z"/><path class="b" d="M0 215q110-45 220-10t180-15v110H0z"/><path class="l" d="M60 300 165 208M160 300l45-88M260 300l-15-84M360 300l-75-88"/><path class="b" d="M100 185v-32"/><circle class="b" cx="100" cy="140" r="24"/><rect class="b" x="96" y="150" width="8" height="50"/>',
  otro: '<path class="a" d="M200 78 305 122 200 166 95 122z"/><path class="b" d="M95 122 200 166v75L95 195z"/><path class="b" opacity=".78" d="M305 122 200 166v75l105-46z"/><path class="c" d="m147 100 105 44v26l-22-9v-18L126 109z"/>',
  coche: `<path class="b" d="M62 208v-34q1-15 21-18l45-7 37-36q8-8 20-8h64q13 0 21 9l31 35 26 7q16 4 16 20v32z"/><path class="c" d="m147 148 27-26q3-3 8-3h25v29zM219 119h27q6 0 10 5l21 24h-58z"/>${ruedas(122, 283)}`,
  furgoneta: `<path class="b" d="M58 208V104q0-15 15-15h177q11 0 17 9l33 48 28 8q12 4 12 17v37z"/><path class="c" d="M236 107h14l27 40h-41z"/><path class="l" d="M222 92v112"/>${ruedas(115, 285)}`,
  camion: `<rect class="a" x="48" y="75" width="190" height="125" rx="4"/><path class="b" d="M248 112h45q9 0 14 8l28 42v46h-87zM48 196h290v12H48z"/><path class="c" d="M264 127h27l24 36h-51z"/>${ruedas(98, 156, 292)}`,
  moto: '<circle class="t" cx="112" cy="196" r="35"/><circle class="t" cx="288" cy="196" r="35"/><path class="t" d="m112 196 46-46h74l56 46M232 150l24-44h28"/><path class="b" d="M168 130q34-24 74 0l-10 30h-58zM116 128h56l-6 20h-34zM170 165h54l-10 34h-38z"/>',
  barco: '<path class="b" d="M75 186h250l-34 44H112z"/><path class="t" d="M200 62v122"/><path class="a" d="m212 68 82 104h-82z"/><path class="c" d="m188 88-68 84h68z"/><path class="m" d="M40 254q20-12 40 0t40 0 40 0 40 0 40 0 40 0 40 0 40 0"/>',
  joyas: '<circle class="t" cx="200" cy="178" r="56"/><path class="b" d="M160 78h80l24 28-64 60-64-60z"/><path class="l" d="M136 106h128M182 106l18 58 18-58-18-28z"/>',
  maquinaria: '<circle class="d" cx="200" cy="150" r="74"/><circle class="b" cx="200" cy="150" r="64"/><circle class="c" cx="200" cy="150" r="26"/>',
  mobiliario: '<path class="a" d="M125 85q0-15 15-15h120q15 0 15 15v85H125z"/><path class="b" d="M92 140q0-17 17-17t17 17v35h148v-35q0-17 17-17t17 17v75H92z"/><path class="b" d="M108 215h14v18h-14zM278 215h14v18h-14z"/>',
  electronica: '<rect class="b" x="105" y="75" width="190" height="124" rx="8"/><rect class="c" x="117" y="87" width="166" height="100" rx="3"/><path class="b" d="M75 209h250l-14 20H89z"/>',
  derechos: '<path class="b" d="M130 58h100l45 45v132H130z"/><path class="a" d="M230 58v45h45z"/><path class="l" d="M152 128h100M152 150h100M152 172h62"/><circle class="c" cx="240" cy="200" r="17"/>',
};

export const ilustracion = (clase, tipo) => `<svg class="ilustracion ${tipo}" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect class="f" width="400" height="300"/><rect class="s" y="231" width="400" height="69"/>${DIBUJOS[clase] ?? DIBUJOS.otro}</svg>`;

// ---------------------------------------------------------------- Imagenes oficiales
const REF = /^\d{7}[A-Z]{2}\d{4}[A-Z](\d{4}[A-Z]{2})?$/i;
export const refCatastral = (l) => (l.tipo === 'inmueble' && REF.test(l.detalles?.referencia_catastral ?? '') ? l.detalles.referencia_catastral.toUpperCase() : null);
export const fachada = (ref) => `https://ovc.catastro.meh.es/OVCServWeb/OVCWcfLibres/OVCFotoFachada.svc/RecuperarFotoFachadaGet?ReferenciaCatastral=${ref.slice(0, 14)}`;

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
