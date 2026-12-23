import { datos, MODO_PRUEBA } from './datos.js?v=35';
import { SUBTIPOS, subtipo, clasesDe, refCatastral, exterior, usarClaveGoogle, probarClave, situar, aerea, orientativa, fotoDe, credito, reducir, oficiales } from './imagenes.js?v=35';
import { ORIGEN, FILTRO_VACIO, LOCAL, cumple, deposito, distancia, precioDe, provDe, quizaTerminada, boletinesSinLeer, caminoDe, problemasDeFuentes, salida, semaforo, sinAcentos, situacion, usarCoordenadas } from './calculos.js?v=35';
import { CLASES_BANCO, DIAS_REVISION, PROVINCIAS_BANCO, conPrecio, deBanco, enIdealista, porRevisar, portalDe, portales, preciosDe, revisadoEl, ultimoCambio } from './bancos.js?v=35';
import { FASES, FASES_BANCO, calendario, coste, parecidas, pujaMaxima, riesgos, tablaExcel, tramosJudiciales } from './estudio.js?v=35';
import { enCanarias, pintarMapa } from './mapa.js?v=35';
import { abrirPasoAPaso, necesitaPasos } from './oficial.js?v=35';
import { faltanBusquedas, programaDeGoogle } from './correos.js?v=35';
import { SUPABASE_URL, SUPABASE_CLAVE_PUBLICA } from './config.js?v=35';
import { combinar, esDelPortal, leerTexto, provinciaProbable } from './rellenar.js?v=35';
import { busquedas, estimarCoche, estimarVivienda, fichaCatastro, usarPrecios } from './mercado.js?v=35';

const DIA = 86_400_000;
const MAX_FOTOS = 8;
const POR_PAGINA = 48;
const app = document.getElementById('app');
const TIPOS = { inmueble: 'Inmueble', vehiculo: 'Vehículo', pertenencia: 'Pertenencia', sin_clasificar: 'Sin detalles' };
const FUENTES = { boe_api: 'Anuncios del BOE', boe_alertas: 'Alertas del Portal de Subastas', aeat: 'Agencia Tributaria', seg_social: 'Seguridad Social', atc: 'Agència Tributària de Catalunya', cido: 'Ayuntamientos y organismos catalanes (CIDO)', placsp: 'Ayuntamientos y organismos de España (Plataforma de Contratación)', placsp_autonomicas: 'Organismos con plataforma autonómica', decomisos: 'Fondo de Bienes Decomisados', aduanas: 'Aduanas', patrimonio_estado: 'Patrimonio del Estado (Hacienda)', bizkaia: 'Hacienda Foral de Bizkaia', caceres: 'Diputación de Cáceres', base_tarragona: 'BASE, Diputació de Tarragona', defensa: 'Ministerio de Defensa (INVIED)', boletines: 'Boletines provinciales y autonómicos', manual: 'Alta manual' };
// `busca` es como se llama en la pregunta «¿Qué buscas?».
const SECCIONES = {
  inmuebles: { nombre: 'Inmuebles', busca: 'Pisos, casas y locales', tipo: 'inmueble', foto: 'Girona' },
  vehiculos: { nombre: 'Vehículos', busca: 'Coches, motos y otros vehículos', tipo: 'vehiculo', foto: 'Used car' },
  pertenencias: { nombre: 'Otros objetos', busca: 'Otros objetos', tipo: 'pertenencia', foto: 'Flea market' },
  bancos: { nombre: 'Pisos de bancos', busca: 'Pisos de bancos, sin subasta', foto: 'Lleida' },
  favoritas: { nombre: 'Guardadas' },
  clasificar: { nombre: 'Anuncios sin detalles', tipo: 'sin_clasificar' },
};
const MENU = [
  ['inicio', 'Buscar', 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l5 5', ['inicio', 'inmuebles', 'vehiculos', 'pertenencias', 'bancos', 'clasificar']],
  ['favoritas', 'Guardadas', 'M12 20.500S3.500 15.400 3.500 9.300A4.700 4.700 0 0 1 12 6.600a4.700 4.700 0 0 1 8.500 2.700c0 6.100-8.500 11.200-8.500 11.200z', ['favoritas']],
  ['ajustes', 'Ajustes', 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4', ['ajustes', 'fuentes', 'ayuntamientos']],
];
// Portales con vehiculos que no dejan copiar sus anuncios o sus fotos: solo se enlazan.
const OTROS_PORTALES = [
  ['Escrapalia', 'https://www.escrapalia.com/es/categoria/vehiculos', 'Vende los vehículos decomisados y los de algunas diputaciones y empresas públicas, además de coches de empresas.'],
  ['IAG Auction', 'https://iagauction.com/es/lotes/vehiculos', 'Vende los vehículos retirados del Ayuntamiento de Madrid y de otros organismos, además de coches de empresas.'],
  ['Portal de Subastas del BOE', 'https://subastas.boe.es/subastas_ava.php', 'Juzgados, Hacienda y muchos ayuntamientos. Tus alertas de este portal llegan al correo.'],
];
// Organismos que no dejan leer su web. En el panel su color sale de los datos guardados (`caminoDe`): verde si sus subastas llegan por
// otra via, naranja si llegan en parte o con las alertas del correo, y rojo si no llegan. `es`: su nombre, sin acentos; `boe`: anuncia
// cada subasta en el BOE; `portal`: subasta en su portal; `boletin`: las publica en un boletin que si se lee; `parte`: que llega y que no; `provs`: provincias de su boletin; `por`: fuente que las trae (`entero`: todas).
const NO_ENTRA = 'No deja entrar al servidor que hace las lecturas. Desde tu navegador sí se abre.', NO_DEJA = 'Prohíbe la lectura automática.', CON_IA = 'Prohíbe expresamente la lectura con IA.', BLOQUEA = 'Bloquea la lectura automática.', CORTA = 'Su web corta la conexión con programas.', EN_BOE = 'En su web no da la lista de bienes.', SIN_LISTA = 'No he encontrado una lista de subastas en su web.',
  PERSONA = 'Comprueba que quien entra es una persona.';
const SIN_ACCESO = [
  ['Portal de Subastas del BOE', 'https://subastas.boe.es/subastas_ava.php', 'Prohíbe la lectura automática. Las de juzgados y Hacienda llegan solas por el BOE, sin decir qué se vende.', { portal: true }],
  ['Agència Tributària de Catalunya', 'https://atc.gencat.cat/', NO_DEJA, { boe: true, es: /tributaria de catal/ }],
  ['INCASÒL, suelo de la Generalitat', 'https://incasol.gencat.cat/', NO_DEJA, { es: /incasol|institut catala del sol/ }],
  ['ORGT, Diputació de Barcelona', 'https://orgt.diba.cat/es/Informacio/Subhastes/subhastes', EN_BOE, { portal: true, es: /\borgt\b|organisme de gestio tributaria/ }],
  ['XALOC, Diputació de Girona', 'https://www.xalocgirona.cat/seu-electronica/informacio-publica/seu-electronica-subhastes-xaloc', EN_BOE, { boe: true, es: /xaloc/ }],
  ['Hacienda Foral de Bizkaia', 'https://www.bizkaia.eus/es/subastas', 'Pide escribir el código de una imagen para comprobar que eres una persona.', { es: /foral de bizkaia/ }],
  ['Hacienda Foral de Gipuzkoa', 'https://www.gipuzkoa.eus/es/web/ogasuna/subastas', CON_IA, { es: /foral de gipuzkoa/ }],
  ['Hacienda Foral de Álava', 'https://web.araba.eus/es/hacienda', SIN_LISTA, { boletin: 'boletín de Álava', es: /foral de alava/ }],
  ['Hacienda Foral de Navarra', 'https://www.navarra.es/es/tramites/on/-/line/subastas-de-hacienda', EN_BOE, { boe: true, es: /(?:hacienda|comunidad) foral.*navarra/ }],
  ['Suma, Diputación de Alicante', 'https://www.suma.es/procedimiento-subastas', NO_DEJA, { boe: true, es: /\bsuma\b.*(?:tributaria|alicante)/ }],
  ['Patronato de Recaudación de Málaga', 'https://www.prpmalaga.es/', BLOQUEA, { boe: true, es: /patronato de recaudacion.*malaga|malaga.*patronato de recaudacion/ }],
  ['Diputación de Cáceres', 'https://oargt.dip-caceres.es/subastas-y-enajenaciones/', 'Su web corta la conexión desde donde se hace la lectura.', { boe: true, es: /(?:recaudacion|diputacion).*caceres/ }],
  ['Diputación de Jaén', 'https://www.dipujaen.es/conoce-diputacion/areas-organismos-empresas/recaudacion/informacion-contribuyente/subastas.html', EN_BOE, { boe: true, es: /diputacion.*jaen/ }],
  ['OPAEF, Diputación de Sevilla', 'https://www.opaef.es/', EN_BOE, { boe: true, es: /opaef|diputacion.*sevilla/ }],
  ['Organismo de Recaudación de Badajoz', 'https://oar.dip-badajoz.es/subastas', 'Su web no responde a programas.', { boe: true, es: /(?:recaudacion|diputacion).*badajoz/ }],
  ['REGTSA, Diputación de Salamanca', 'https://www.regtsa.es/', SIN_LISTA, { boe: true, es: /regtsa|diputacion.*salamanca/ }],
  ['Agència Tributària de les Illes Balears', 'https://sede.atib.es/cva/tramites/contenido/Subastas', 'La página solo carga en un navegador: un programa la recibe vacía.', { boe: true, es: /tributaria.*(?:illes|islas) balear/ }],
  ['Agència Tributària Valenciana', 'https://atv.gva.es/', CON_IA, { es: /tributaria valenciana/ }],
  ['Agencia Tributaria Canaria', 'https://www3.gobiernodecanarias.org/tributos/atc/', SIN_LISTA, { boe: true, es: /tributaria canaria/ }],
  ['Junta de Extremadura', 'https://www.juntaex.es/w/5113', 'Explica el trámite, pero no da la lista de lo que vende.', { es: /junta de extremadura/, parte: 'Las ventas de URVIPEXSA, su empresa pública de vivienda, sí llegan por la Plataforma de Contratación. Las que solo anuncia la Junta en su diario oficial, no.' }],
  ['Junta de Castilla-La Mancha', 'https://www.castillalamancha.es/print/69606', CORTA, { es: /junta de comunidades de castilla/ }],
  ['Adif, inmuebles ferroviarios', 'https://www.adif.es/', BLOQUEA, { es: /\badif\b|administrador de infraestructuras ferroviarias/ }],
  ['SEPES, suelo del Estado', 'https://www.sepes.es/', 'El certificado de seguridad de su web no es válido para un programa.', { es: /\bsepes\b|empresarial.*suelo/ }],
  ['SEGIPSA, inmuebles del Estado', 'https://www.segipsa.es/', CON_IA, { por: 'patrimonio_estado', es: /segipsa/ }],
  // Boletines provinciales y autonomicos: ahi anuncian sus ventas los ayuntamientos pequenos.
  ...[
    ['Alicante', 'https://sede.diputacionalicante.es/consultas-bop/', NO_ENTRA, { provs: ['03'] }],
    ['Asturias', 'https://miprincipado.asturias.es/bopa', NO_ENTRA, { provs: ['33'] }],
    ['Valladolid', 'https://bop.sede.diputaciondevalladolid.es/', NO_ENTRA, { provs: ['47'] }],
    ['Salamanca', 'https://sede.diputaciondesalamanca.gob.es/BOP/', NO_ENTRA, { provs: ['37'] }],
    ['Pontevedra', 'https://boppo.depo.gal/', NO_ENTRA, { provs: ['36'] }],
    ['Navarra', 'https://bon.navarra.es/', NO_ENTRA, { provs: ['31'], boe: true }],
    ['Badajoz', 'https://www.dip-badajoz.es/bop/', NO_DEJA, { provs: ['06'] }], ['Girona', 'https://ssl4.ddgi.cat/bopV1/', NO_DEJA, { por: 'cido', entero: true }], ['Lleida', 'https://bop.diputaciolleida.cat/', NO_DEJA, { por: 'cido', entero: true }], ['Tarragona', 'https://www.dipta.cat/ebop/', NO_DEJA, { por: 'cido', entero: true }],
    ['Málaga', 'https://www.bopmalaga.es/', NO_DEJA, { provs: ['29'] }], ['Toledo', 'https://bop.diputoledo.es/', NO_DEJA, { provs: ['45'] }], ['Segovia', 'https://www.dipsegovia.es/bop', NO_DEJA, { provs: ['40'] }], ['Las Palmas', 'https://www.boplaspalmas.net/', NO_DEJA, { provs: ['35'] }],
    ['Illes Balears', 'https://www.caib.es/eboibfront/es/', NO_DEJA, { provs: ['07'] }],
    ['Almería', 'https://www.dipalme.org/bop', PERSONA, { provs: ['04'] }], ['Bizkaia', 'https://www.bizkaia.eus/es/bob', PERSONA, { provs: ['48'] }],
    ['Jaén', 'https://bop.dipujaen.es/', NO_ENTRA, { provs: ['23'] }], ['La Rioja', 'https://web.larioja.org/bor-portada', NO_ENTRA, { provs: ['26'] }], ['Cuenca', 'https://www.dipucuenca.es/boletin', NO_ENTRA, { provs: ['16'] }], ['Burgos', 'https://bopbur.diputaciondeburgos.es/', CORTA, { provs: ['09'] }], ['Albacete', 'https://bop.dipualba.es/', NO_DEJA, { provs: ['02'] }],
    ['Extremadura', 'https://doe.juntaex.es/', CON_IA, { provs: ['06', '10'] }], ['Castilla-La Mancha', 'https://docm.jccm.es/', NO_DEJA, { provs: ['02', '13', '16', '19', '45'] }], ['la Generalitat Valenciana', 'https://dogv.gva.es/es/alertas-del-diari-oficial', NO_DEJA + ' Ofrece avisos por correo si te apuntas en su web.', { provs: ['03', '12', '46'] }],
    ['Gipuzkoa', 'https://egoitza.gipuzkoa.eus/', CON_IA, { provs: ['20'] }],
    ['Palencia', 'https://www.diputaciondepalencia.es/servicios/boletin-oficial-provincia', 'Solo publica el boletín en PDF y prohíbe que lo lea un programa.', { provs: ['34'], boe: true }],
  ].map(([n, ...resto]) => [`Boletín de ${n}`, ...resto]),
];
const CORAZON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.500S3.500 15.400 3.500 9.300A4.700 4.700 0 0 1 12 6.600a4.700 4.700 0 0 1 8.500 2.700c0 6.100-8.500 11.200-8.500 11.200z"/></svg>';

let subastas = [];
let descartadas = new Set(); // identificadores, para no volver a guardarlas
let fotos = [];
let lecturas = [];
let provincias = [];
let municipios = new Map();
const filtros = {}; // por seccion
const mostradas = {}; // cuantas tarjetas se ensenan en cada seccion
const enMapa = {}; // secciones que se estan viendo en el mapa
const enBancos = { clase: 'vivienda', prov: ORIGEN.cod.slice(0, 2), muni: '', max: '', m2: '' }; // lo que se busca en Bancos
const enFavoritas = { fase: 'todas', tabla: false };
/** Desde cuando es "nueva" una subasta: la visita anterior, no una recarga de hace un rato. */
const visita = (() => {
  try {
    const v = JSON.parse(localStorage.getItem('visita') ?? '{}'), ahora = Date.now();
    const r = ahora - (v.ahora ?? 0) > 3 * 3_600_000 ? { antes: v.ahora ?? null, ahora } : v;
    localStorage.setItem('visita', JSON.stringify(r));
    return r.antes;
  } catch { return null; }
})();
const pueblos = { q: '', prov: '', con: '', tope: 60 }; // filtros de la lista de ayuntamientos
let claveMapas = '';
let panelAbierto = false;

// ---------------------------------------------------------------- Utilidades
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const urlSegura = (u) => (/^https?:\/\//i.test(u ?? '') ? esc(u) : null);
const eur = (n) => (n == null ? null : new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', minimumFractionDigits: Number.isInteger(Number(n)) ? 0 : 2, maximumFractionDigits: 2, useGrouping: 'always' }).format(n));
const zona = { timeZone: 'Europe/Madrid' };
const fecha = (f) => (f ? new Intl.DateTimeFormat('es-ES', { ...zona, day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(f)) : null);
const diaCorto = (f) => (f ? new Intl.DateTimeFormat('es-ES', { ...zona, day: 'numeric', month: 'short' }).format(new Date(f)) : null);
const miles = (n) => Number(n).toLocaleString('es-ES', { useGrouping: 'always' });
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
const provincia = (cod) => provincias.find((p) => p.cod === cod);
/** Lo que se subasta de verdad, sin los inmuebles de bancos guardados a mano. */
const deSubasta = () => subastas.filter((s) => !deBanco(s));
const buscarSubasta = (id) => subastas.find((s) => s.id === Number(id));
const fotosDe = (id) => fotos.filter((f) => f.subasta_id === id);
/** El INE escribe "Selva del Camp, La"; aqui, "La Selva del Camp". */
const natural = (n) => n?.split('/').map((x) => { const [b, art] = x.split(', '); return art ? (art.endsWith("'") ? art + b : `${art} ${b}`) : b; }).join('/');
const nombreLugar = (l) => {
  if (!l.cod_provincia && l.prov_probable) return `Probablemente en ${provincia(l.prov_probable)?.nombre}`;
  const p = provincia(l.cod_provincia)?.nombre;
  const m = natural(municipios.get(l.cod_municipio));
  return m && p && m !== p ? `${m}, ${p}` : m ?? p ?? 'Ubicación por revisar';
};

/** Aviso breve. `boton` es opcional: { texto, accion, id }. */
function avisar(texto, error = false, boton = null) {
  const a = document.getElementById('aviso');
  a.innerHTML = `<span>${esc(texto)}</span>${boton ? `<button data-accion="${boton.accion}" data-id="${boton.id}">${esc(boton.texto)}</button>` : ''}`;
  a.className = error ? 'visible error' : 'visible';
  clearTimeout(avisar.t);
  avisar.t = setTimeout(() => (a.className = ''), error || boton ? 7000 : 3000);
}

const intentar = async (fn) => {
  try { return await fn(); } catch (e) { console.error(e); avisar(`No se ha podido completar: ${e.message}`, true); }
};

const cierre = (s) => Math.max(...[s.fin, s.celebracion].filter(Boolean).map((f) => +new Date(f)), -Infinity);
const limite = (s) => (s.fin ?? s.celebracion ? +new Date(s.fin ?? s.celebracion) : null);

function estado(s) {
  if (s.estado !== 'activa') return s.estado;
  const c = cierre(s);
  if (c === -Infinity) return 'sin fecha';
  if (c < Date.now()) return 'finalizada';
  if (s.fin && new Date(s.fin) < Date.now()) return 'plazo cerrado';
  if (s.inicio && new Date(s.inicio) > Date.now()) return 'próxima';
  return 'abierta';
}
const terminada = (s) => ['finalizada', 'cancelada'].includes(estado(s));

/** fecha: cuando es; resta: lo que queda. */
function plazo(s) {
  const e = estado(s);
  if (e === 'sin fecha') return { fecha: 'Fecha por confirmar', resta: '', clase: 'apagado' };
  if (e === 'próxima') return { fecha: `Abre el ${diaCorto(s.inicio)}`, resta: '', clase: '' };
  if (e === 'plazo cerrado') return { fecha: 'Plazo cerrado', resta: `acto el ${diaCorto(s.celebracion)}`, clase: 'apagado' };
  if (e === 'cancelada') return { fecha: 'Retirada o cancelada', resta: '', clase: 'apagado' };
  if (e !== 'abierta') return { fecha: e[0].toUpperCase() + e.slice(1), resta: '', clase: 'apagado' };
  const ms = limite(s) - Date.now();
  const d = Math.floor(ms / DIA), h = Math.floor((ms % DIA) / 3_600_000), m = Math.floor((ms % 3_600_000) / 60_000);
  const resta = d > 2 ? `quedan ${d} días` : d ? `quedan ${d} d ${h} h` : h ? `quedan ${h} h ${m} min` : `quedan ${m} min`;
  return { fecha: s.fin ? `Hasta el ${diaCorto(s.fin)}` : `Subasta el ${diaCorto(s.celebracion)}`, resta, clase: ms < 3 * DIA ? 'urgente' : '' };
}

function diasParaBorrar(s) {
  if (estado(s) !== 'finalizada') return null;
  const c = cierre(s), fin = c > -Infinity ? c + 30 * DIA : Date.parse(s.borrar_el); // sin fecha, el dia que calcula la base de datos
  return Number.isNaN(fin) ? null : Math.max(0, Math.ceil((fin - Date.now()) / DIA));
}

const clavesDe = (l) => {
  const d = l.detalles ?? {};
  return [d.superficie && `${miles(d.superficie)} m²`, d.anio && (d.anio_estimado ? `hacia ${d.anio}` : d.anio), d.kilometros && `${miles(d.kilometros)} km`, d.combustible].filter(Boolean);
};
/** Lo que se vende cuando no es la propiedad entera: cambia por completo el valor. */
const parteDe = (l) => {
  const { parte, derecho } = l.detalles ?? {};
  return [parte && `Solo ${parte}`, derecho && (parte ? derecho.toLowerCase() : derecho)].filter(Boolean).join(', ');
};
const claseDe = (s, l) => SUBTIPOS[l.tipo]?.[subtipo(s, l)]?.[0] ?? TIPOS[l.tipo];

// ---------------------------------------------------------------- Marco
/** Franja amarilla con el titulo. Si ''solapa'', lo primero de la pagina se monta sobre ella. */
const franja = (titulo, texto = '', { solapa = false, boton = '' } = {}) => `<div class="hero fina${solapa ? ' solapa' : ''}"><div><div><h1>${titulo}</h1>${texto ? `<p>${texto}</p>` : ''}</div>${boton}</div></div>`;

/** Apartado que se abre al pulsar su titulo. */
const plegado = (titulo, contenido, { id = '', junto = '', abierto = false } = {}) => `<details class="lote plegado" ${id ? `id="${id}"` : ''} ${abierto ? 'open' : ''}><summary><h2>${titulo}</h2>${junto}</summary>${contenido}</details>`;

function marco(seccion, contenido, antes = '') {
  app.innerHTML = `
    ${MODO_PRUEBA ? '<p class="prueba">Modo de prueba: los anuncios marcados como EJEMPLO son inventados. Lo que cambies se guarda solo en este navegador.</p>' : ''}
    <header><div class="cabecera">
      <a class="marca" href="#/inicio">Subastas</a>
      <nav aria-label="Menú">${MENU.map(([k, nombre, dibujo, suyas]) => `<a href="#/${k}" ${suyas.includes(seccion) ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${dibujo}"/></svg>${nombre}</a>`).join('')}</nav>
    </div></header>
    ${antes}
    <main>${contenido}</main>
    <footer><details><summary>De dónde salen los datos</summary><p>BOE, Seguridad Social, Plataforma de Contratación del Sector Público, Agencia Tributaria, Plan Nacional sobre Drogas, Patrimonio del Estado, Defensa, BASE (Tarragona), boletines provinciales y CIDO (Diputació de Barcelona, CC BY). Precios por m²: Idealista. Coordenadas: Wikidata. Mapa: IGN, CC-BY 4.0 scne.es.</p></details></footer>`;
}
// Las fotos se piden solo cuando la tarjeta se acerca a la pantalla.
const vigia = new IntersectionObserver((entradas) => {
  for (const { target, isIntersecting } of entradas) {
    if (!isIntersecting) continue;
    vigia.unobserve(target);
    const img = target.querySelector('img[data-para], img[data-articulo]');
    if (img) ponerFoto(img);
  }
}, { rootMargin: '400px' });
new MutationObserver(() => {
  for (const img of document.querySelectorAll('img[data-para]:not([data-visto]), img[data-articulo]:not([data-visto])')) { img.dataset.visto = ''; vigia.observe(img.parentElement); }
}).observe(app, { childList: true, subtree: true });

/** Foto real del exterior si la hay; si no, una orientativa y marcada como tal. */
async function ponerFoto(img, saltarReal = false) {
  if (img.dataset.articulo) {
    const x = await fotoDe(img.dataset.articulo);
    if (x) { img.src = x.src; img.hidden = false; }
    return;
  }
  const s = buscarSubasta(img.dataset.para);
  const l = s?.lotes.find((x) => x.numero === Number(img.dataset.lote)) ?? s?.lotes[0];
  if (!l) return;
  const ref = saltarReal ? null : [l, ...s.lotes].map(refCatastral).find(Boolean);
  const xs = ref ? await exterior(ref) : [];
  const real = xs.find((y) => y.origen === s.seguimiento?.portada) ?? xs[0];
  const x = real ?? await orientativa(s, l, municipios.get(l.cod_municipio));
  if (!x) return img.remove();
  img.dataset.real = real ? '1' : '';
  img.src = x.src;
  img.hidden = false;
  const nota = img.parentElement.querySelector('.nota');
  nota.textContent = real ? '' : l.tipo === 'inmueble' ? 'Foto del municipio' : 'Foto orientativa';
  nota.hidden = !!real;
}

const DIBUJOS = { inmueble: 'M3 11l9-7 9 7M5 9.5V20h14V9.5M10 20v-6h4v6', vehiculo: 'M3 17v-4l2-1 2-5h10l2 5 2 1v4zM6 17v2M18 17v2M5 12h14', pertenencia: 'M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8', sin_clasificar: 'M6 3h9l4 4v14H6zM9 12h7M9 16h5' };
const hueco = (s, l) => `<span class="hueco"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${DIBUJOS[l.tipo] ?? DIBUJOS.pertenencia}"/></svg>${esc(claseDe(s, l))}</span>`;

/** Portada: la foto propia elegida o, en su defecto, la que se busque al verla. */
function portada(s, l) {
  const elegida = s.seguimiento?.portada ?? '';
  const propias = fotosDe(s.id);
  const propia = propias.find((f) => elegida === `foto:${f.id}`) ?? (['catastro', 'google'].includes(elegida) ? null : propias[0]);
  if (propia) return `<img src="${esc(propia.datos)}" alt="">`;
  const [oficial] = ['catastro', 'google'].includes(elegida) ? [] : oficiales(l);
  if (oficial) return `${hueco(s, l)}<img src="${esc(oficial)}" alt="" referrerpolicy="no-referrer" data-oficial>`;
  return `${hueco(s, l)}${l.tipo === 'sin_clasificar' ? '' : `<img alt="" hidden data-para="${s.id}" data-lote="${l.numero}"><span class="nota" hidden></span>`}`;
}

const tieneFoto = (s) => fotosDe(s.id).length > 0 || s.lotes.some((l) => refCatastral(l) || oficiales(l).length);

/** Los datos que mas pesan al decidir y que el anuncio no trae. */
const CLAVES_DE = { vehiculo: { anio: 'año', kilometros: 'km', combustible: 'combustible' }, inmueble: { superficie: 'superficie' } };
const faltan = (l) => Object.entries(CLAVES_DE[l.tipo] ?? {}).filter(([k]) => !l.detalles?.[k]).map(([, t]) => t);
const SIN = 'sin publicar';
const lejos = (l) => { const d = distancia(l); return d && (d.aprox ? `a unos ${d.km} km` : d.km ? `a ${d.km} km` : 'en tu pueblo'); };
const porPrecio = (s) => (a, b) => (precioDe(s, a) ?? Infinity) - (precioDe(s, b) ?? Infinity) || a.numero - b.numero;

// ---------------------------------------------------------------- Precio de mercado
/** Lo que se sabe sin consultar nada: el precio que apuntaste o la estimacion de la vivienda. */
function mercadoRapido(s, l) {
  const mio = s.seguimiento?.precio_mercado;
  if (mio) return { valor: Number(mio), mio: true };
  const x = estimarVivienda(l, subtipo(s, l));
  return x?.local && x.fraccion === 1 ? x : null; // sin dato del municipio o solo una parte, la cifra engaña
}
/** Cuanto queda por debajo del mercado saliendo por el precio de salida, sumando las cargas. */
function rebaja(s, l, valor) {
  const sal = precioDe(s, l);
  return sal == null || !valor ? null : Math.round((1 - (sal + Number(l.detalles?.cargas ?? 0)) / valor) * 100);
}
const textoRebaja = (r) => (r == null ? '' : r > 0 ? `${r} % por debajo` : r < 0 ? `${-r} % por encima` : 'igual que la salida');

function lineaMercado(s, l) {
  const m = mercadoRapido(s, l);
  if (!m) return '';
  const r = rebaja(s, l, m.valor);
  return `<span class="mercado">Mercado: ${m.mio ? '' : 'unos '}${eur(m.valor)}${r == null ? '' : ` <b class="${r > 0 ? 'bien' : ''}">${textoRebaja(r)}</b>`}</span>`;
}

async function loteMercado(s, l) {
  const clase = subtipo(s, l), d = l.detalles ?? {}, ref = l.tipo === 'inmueble' ? refCatastral(l) : null;
  const municipio = natural(municipios.get(l.cod_municipio)), prov = provincia(l.cod_provincia)?.nombre;
  const cat = ref ? await fichaCatastro(ref) : null;
  const m2 = d.superficie || cat?.m2;
  let cifra = '', nota = 'Para este tipo de bien no hay una cifra fiable. Compara con anuncios parecidos en los enlaces.', valor = null;
  if (clase === 'vivienda') {
    const x = estimarVivienda(l, clase, m2);
    if (x) {
      if (x.local && x.fraccion === 1) valor = x.valor;
      cifra = `Unos ${eur(x.valor)}`;
      nota = `${miles(x.m2)} m²${d.superficie ? '' : ' según el Catastro'} por ${eur(x.eurM2)}/m², el precio medio de los anuncios en ${x.local ? municipio : `la provincia de ${prov} (Idealista no da el dato de ${municipio ?? 'este municipio'})`} según Idealista, ${mesFoto(x.fecha)}.${x.local ? '' : ' En los pueblos pequeños suele ser bastante menos: tómalo como techo.'}${x.fraccion < 1 ? ` Solo por la parte que se vende (${d.parte}); una parte suelta suele valer bastante menos.` : ''} No tiene en cuenta la calle, el estado ni si está ocupada.`;
    } else nota = d.derecho ? `Se vende ${d.derecho.toLowerCase()}, no la propiedad completa: una media por m² no sirve.` : !m2 ? 'Falta la superficie. Si la encuentras, ponla en «Corregir» y se calculará sola.' : 'No hay precio por m² para esta zona.';
  } else if (l.tipo === 'vehiculo' && ['coche', 'furgoneta'].includes(clase)) {
    const x = await estimarCoche(l);
    if (x) {
      // Hacienda queda muy por debajo del mercado: no sirve para calcular rebajas.
      cifra = `<small>Mínimo de Hacienda</small> ${eur(x.bajo)}${x.bajo === x.alto ? '' : ` a ${eur(x.alto)}`}`;
      nota = `Tabla de Hacienda de 2026 para un ${esc([d.marca, d.modelo].filter(Boolean).join(' '))} de ${d.anio_estimado ? 'hacia ' : ''}${d.anio}. No es el precio de mercado: en coches con años se queda muy corta. Mira los anuncios parecidos y guarda abajo el precio real.`;
    } else nota = d.anio ? 'La tabla de Hacienda no trae este modelo. Mira los anuncios parecidos.' : 'Sin el año no se puede calcular. Mira los anuncios parecidos.';
  }
  const r = rebaja(s, l, valor), sal = precioDe(s, l), cargas = Number(d.cargas ?? 0);
  const enlaces = busquedas(s, l, clase, municipio, prov, m2);
  return `${s.lotes.length > 1 ? `<h3>Lote ${l.numero}</h3>` : ''}
    ${cifra ? `<p class="precio">${cifra}</p>` : ''}
    ${r == null ? '' : `<p><b>${deBanco(s) ? 'El precio' : 'La salida'} está un ${textoRebaja(r)}</b> (${eur(sal)}${cargas ? ` más ${eur(cargas)} de cargas` : ''}).</p>`}
    <p class="ambito">${nota}</p>
    <p class="portales"><span>Ver anuncios parecidos:</span> ${enlaces.map(([n, u]) => `<a class="boton suave" href="${urlSegura(u)}" target="_blank" rel="noopener noreferrer">${n}</a>`).join('')}</p>`;
}

async function abrirMercado(id) {
  const s = buscarSubasta(id), caja = document.getElementById('mercado');
  caja.hidden = false;
  caja.innerHTML = '<h2>Precio de mercado</h2><p class="cargando">Calculando…</p>';
  caja.scrollIntoView({ behavior: 'smooth', block: 'center' });
  const lotes = s.lotes.filter((l) => l.tipo !== 'sin_clasificar').sort((a, b) => a.numero - b.numero).slice(0, 10);
  let partes;
  try { partes = await Promise.all(lotes.map((l) => loteMercado(s, l))); } catch (e) {
    console.error(e);
    partes = ['<p>No se ha podido calcular ahora. Vuelve a probar en un rato.</p>'];
  }
  if (!caja.isConnected) return;
  const mio = s.seguimiento?.precio_mercado;
  caja.innerHTML = `<h2>Precio de mercado</h2>${partes.join('') || '<p>Primero elige qué se subasta.</p>'}
    <form data-form="mercado" data-id="${s.id}" class="campos">
      <label>Precio que has visto en los anuncios (€)<input type="number" name="precio_mercado" min="1" step="0.01" value="${esc(mio)}"></label>
      <button class="boton">Guardar precio</button>
    </form><p class="ambito">El precio que guardes sustituye al estimado en los listados.</p>`;
}

/** "Bajó 5.000 € (4 %)" en los inmuebles de bancos. */
function cambioDePrecio(s) {
  const c = ultimoCambio(s);
  return c ? `<b class="${c.euros < 0 ? 'baja' : 'sube'}">${c.euros < 0 ? 'Bajó' : 'Subió'} ${eur(Math.abs(c.euros))} (${Math.abs(c.por).toLocaleString('es-ES')} %)</b>` : '';
}

/** Todas iguales: foto, que es, donde, precio, deposito y dias que quedan. */
function tarjeta(s, tipo) {
  const lotes = tipo ? s.lotes.filter((l) => l.tipo === tipo) : s.lotes;
  const l = [...lotes].sort(porPrecio(s))[0] ?? s.lotes[0];
  const p = plazo(s), sal = salida(s, l), dep = deposito(s, l), valor = l.valor_subasta, banco = deBanco(s);
  const claves = [claseDe(s, l), ...clavesDe(l), lotes.length > 1 && `${lotes.length} lotes`, banco && l.detalles?.vendido && 'ya no está a la venta'].filter(Boolean);
  const fav = !!s.seguimiento?.favorita, parte = parteDe(l), maximo = s.seguimiento?.puja_maxima, borrar = diasParaBorrar(s);
  const lugar = l.tipo === 'sin_clasificar' ? s.organismo : [nombreLugar(l), lejos(l)].filter(Boolean).join(', ');
  const cifra = (nombre, n) => `<span class="cifra">${nombre}${n == null ? ': sin publicar' : ` <b>${eur(n)}</b>`}</span>`;
  const enGuardadas = location.hash === '#/favoritas', porMercado = Object.values(filtros).some((f) => f.orden === 'margen');
  return `<li class="tarjeta">
    <a href="#/subasta/${s.id}">
      <span class="foto">${portada(s, l)}${p.clase === 'urgente' ? '<span class="urge">Termina pronto</span>' : visita && !banco && new Date(s.creada) > visita ? '<span class="urge nueva">Nueva</span>' : ''}</span>
      <span class="cuerpo">
        <strong>${esc(s.titulo)}</strong>
        <span class="claves">${claves.map(esc).join(', ')}</span>
        <span class="lugar">${esc(lugar)}</span>
        ${banco ? cifra('Precio', valor) : cifra(sal ? 'Puja desde' : valor == null ? 'Precio' : 'Valor', sal?.valor ?? valor)}
        ${banco ? `<span class="cifra">${cambioDePrecio(s) || `<span>Vende</span> ${esc(s.organismo)}`}</span>` : cifra('Depósito', dep?.valor)}
        <span class="cuando ${p.clase}">${banco ? (porRevisar(s) ? `Sin revisar desde el ${diaCorto(revisadoEl(s))}` : `Precio visto el ${diaCorto(revisadoEl(s))}`) : esc([p.fecha, p.resta].filter(Boolean).join(', '))}</span>
        ${parte ? `<span class="parte">${esc(parte)}</span>` : ''}
        ${enGuardadas || porMercado ? lineaMercado(s, l) : ''}
        ${enGuardadas && nombreFase(s) ? `<span class="parte fase-de">${nombreFase(s)}</span>` : ''}
        ${enGuardadas && maximo ? `<span class="claves">Tu máximo: ${eur(maximo)}${sal && Number(maximo) < sal.valor ? ', no llega a la salida' : ''}</span>` : ''}
        ${borrar != null ? `<span class="claves">Se borra ${borrar ? `en ${plural(borrar, 'día', 'días')}` : 'esta noche'}</span>` : ''}
      </span>
    </a>
    <button class="corazon" data-accion="favorita" data-id="${s.id}" aria-pressed="${fav}" aria-label="Guardar: ${esc(s.titulo)}">${CORAZON}</button>
  </li>`;
}
const rejilla = (lista, tipo, vacio) => (lista.length ? `<ul class="rejilla">${lista.map((s) => tarjeta(s, tipo)).join('')}</ul>` : `<p class="vacio">${vacio}</p>`);
const porCierre = (a, b) => (cierre(a) === -Infinity ? 1e15 : cierre(a)) - (cierre(b) === -Infinity ? 1e15 : cierre(b)) || b.id - a.id;
const kmDe = (s, tipo) => Math.min(...s.lotes.filter((l) => !tipo || l.tipo === tipo).map((l) => distancia(l)?.km ?? 1e9));
/** Lo mas cercano primero; sin ubicacion, al final. A igual distancia, lo que termina antes. */
const porDistancia = (tipo) => (a, b) => kmDe(a, tipo) - kmDe(b, tipo) || porCierre(a, b);

// ---------------------------------------------------------------- Inicio
function avisoFuentes() {
  const mal = problemasDeFuentes(lecturas);
  if (!mal.length) return '';
  const detalle = mal.map((x) => `${FUENTES[x.fuente] ?? x.fuente} (${x.dias ? `${plural(x.dias, 'día', 'días')} sin leerse` : 'falla la lectura'})`).join(', ');
  return `<p class="banda"><span><b>Puede faltar alguna subasta.</b> ${esc(detalle)}.</span><a class="boton suave" href="#/fuentes">Abrir el panel</a></p>`;
}

/** «Dónde» en un solo desplegable: d:km, c:comunidad o p:provincia. */
const dondeDe = (f) => (f.prov ? `p:${f.prov}` : f.ccaa ? `c:${f.ccaa}` : f.dist ? `d:${f.dist}` : '');
function deDonde(v) {
  const [k, valor] = [v.slice(0, 1), v.slice(2)];
  return { dist: k === 'd' ? valor : '', ccaa: k === 'c' ? valor : '', prov: k === 'p' ? valor : '' };
}
/** Las tres preguntas, iguales en la portada y en los listados. */
function preguntas(clave, f) {
  const donde = dondeDe(f), grupo = (titulo, xs) => `<optgroup label="${titulo}">${xs.map(([v, t]) => opcion(v, t, donde)).join('')}</optgroup>`;
  return `<label>¿Qué buscas?<select name="que">${Object.entries(SECCIONES).filter(([, x]) => x.busca).map(([k, x]) => opcion(k, x.busca, clave)).join('')}</select></label>
    <label>¿Dónde?<select name="donde">${opcion('', 'Toda España', donde)}${grupo(`Cerca de ${ORIGEN.nombre}`, DISTANCIAS.map((k) => [`d:${k}`, `Hasta ${k} km`]))}${grupo('Una comunidad', [...new Set(provincias.map((p) => p.ccaa))].sort((a, b) => a.localeCompare(b, 'es')).map((c) => [`c:${c}`, c]))}${grupo('Una provincia', provincias.map((p) => [`p:${p.cod}`, p.nombre]))}</select></label>
    <label>¿Hasta cuánto? (€)<input type="number" name="max" min="0" step="any" inputmode="numeric" placeholder="Sin límite" value="${esc(f.max)}"></label>`;
}
/** Abre una seccion con esas tres respuestas. */
function buscarEn(clave, donde, max) {
  const lugar = deDonde(donde);
  if (clave === 'bancos') {
    if (PROVINCIAS_BANCO.includes(lugar.prov)) Object.assign(enBancos, { prov: lugar.prov, muni: '' });
    enBancos.max = max;
  } else filtros[clave] = { ...filtroDe(clave), ...FILTRO_VACIO, orden: filtroDe(clave).orden, ...lugar, max };
  if (location.hash === `#/${clave}`) pintar(); else location.hash = `#/${clave}`;
}

function inicio() {
  const vivas = deSubasta().filter((s) => !terminada(s));
  const de = (t) => vivas.filter((s) => s.lotes.some((l) => l.tipo === t));
  const vacias = de('sin_clasificar').filter((s) => !quizaTerminada(s)).length;
  const conocidas = vivas.filter((s) => s.lotes.some((l) => l.tipo !== 'sin_clasificar')), quedan = (s) => limite(s) - Date.now();
  const abiertas = conocidas.filter((s) => estado(s) === 'abierta').sort(porCierre);
  const mias = abiertas.filter((s) => s.seguimiento?.favorita && quedan(s) < 7 * DIA);
  const cerca = conocidas.filter((s) => !mias.includes(s) && estado(s) !== 'plazo cerrado' && conDatos(s)).sort(porDistancia());
  const grupo = (titulo, lista, cuantas = 4) => (lista.length ? `<div class="fila"><h2>${titulo}</h2></div>${rejilla(lista.slice(0, cuantas))}` : '');
  marco('inicio', `
    <ul class="puertas">${Object.entries(SECCIONES).filter(([, x]) => x.busca).map(([k, x]) => `<li><a href="#/${k}"><span class="foto"><img alt="" hidden data-articulo="${x.foto}"></span><span><b>${x.nombre}</b><small>${x.tipo ? plural(de(x.tipo).length, 'subasta', 'subastas') : 'A precio fijo'}</small></span></a></li>`).join('')}</ul>
    ${avisoFuentes()}
    ${grupo('Guardadas que terminan esta semana', mias)}
    ${grupo(`Cerca de ${ORIGEN.nombre}`, cerca, 8)}
    ${vacias ? `<p class="banda"><span><b>${plural(vacias, 'anuncio', 'anuncios')} sin detalles.</b> El BOE no dice qué se subasta en ellos.</span><a class="boton suave" href="#/clasificar">Verlos</a></p>` : ''}`,
  `<div class="hero"><div><h1>¿Qué subasta buscas?</h1>
    <form class="buscador" data-form="buscar" role="search">${preguntas('inmuebles', FILTRO_VACIO)}<button class="boton">Buscar</button></form></div></div>`);
}
// ---------------------------------------------------------------- Listados y filtros
const CASILLAS = { entera: '', llaves: '', docs: '', libre: '', dato: '', foto: '', fav: '' }; // sin marcar no llegan en el formulario
const PLAZOS = { 2: '48 horas', 7: '7 días', 30: '30 días' };
const DISTANCIAS = [10, 25, 50, 100, 150, 200, 300, 500];
const ESTADOS = { en_curso: 'En curso', abiertas: 'Abiertas a pujas', proximas: 'Próximas', terminadas: 'Terminadas', todas: 'Todas' };
const ORDENES = { cerca: `Más cerca de ${ORIGEN.nombre}`, cierre: 'Terminan antes', nuevas: 'Más recientes', barato: 'Más baratos primero', caro: 'Más caros primero', margen: 'Más por debajo del mercado' };
const ccaaDe = (cod) => provincia(cod)?.ccaa;

/** Lo que no publica un dato se ensena igual, salvo que se pida ocultarlo. */
function pasaLote(s, l, f) {
  if (f.clase && subtipo(s, l) !== f.clase) return false;
  // Sin clasificar no se sabe donde esta el bien: se filtra por la provincia de quien lo subasta.
  if (l.tipo === 'sin_clasificar') { const p = l.detalles?.prov_organismo; return (!f.prov || p === f.prov) && (!f.ccaa || (ccaaDe(p) ?? l.detalles?.ccaa_organismo) === f.ccaa); }
  const r = cumple(s, l, f, ccaaDe);
  return f.dato ? r === true : r !== false;
}

function filtrar(tipo, f) {
  const palabras = sinAcentos(f.q).split(/\s+/).filter(Boolean);
  const r = deSubasta().filter((s) => {
    const e = estado(s);
    if (f.estado === 'en_curso' && terminada(s)) return false;
    if (f.estado === 'terminadas' && !terminada(s)) return false;
    if (f.estado === 'abiertas' && e !== 'abierta') return false;
    if (f.estado === 'proximas' && e !== 'próxima') return false;
    if (f.plazo && !(limite(s) > Date.now() && limite(s) - Date.now() <= Number(f.plazo) * DIA)) return false;
    if (f.fav && !s.seguimiento?.favorita) return false;
    if (f.foto && !tieneFoto(s)) return false;
    if (f.unidad && s.organismo !== f.unidad) return false;
    const comun = [s.titulo, s.organismo, s.id_oficial].join(' ');
    return s.lotes.some((l) => {
      if (l.tipo !== tipo || !pasaLote(s, l, f)) return false;
      const { bienes = [], ...d } = l.detalles ?? {};
      const texto = sinAcentos([comun, l.descripcion, nombreLugar(l), SUBTIPOS[tipo] && claseDe(s, l), ...Object.values(d), ...bienes.map((b) => b.nombre)].join(' '));
      return palabras.every((w) => texto.includes(w));
    });
  });
  const precio = (s) => Math.min(...s.lotes.filter((l) => l.tipo === tipo).map((l) => precioDe(s, l) ?? Infinity));
  const margen = (s) => Math.max(...s.lotes.filter((l) => l.tipo === tipo).map((l) => rebaja(s, l, mercadoRapido(s, l)?.valor) ?? -1e9));
  const orden = {
    margen: (a, b) => margen(b) - margen(a) || porDistancia(tipo)(a, b),
    cerca: porDistancia(tipo),
    cierre: porCierre,
    nuevas: (a, b) => (tipo === 'sin_clasificar' ? (b.publicada ?? '').localeCompare(a.publicada ?? '') : 0) || new Date(b.creada) - new Date(a.creada) || b.id - a.id,
    barato: (a, b) => (precio(a) === precio(b) ? porCierre(a, b) : precio(a) - precio(b)),
    caro: (a, b) => (precio(a) === precio(b) ? porCierre(a, b) : !isFinite(precio(a)) ? 1 : !isFinite(precio(b)) ? -1 : precio(b) - precio(a)),
  };
  return r.sort(orden[f.orden] ?? porCierre);
}

const opcion = (valor, texto, actual) => `<option value="${esc(valor)}" ${String(valor) === String(actual) ? 'selected' : ''}>${esc(texto)}</option>`;
const opciones = (obj, actual) => Object.entries(obj).map(([v, t]) => opcion(v, t, actual)).join('');

/** Con algo que mirar: precio, lugar o caracteristicas. */
const conDatos = (s, tipo) => s.lotes.some((l) => (!tipo || l.tipo === tipo) && (precioDe(s, l) != null || clavesDe(l).length > 0) && !!provDe(l));

/** Valores que existen de verdad en los datos: [clave, texto]. */
function presentes(tipo, leer) {
  const m = new Map();
  for (const s of deSubasta()) for (const l of s.lotes) {
    if (l.tipo !== tipo) continue;
    const x = leer(l);
    if (x?.[0]) m.set(x[0], x[1]);
  }
  return [...m].sort((a, b) => a[1].localeCompare(b[1], 'es'));
}

function camposFiltro(tipo, f) {
  const lista = (nombre, titulo, todos, xs) => `<label>${titulo}<select name="${nombre}">${opcion('', todos, f[nombre])}${xs.map(([v, t]) => opcion(v, t, f[nombre])).join('')}</select></label>`;
  const num = (nombre, titulo, extra = 'step="any"') => `<label>${titulo}<input type="number" inputmode="numeric" min="0" ${extra} name="${nombre}" value="${esc(f[nombre])}"></label>`;
  const casilla = (nombre, titulo) => `<label class="marca-si"><input type="checkbox" name="${nombre}" value="1" ${f[nombre] ? 'checked' : ''}>${titulo}</label>`;
  const organismos = () => lista('unidad', 'Organismo', 'Todos', [...new Set(deSubasta().filter((s) => s.lotes.some((l) => l.tipo === tipo)).map((s) => s.organismo).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es')).map((o) => [o, o]));
  if (tipo === 'sin_clasificar') {
    const de = (l) => provincia(l.detalles?.prov_organismo);
    return lista('ccaa', 'Comunidad de quien subasta', 'Todas', presentes(tipo, (l) => { const c = de(l)?.ccaa ?? l.detalles?.ccaa_organismo; return c && [c, c]; }))
      + lista('prov', 'Provincia de quien subasta', 'Todas', presentes(tipo, (l) => de(l) && (!f.ccaa || de(l).ccaa === f.ccaa) && [de(l).cod, de(l).nombre])) + organismos();
  }
  const munis = presentes(tipo, (l) => (!f.prov || l.cod_provincia === f.prov) && (!f.ccaa || provincia(l.cod_provincia)?.ccaa === f.ccaa) && [l.cod_municipio, municipios.get(l.cod_municipio) ?? '']);
  const detalle = (k) => presentes(tipo, (l) => l.detalles?.[k] && [sinAcentos(l.detalles[k]), String(l.detalles[k])]);
  const par = (titulo, a, b) => `<fieldset class="par"><legend>${titulo}</legend>${a}${b}</fieldset>`;
  const deVehiculo = tipo === 'vehiculo', deInmueble = tipo === 'inmueble';
  return `
    <label>Palabras que debe llevar<input type="search" name="q" value="${esc(f.q)}" placeholder="${{ inmueble: 'Calle, pueblo…', vehiculo: 'Marca, modelo…' }[tipo] ?? 'Reloj, muebles…'}"></label>
    ${munis.length ? lista('muni', 'Municipio', 'Todos', munis) : ''}
    ${num('min', 'Precio desde (€)')}    ${num('dep', 'Depósito hasta (€)')}
    ${deInmueble ? par('Superficie (m²)', num('sup', 'Desde'), num('supmax', 'Hasta')) + num('m2', 'Precio por m² hasta (€)') : ''}
    ${deVehiculo ? `${lista('marca', 'Marca', 'Todas', detalle('marca'))}
      <label>Modelo<input name="mod" value="${esc(f.mod)}" autocomplete="off"></label>
      ${par('Año', num('anio', 'Desde', 'max="2100"'), num('aniomax', 'Hasta', 'max="2100"'))}
      ${par('Kilómetros', num('kmmin', 'Desde'), num('km', 'Hasta'))}
      ${lista('comb', 'Combustible', 'Todos', detalle('combustible'))}` : ''}
    ${organismos()}
    <label>Termina en<select name="plazo">${opcion('', 'Cualquier fecha', f.plazo)}${opciones(PLAZOS, f.plazo)}</select></label>
    <label>Estado<select name="estado">${opciones(ESTADOS, f.estado)}</select></label>
    <div>${deInmueble ? casilla('entera', 'Solo propiedad completa') : ''}${deVehiculo ? casilla('llaves', 'Con llaves') + casilla('docs', 'Con documentación') : ''}${casilla('libre', 'Sin cargas')}${tipo === 'pertenencia' ? '' : casilla('foto', 'Con foto real')}${casilla('fav', 'Solo guardadas')}</div>
    <div>${casilla('dato', 'Ocultar los que no publican lo que filtro')}</div>`;
}

/** Etiquetas de los filtros puestos, para verlos y quitarlos de un toque. */
function activos(tipo, f) {
  const inicial = (v) => v[0].toUpperCase() + v.slice(1);
  const t = {
    q: (v) => `“${v}”`, clase: (v) => SUBTIPOS[tipo][v][0], dist: (v) => `Hasta ${v} km de distancia`, prov: (v) => provincia(v)?.nombre, muni: (v) => natural(municipios.get(v)), ccaa: (v) => v, unidad: (v) => v,
    min: (v) => `Salida desde ${eur(v)}`, max: (v) => `Salida hasta ${eur(v)}`, dep: (v) => `Depósito hasta ${eur(v)}`,
    sup: (v) => `Desde ${miles(v)} m²`, supmax: (v) => `Hasta ${miles(v)} m²`, m2: (v) => `Hasta ${eur(v)}/m²`,
    marca: inicial, mod: (v) => `Modelo ${v}`, anio: (v) => `Desde ${v}`, aniomax: (v) => `Hasta ${v}`, kmmin: (v) => `Desde ${miles(v)} km`, km: (v) => `Hasta ${miles(v)} km`,
    comb: inicial, plazo: (v) => `Termina en ${PLAZOS[v]}`, estado: (v) => ESTADOS[v], entera: () => 'Propiedad completa', llaves: () => 'Con llaves', docs: () => 'Con documentación', libre: () => 'Sin cargas',
    dato: () => 'Solo con el dato publicado', foto: () => 'Con foto real', fav: () => 'Solo guardadas',
  };
  return Object.keys(t).filter((k) => f[k] !== FILTRO_VACIO[k]).map((k) => [k, t[k](f[k])]);
}

const filtroDe = (clave) => (filtros[clave] ??= { ...FILTRO_VACIO, orden: SECCIONES[clave].tipo === 'sin_clasificar' ? 'nuevas' : 'cerca' });

function listado(clave) {
  const { nombre, tipo } = SECCIONES[clave], f = filtroDe(clave), vacias = tipo === 'sin_clasificar', cuenta = {};
  for (const s of deSubasta()) if (!terminada(s)) for (const k of new Set(s.lotes.filter((l) => l.tipo === tipo).map((l) => subtipo(s, l)))) cuenta[k] = (cuenta[k] ?? 0) + 1;
  marco(clave, `
    <form class="catalogo" data-form="filtros" data-seccion="${clave}">
      <div class="barra">
        ${vacias ? `<label class="buscar">Buscar<input type="search" name="q" value="${esc(f.q)}" placeholder="Organismo o número…"></label>` : preguntas(clave, f)}
        <button type="button" class="boton suave" data-accion="panel" aria-expanded="${panelAbierto}" aria-controls="panel">Más filtros</button>
      </div>
      <div class="panel" id="panel" ${panelAbierto ? '' : 'hidden'}>${camposFiltro(tipo, f)}</div>
      ${SUBTIPOS[tipo] ? `<fieldset class="clases"><legend class="oculto">Clase de bien</legend>
        <label><input type="radio" name="clase" value="" ${f.clase ? '' : 'checked'}><span>Todo</span></label>
        ${clasesDe(tipo).filter(([k]) => cuenta[k] || f.clase === k).map(([k, t]) => `<label><input type="radio" name="clase" value="${k}" ${f.clase === k ? 'checked' : ''}><span>${t} <small>${cuenta[k] ?? 0}</small></span></label>`).join('')}</fieldset>` : ''}
      ${vacias ? '' : `<div class="orden"><label>Ordenar<select name="orden">${opciones(ORDENES, f.orden)}</select></label>
        <button type="button" class="boton suave" data-accion="vista" data-seccion="${clave}">${enMapa[clave] ? 'Ver lista' : 'Ver mapa'}</button></div>`}
      <div id="resultados"></div>
    </form>${tipo === 'vehiculo' ? otrosPortales() : ''}`,
  franja(vacias ? nombre : `${nombre} en subasta`, vacias ? 'El BOE solo publica el número de estas subastas. Abre la que quieras en el portal oficial, copia su página y pégala en «Rellenar».' : '', { solapa: true, boton: vacias ? '<a class="boton" href="#/rellenar">Rellenar varias</a>' : '' }));
  pintarResultados(clave);
}
const otrosPortales = () => plegado('Más vehículos en otros portales', `<p class="ambito">Estos portales no permiten copiar sus anuncios. Ábrelos desde aquí y, si algo te interesa, guárdalo desde Ajustes, en «Añadir una subasta».</p>
  <ul class="otros">${OTROS_PORTALES.map(([n, u, d]) => `<li><span>${d}</span><a class="boton suave" href="${u}" target="_blank" rel="noopener noreferrer">${n}</a></li>`).join('')}</ul>`);

function pintarResultados(clave) {
  const { tipo } = SECCIONES[clave];
  const f = filtros[clave];
  const r = filtrar(tipo, f);
  // Lo que ya se ve en las tres preguntas no se repite.
  const todos = activos(tipo, f), puestos = tipo === 'sin_clasificar' ? todos : todos.filter(([k]) => !['dist', 'ccaa', 'prov', 'max'].includes(k));
  const incompletas = f.dato ? 0 : r.length - filtrar(tipo, { ...f, dato: '1' }).length;
  const tope = (mostradas[clave] ??= POR_PAGINA), vacias = tipo === 'sin_clasificar', viejas = vacias ? r.filter((s) => quizaTerminada(s)) : [], sin = vacias ? viejas : r.filter((s) => !conDatos(s, tipo)), con = sin.length ? r.filter((s) => !sin.includes(s)) : r;
  document.getElementById('resultados').innerHTML = `
    <div class="cuenta"><span role="status">${plural(r.length, 'resultado', 'resultados')}</span>
      ${puestos.map(([k, t]) => `<button type="button" class="ficha-filtro" data-accion="quitar-filtro" data-seccion="${clave}" data-campo="${k}" aria-label="Quitar filtro ${esc(t)}">${esc(t)} ×</button>`).join('')}
      ${todos.length ? `<button type="button" class="enlace" data-accion="limpiar" data-seccion="${clave}">Quitar todos</button>` : ''}
      ${r.length && tipo !== 'sin_clasificar' ? `<button type="button" class="enlace a-excel" data-accion="excel" data-seccion="${clave}">Descargar para Excel</button>` : ''}</div>
    ${incompletas ? `<p class="ambito">${plural(incompletas, 'no publica', 'no publican')} algún dato de los que filtras. Se muestran igual para que no se te escapen.</p>` : ''}
    ${enMapa[clave] ? '<div id="mapa" class="lienzo"></div><p class="ambito" id="nota-mapa"></p><div id="del-lugar"></div>' : tipo === 'sin_clasificar' ? pendientesHtml(con.slice(0, tope)) : con.length || !sin.length ? rejilla(con.slice(0, tope), tipo, todos.length ? 'Ninguna subasta cumple estos filtros. Prueba a quitar alguno.' : 'Todavía no hay subastas en esta sección. Aparecerán al leerlas o añadirlas.') : ''}
    ${con.length > tope && !enMapa[clave] ? `<div class="mas"><button type="button" class="boton suave" data-accion="mas" data-seccion="${clave}">Ver más (${con.length - tope})</button></div>` : ''}
    ${viejas.length ? plegado('Probablemente terminadas', `<p class="ambito">Se publicaron hace 25 días o más y no se sabe su fecha de cierre. Casi todas cierran antes de 27 días, pero alguna puede seguir abierta: ninguna se borra hasta comprobarlo.</p><p><a class="boton suave" href="#/comprobar">Comprobar si han terminado</a></p>${pendientesHtml(viejas)}`, { junto: `<span class="num">${viejas.length}</span>` }) : ''}
    ${!vacias && sin.length && !enMapa[clave] ? plegado('Con pocos datos', `<p class="ambito">Estos anuncios no publican el precio ni las características, o no dicen dónde está el bien.</p>${rejilla(sin, tipo)}`, { junto: `<span class="num">${sin.length}</span>`, abierto: !con.length }) : ''}`;
  if (enMapa[clave]) intentar(() => mapaDe(r, tipo, f));
}

/** Agrupa por municipio lo que pasa los filtros y lo pinta en el mapa. */
async function mapaDe(lista, tipo, f, banco = false) {
  const [uno, varios] = banco ? ['inmueble', 'inmuebles'] : ['subasta', 'subastas'];
  const lugares = new Map(), situadas = new Set();
  for (const s of lista) for (const l of s.lotes) {
    const p = l.tipo === tipo && pasaLote(s, l, f) && situacion(l);
    if (!p) continue;
    situadas.add(s);
    const clave = p.cod + (p.aprox ? '~' : '');
    const g = lugares.get(clave) ?? { ...p, clave, nombre: p.aprox ? `${provincia(provDe(l))?.nombre}, ${l.cod_provincia ? 'municipio sin publicar' : 'provincia probable'}` : nombreLugar(l), suyas: new Set() };
    g.suyas.add(s);
    lugares.set(clave, g);
  }
  // Si en una capital hay de las dos clases, se separan un poco para poder pulsar ambas.
  const puntos = [...lugares.values()].map((g) => ({ ...g, cuantas: g.suyas.size, lon: g.lon + (g.aprox && lugares.has(g.cod) ? 0.06 : 0) }));
  const fuera = lista.length - situadas.size, casa = situacion({ cod_municipio: ORIGEN.cod });
  document.getElementById('nota-mapa').textContent = [puntos.length && `Pulsa un punto para ver sus ${varios}.`, puntos.some((x) => x.aprox) && 'Los de borde discontinuo solo publican la provincia: están en la capital.', puntos.some(enCanarias) && !puntos.every(enCanarias) && 'También hay en Canarias: aleja el mapa para verlas.', fuera && `${plural(fuera, `${uno} no indica`, `${varios} no indican`)} dónde está el bien y no ${fuera === 1 ? 'sale' : 'salen'}.`].filter(Boolean).join(' ');
  await pintarMapa(document.getElementById('mapa'), puntos, casa && { ...casa, nombre: ORIGEN.nombre }, (clave) => {
    const g = lugares.get(clave), caja = document.getElementById('del-lugar');
    caja.innerHTML = `<div class="fila"><h2 tabindex="-1">${esc(g.nombre)}</h2></div>${rejilla([...g.suyas].sort(porCierre), tipo)}`;
    caja.querySelector('h2').focus({ preventScroll: true });
    caja.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'nearest' });
  });
}

// ---------------------------------------------------------------- Bancos
function bancos() {
  const guardados = subastas.filter(deBanco).sort(porDistancia('inmueble')), viejos = guardados.filter((s) => porRevisar(s));
  marco('bancos', `<form class="catalogo" data-form="bancos">
      <fieldset class="clases"><legend class="oculto">Tipo de inmueble</legend>${Object.entries(CLASES_BANCO).map(([k, t]) => `<label><input type="radio" name="clase" value="${k}" ${enBancos.clase === k ? 'checked' : ''}><span>${t}</span></label>`).join('')}</fieldset>
      <div class="campos busca-bancos">
        <label>Provincia<select name="prov">${PROVINCIAS_BANCO.map((c) => opcion(c, provincia(c)?.nombre, enBancos.prov)).join('')}</select></label>
        <label>Municipio<select name="muni">${municipiosDeBanco()}</select></label>
        <label>Precio hasta (€)<input type="number" name="max" min="0" step="1000" inputmode="numeric" value="${esc(enBancos.max)}"></label>
        <label id="campo-m2">Desde (m²)<input type="number" name="m2" min="0" inputmode="numeric" value="${esc(enBancos.m2)}"></label>
      </div></form>
    <div id="portales-banco"></div>
    <section class="lote"><div class="fila-boton"><h2>Los que has guardado</h2><span class="acciones">${guardados.length ? `<button type="button" class="boton suave" data-accion="mapa-bancos">${enMapa.bancos ? 'Ver lista' : 'Ver mapa'}</button>` : ''}<a class="boton" href="#/nuevo-banco">Guardar un inmueble</a></span></div>
      ${viejos.length ? `<p class="ambito">${viejos.length === 1 ? 'Hay uno' : `Hay ${viejos.length}`} sin revisar desde hace más de ${DIAS_REVISION} días. Abre su ficha, mira el anuncio y apunta el precio de hoy: si ha bajado, lo verás aquí.</p>` : ''}
      ${enMapa.bancos && guardados.length ? '<div id="mapa" class="lienzo"></div><p class="ambito" id="nota-mapa"></p><div id="del-lugar"></div>'
      : rejilla(guardados, 'inmueble', 'Todavía ninguno. Cuando veas uno que te guste, copia su enlace y guárdalo: tendrás aquí su precio, la comparación con el mercado, tus notas y tus fotos.')}</section>
    <div id="webs-banco"></div>`,
  franja('Pisos de bancos en Cataluña', 'Aquí no se puja: se compra a precio fijo o se hace una oferta. Elige lo que buscas y se abre ya filtrado.'));
  pintarPortales();
  if (enMapa.bancos && guardados.length) intentar(() => mapaDe(guardados, 'inmueble', FILTRO_VACIO, true));
}

const municipiosDeBanco = () => opcion('', 'Toda la provincia', enBancos.muni) + [...municipios].filter(([c]) => c.startsWith(enBancos.prov)).map(([c, n]) => [c, natural(n)]).sort((a, b) => a[1].localeCompare(b[1], 'es')).map(([c, n]) => opcion(c, n, enBancos.muni)).join('');

function pintarPortales() {
  const prov = provincia(enBancos.prov)?.nombre, muni = natural(municipios.get(enBancos.muni)), que = CLASES_BANCO[enBancos.clase].toLowerCase();
  const fuera = 'target="_blank" rel="noopener noreferrer"';
  document.getElementById('campo-m2').hidden = enBancos.clase === 'garaje';
  document.getElementById('portales-banco').innerHTML = `
    <div class="banda"><span><b>Todos los bancos a la vez.</b> ${esc(`Idealista los reúne y deja ver solo los ${que === 'viviendas' ? 'pisos y casas' : que} de bancos en ${muni ?? `la provincia de ${prov}`}, del más barato al más caro`)}.</span>
      <a class="boton" href="${esc(enIdealista(enBancos, muni, prov))}" ${fuera}>Ver ${que} de bancos</a></div>`;
  document.getElementById('webs-banco').innerHTML = `<section class="lote"><h2>La web de cada banco</h2>
      <p class="ambito">Varias prohíben copiar sus anuncios o bloquean la lectura automática, así que aquí solo se enlazan. Las que ponen «${esc(prov)}» se abren ya en esa provincia; en las demás tendrás que elegirla allí.</p>
      <ul class="otros">${portales(enBancos, prov).map(([n, quien, url, directa]) => `<li><span><b>${n}</b>. ${esc(quien)}</span><a class="boton suave" href="${esc(url)}" ${fuera}>${directa ? `Ver ${esc(prov)}` : 'Abrir'}<span class="oculto"> en ${n}</span></a></li>`).join('')}</ul></section>`;
}

function formularioBanco(s = null) {
  const l = s?.lotes[0] ?? {}, d = l.detalles ?? {}, prov = l.cod_provincia ?? enBancos.prov;
  const campo = (n, t, v, extra = '') => `<label>${t}<input name="${n}" value="${esc(v)}" ${extra}></label>`;
  marco('bancos', `<a class="volver" href="${s ? `#/subasta/${s.id}` : '#/bancos'}">← Volver</a>
    <h1>${s ? 'Corregir' : 'Guardar un inmueble de banco'}</h1>
    <form data-form="banco" data-id="${s?.id ?? ''}" class="campos">
      <label class="ancho">Enlace del anuncio<input name="enlace" type="url" pattern="https?://.+" required placeholder="https://…" value="${esc(s?.enlace)}"></label>
      <label class="ancho">Título<input name="titulo" maxlength="300" required placeholder="Piso en la calle Mayor" value="${esc(s?.titulo)}"></label>
      <label>Tipo<select name="clase">${clasesDe('inmueble').map(([k, t]) => opcion(k, t, d.subtipo ?? 'vivienda')).join('')}</select></label>
      ${campo('precio', 'Precio (€)', l.valor_subasta, 'type="number" min="0" step="0.01"')}
      ${campo('superficie', 'Superficie (m²)', d.superficie, 'type="number" min="0" step="0.01"')}
      <label>Provincia<select name="cod_provincia">${PROVINCIAS_BANCO.map((c) => opcion(c, provincia(c)?.nombre, prov)).join('')}</select></label>
      <label>Municipio<select name="cod_municipio">${opcionesMunicipio(prov, l.cod_municipio)}</select></label>
      ${campo('referencia_catastral', 'Referencia catastral', d.referencia_catastral, 'maxlength="20" placeholder="Si la sabes: trae la foto"')}
      <label class="ancho">Descripción<textarea name="descripcion" rows="3">${esc(l.descripcion)}</textarea></label>
      ${s ? `<label class="marca-si ancho"><input type="checkbox" name="vendido" value="1" ${d.vendido ? 'checked' : ''}>Ya no está a la venta</label>` : ''}
      <button class="boton">Guardar</button>
    </form>
    <p class="ambito">Lo tendrás en Guardadas y en Pisos de bancos. Si lo quitas de Guardadas, se borra a los 90 días.</p>`);
}

async function guardarBanco(form) {
  const v = Object.fromEntries(new FormData(form)), id = Number(form.dataset.id) || null, previa = id ? buscarSubasta(id) : null;
  const enlace = v.enlace.trim(), repetido = !id && subastas.find((s) => deBanco(s) && s.enlace === enlace);
  if (repetido) { avisar('Este inmueble ya estaba guardado.'); location.hash = `#/subasta/${repetido.id}`; return; }
  const n = (x) => (x === '' ? null : Number(x)), antes = previa?.lotes[0] ?? {};
  const { superficie, referencia_catastral, vendido, ...resto } = antes.detalles ?? {};
  const precios = conPrecio(previa ? preciosDe(previa) : [], n(v.precio)), mirado = n(v.precio) !== (antes.valor_subasta == null ? null : Number(antes.valor_subasta));
  const detalles = { ...resto, precios, ...(mirado && { revisado: hoyCorto() }), subtipo: v.clase, ...(v.superficie && { superficie: Number(v.superficie) }), ...(v.referencia_catastral.trim() && { referencia_catastral: v.referencia_catastral.trim().toUpperCase() }), ...(v.vendido && { vendido: true }) };
  const lote = { tipo: 'inmueble', descripcion: v.descripcion.trim() || null, cod_provincia: v.cod_provincia, cod_municipio: v.cod_municipio || null, valor_subasta: n(v.precio), tasacion: null, puja_minima: null, deposito: null, detalles };
  const nuevo = await datos.guardar({ id_oficial: previa?.id_oficial ?? `BANCO-${crypto.randomUUID()}`, fuente: 'manual', publicada: previa?.publicada ?? null, enlace_boe: null, celebracion: null,
    titulo: v.titulo.trim(), organismo: portalDe(enlace), estado: 'activa', enlace, inicio: null, fin: null, lotes: [lote] }, id);
  if (!id) await datos.seguir(nuevo, { favorita: true }); // las favoritas sin fecha no se borran solas
  await recargar();
  avisar('Inmueble guardado.');
  location.hash = `#/subasta/${nuevo}`;
}

const hoyCorto = () => new Date().toISOString().slice(0, 10);
/** Apunta el precio de hoy de un inmueble de banco; el anterior queda en su historial. */
async function apuntarPrecio(id, valor) {
  const s = buscarSubasta(id), { id: _i, subasta_id: _s, ...l } = s.lotes[0], { id_oficial, fuente, publicada, enlace_boe, celebracion, titulo, organismo, estado, enlace, inicio, fin } = s;
  const lote = { ...l, valor_subasta: valor, detalles: { ...l.detalles, precios: conPrecio(preciosDe(s), valor), revisado: hoyCorto() } };
  await datos.guardar({ id_oficial, fuente, publicada, enlace_boe, celebracion, titulo, organismo, estado, enlace, inicio, fin, lotes: [lote] }, id);
  await recargar();
  ficha(id);
  const c = ultimoCambio(buscarSubasta(id));
  avisar(c?.fecha === hoyCorto() ? `Apuntado: ${c.euros < 0 ? 'ha bajado' : 'ha subido'} ${eur(Math.abs(c.euros))}.` : 'Apuntado: el precio sigue igual.');
}

function preciosBanco(s) {
  const xs = preciosDe(s), v = s.lotes[0].valor_subasta;
  return `<section class="lote"><h2>Precio a lo largo del tiempo</h2>
    <p class="ambito">Los bancos no dejan copiar sus anuncios, así que el precio no cambia solo. Abre el anuncio, mira lo que piden hoy y apúntalo. Última vez: ${diaCorto(revisadoEl(s))}.</p>
    <form data-form="precio-banco" data-id="${s.id}" class="campos">
      <label>Precio de hoy (€)<input type="number" name="precio" min="1" step="0.01" required inputmode="decimal" value="${v == null ? '' : Number(v)}"></label>
      <button class="boton">Apuntar precio</button>
    </form>
    ${xs.length > 1 ? `<ul class="bienes">${xs.map((x, i) => { const d = i ? x.valor - xs[i - 1].valor : 0; return `<li>${diaCorto(x.fecha)}<span>${eur(x.valor)}${d ? ` <b class="${d < 0 ? 'baja' : 'sube'}">${d < 0 ? '−' : '+'}${eur(Math.abs(d))}</b>` : ''}</span></li>`; }).reverse().join('')}</ul>` : ''}</section>`;
}

/** A cuanto se adjudicaron ventas publicas parecidas. Solo aparece si hay alguna. */
async function pintarAdjudicadas(s, l) {
  const clase = subtipo(s, l), todas = (await datos.adjudicaciones(l.tipo, l.cod_provincia)).map((x) => ({ ...x, clase: subtipo({ titulo: '' }, { tipo: x.tipo, descripcion: x.descripcion, detalles: {} }) }));
  const r = parecidas(todas, { clase, provincia: l.cod_provincia, municipio: l.cod_municipio }), caja = document.getElementById('adjudicadas');
  if (!r || caja?.dataset.id !== String(s.id)) return;
  const donde = { municipio: `en ${natural(municipios.get(l.cod_municipio))}`, provincia: `en la provincia de ${natural(provincia(l.cod_provincia)?.nombre)}`, espana: 'en toda España' }[r.ambito];
  const sal = salida(s, l), por = Math.abs(r.subida).toLocaleString('es-ES'), acaba = sal ? sal.valor * (1 + r.subida / 100) : null;
  const cifra = Math.abs(r.subida) < 0.5 ? 'casi al precio de salida' : `un ${por} % por ${r.subida > 0 ? 'encima' : 'debajo'} de la salida`;
  caja.innerHTML = `<summary><h2>A cuánto se vendieron parecidas</h2></summary>
    ${r.suficiente ? `<p>La mitad de las ventas se cerró, como mucho, <b>${cifra}</b>.${acaba ? ` En esta serían unos <b>${eur(Math.round(acaba))}</b>.` : ''}${r.ofertas ? ` Lo habitual fue recibir ${plural(Math.round(r.ofertas), 'oferta', 'ofertas')}.` : ''}</p>` : '<p>Todavía hay muy pocas para sacar una cifra fiable. Estas son las que hay.</p>'}
    <p class="ambito">${plural(r.vendidas, 'venta', 'ventas')} de «${esc(claseDe(s, l))}» ${esc(donde)}${r.desiertas ? `, y ${r.desiertas} más sin comprador` : ''}. Son ventas recientes de ayuntamientos y organismos. Los juzgados y Hacienda no publican su precio final de forma que se pueda leer, y allí puede ser distinto.</p>
    <ul class="ventas">${r.ejemplos.map((x) => `<li><span>${esc(x.descripcion)}<small>${esc([nombreLugar(x), new Intl.DateTimeFormat('es-ES', { month: 'short', year: 'numeric' }).format(new Date(x.fecha))].join(', '))}</small></span><span><small>Salida ${eur(x.salida)}</small><b>${eur(x.importe)}</b></span></li>`).join('')}</ul>`;
  caja.hidden = false;
}

// ---------------------------------------------------------------- Ayuntamientos
function ayuntamientos() {
  const provs = provincias.map((p) => opcion(p.cod, p.nombre, pueblos.prov)).join('');
  marco('ayuntamientos', `<form class="barra pueblos" data-form="pueblos">
      <label><span class="oculto">Ayuntamiento</span><input type="search" name="q" value="${esc(pueblos.q)}" placeholder="Nombre del municipio…"></label>
      <label><span class="oculto">Provincia</span><select name="prov"><option value="">Todas las provincias</option>${provs}</select></label>
      <label class="marca-si"><input type="checkbox" name="con" value="1" ${pueblos.con ? 'checked' : ''}>Con subastas ahora</label>
    </form><div id="lista-pueblos"></div>`,
  franja('Ayuntamientos de España', `Los ${miles(municipios.size)} municipios, empezando por los más cercanos a ${ORIGEN.nombre}. Muchos anuncian sus subastas solo en su propia web: con «Buscar en internet» miras si uno tiene alguna.`, { solapa: true }));
  pintarPueblos();
}

function pintarPueblos() {
  const vivas = new Map(); // municipio -> { tipo: cuantas }
  for (const s of deSubasta()) {
    if (terminada(s)) continue;
    for (const k of new Set(s.lotes.filter((l) => l.cod_municipio && l.tipo !== 'sin_clasificar').map((l) => `${l.cod_municipio} ${l.tipo}`))) {
      const [cod, tipo] = k.split(' '), c = vivas.get(cod) ?? {};
      c[tipo] = (c[tipo] ?? 0) + 1;
      vivas.set(cod, c);
    }
  }
  const palabras = sinAcentos(pueblos.q).split(/\s+/).filter(Boolean), km = (cod) => distancia({ cod_municipio: cod })?.km ?? 1e9;
  const r = [...municipios].filter(([cod, n]) => {
    if (pueblos.prov && !cod.startsWith(pueblos.prov)) return false;
    if (pueblos.con && !vivas.has(cod)) return false;
    const t = sinAcentos(`${natural(n)} ${n}`);
    return palabras.every((w) => t.includes(w));
  }).sort((a, b) => km(a[0]) - km(b[0]) || a[1].localeCompare(b[1], 'es'));
  document.getElementById('lista-pueblos').innerHTML = `<div class="cuenta"><span role="status">${miles(r.length)} ${r.length === 1 ? 'municipio' : 'municipios'}</span></div>
    ${r.length ? `<ul class="pendientes">${r.slice(0, pueblos.tope).map(([cod, n]) => {
      const nombre = natural(n), prov = provincia(cod.slice(0, 2)), d = km(cod), c = vivas.get(cod) ?? {};
      const busca = `https://www.google.com/search?q=${encodeURIComponent(`Ayuntamiento de ${nombre} ${prov?.nombre ?? ''} subasta vehículos`)}`;
      return `<li><div><strong>${esc(nombre)}</strong><span>${esc([prov?.nombre, prov?.ccaa !== prov?.nombre && prov?.ccaa, d < 1e9 && (d ? `a ${d} km` : 'tu pueblo')].filter(Boolean).join(', '))}</span></div>
        <div class="decidir">${Object.keys(SECCIONES).filter((k) => c[SECCIONES[k].tipo]).map((k) => `<button type="button" class="opcion" data-accion="ver-municipio" data-seccion="${k}" data-cod="${cod}">${SECCIONES[k].nombre}: ${c[SECCIONES[k].tipo]}</button>`).join('')}
          <a class="boton suave" href="${busca}" target="_blank" rel="noopener noreferrer" aria-label="Buscar en internet subastas de ${esc(nombre)}">Buscar en internet</a></div></li>`;
    }).join('')}</ul>` : '<p class="vacio">Ningún municipio coincide. Prueba con menos letras.</p>'}
    ${r.length > pueblos.tope ? `<div class="mas"><button type="button" class="boton suave" data-accion="mas-pueblos">Ver más (${miles(r.length - pueblos.tope)})</button></div>` : ''}`;
}

function pendientesHtml(lista) {
  if (!lista.length) return '<p class="vacio">No queda ningún anuncio sin detalles.</p>';
  return `<ul class="pendientes">${lista.map((s) => {
    const enlace = urlSegura(s.enlace);
    return `<li><div><a href="#/subasta/${s.id}"><strong>${esc(s.titulo)}</strong></a><span>${esc(s.organismo)}${s.publicada ? `, publicada el ${diaCorto(s.publicada)}` : ''}</span></div>
      <div class="decidir">${enlace ? `<a class="boton suave" href="${enlace}" target="_blank" rel="noopener noreferrer">Ver la subasta</a>` : ''}
        ${esDelPortal(s) ? `<a class="boton suave" href="#/rellenar/${s.id}">Rellenar</a>` : ''}
        ${['inmueble', 'vehiculo', 'pertenencia'].map((t) => `<button type="button" class="opcion" data-accion="clasificar" data-id="${s.id}" data-tipo="${t}">${TIPOS[t]}</button>`).join('')}
        <button type="button" class="enlace" data-accion="descartar" data-id="${s.id}">Descartar</button></div></li>`;
  }).join('')}</ul>`;
}

const enLaFase = (s) => enFavoritas.fase === 'todas' || faseDe(s) === enFavoritas.fase;

function favoritas() {
  const todas = subastas.filter((s) => s.seguimiento?.favorita).sort(porDistancia());
  const cuantas = (k) => todas.filter((s) => faseDe(s) === k).length;
  if (enFavoritas.fase !== 'todas' && !cuantas(enFavoritas.fase)) enFavoritas.fase = 'todas';
  const r = todas.filter(enLaFase);
  const chip = (k, t, c) => `<label><input type="radio" name="fase" value="${k}" ${enFavoritas.fase === k ? 'checked' : ''}><span>${t} <small>${c}</small></span></label>`;
  marco('favoritas', `${todas.length ? `<form class="catalogo" data-form="favoritas"><fieldset class="clases"><legend class="oculto">Fase</legend>${chip('todas', 'Todas', todas.length)}${cuantas('') ? chip('', 'Sin estudiar', cuantas('')) : ''}${Object.entries(FASES).filter(([k]) => cuantas(k)).map(([k, t]) => chip(k, t, cuantas(k))).join('')}</fieldset></form>
    <div class="botonera"><button type="button" class="boton suave" data-accion="comparar">${enFavoritas.tabla ? 'Ver fotos' : 'Comparar en una tabla'}</button><button type="button" class="boton suave" data-accion="excel" data-seccion="favoritas">Descargar para Excel</button></div>` : ''}
    ${enFavoritas.tabla && r.length ? comparativa(r) : rejilla(r, null, 'Pulsa el corazón de una subasta para guardarla aquí.')}`, franja('Guardadas'));
}

/** Los riesgos se miran siempre en el primer lote. */
const revisados = (s) => riesgos([...s.lotes].sort((a, b) => a.numero - b.numero)[0], s.seguimiento?.plan?.riesgos, deBanco(s));

/** Lo que se compara de cada subasta, en la tabla y en Excel. Con `tipo`, solo cuentan sus lotes. */
function resumenDe(s, tipo) {
  const l = s.lotes.filter((x) => !tipo || x.tipo === tipo).sort(porPrecio(s))[0], banco = deBanco(s), sal = salida(s, l), m = mercadoRapido(s, l), p = datosPlan(s, l);
  const mirados = revisados(s);
  return { l, precio: banco ? l.valor_subasta : sal?.valor ?? null, deposito: banco ? null : deposito(s, l)?.valor ?? null, valor: l.valor_subasta, mercado: m?.valor ?? null, rebaja: rebaja(s, l, m?.valor), calculada: s.lotes.length > 1 ? null : pujaMaxima(p, l.tipo === 'inmueble'),
    maximo: s.seguimiento?.puja_maxima ?? null, km: distancia(l)?.km ?? null, hechos: mirados.filter((x) => x.estado).length, problemas: mirados.filter((x) => x.estado === 'mal').length, total: mirados.length };
}

function comparativa(lista) {
  const x = lista.map((s) => ({ s, ...resumenDe(s) })), nada = '<span class="num">Sin dato</span>';
  const linea = (t, celda) => `<tr><th scope="row">${t}</th>${x.map((c) => `<td>${celda(c) ?? nada}</td>`).join('')}</tr>`;
  return `<div class="tabla comparativa" tabindex="0" role="region" aria-label="Comparación de las guardadas"><table>
    <thead><tr><td></td>${x.map(({ s }) => `<th scope="col"><a href="#/subasta/${s.id}">${esc(s.titulo)}</a></th>`).join('')}</tr></thead><tbody>
    ${linea('Precio o salida', (c) => eur(c.precio))}${linea('Depósito', (c) => eur(c.deposito))}${linea('Mercado', (c) => eur(c.mercado))}
    ${linea('Frente al mercado', (c) => textoRebaja(c.rebaja) || null)}${linea('Puja máxima calculada', (c) => eur(c.calculada))}${linea('Tu máximo', (c) => eur(c.maximo))}
    ${linea('Superficie, año o km', (c) => clavesDe(c.l).map(esc).join(', ') || null)}${linea('Lugar', (c) => esc([nombreLugar(c.l), lejos(c.l)].filter(Boolean).join(', ')))}
    ${linea('Revisado', (c) => `${c.hechos} de ${c.total}${c.problemas ? `, <b class="aviso-mal">${plural(c.problemas, 'problema', 'problemas')}</b>` : ''}`)}
    ${linea('Fase', ({ s }) => nombreFase(s) || 'Sin estudiar')}${linea('Termina', ({ s }) => (deBanco(s) ? 'Precio fijo' : esc(plazo(s).fecha)))}</tbody></table></div>`;
}

function bajar(nombre, tipo, contenido) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([contenido], { type: tipo }));
  a.download = nombre;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// ---------------------------------------------------------------- Estudio: numeros, riesgos y fase
const faseDe = (s) => s.seguimiento?.plan?.fase ?? '';
const nombreFase = (s) => (deBanco(s) ? FASES_BANCO : FASES)[faseDe(s)] ?? '';
/** Lo apuntado en la calculadora, y lo que ya se sabe del anuncio donde no se ha tocado nada. Un null es un campo vaciado a mano. */
const datosPlan = (s, l) => {
  const p = s.seguimiento?.plan ?? {};
  return { ...p, venta: s.seguimiento?.precio_mercado ?? mercadoRapido(s, l)?.valor ?? '', cargas: (p.cargas === undefined ? l.detalles?.cargas : p.cargas) ?? '', margen: (p.margen === undefined ? 15 : p.margen) ?? '' };
};

let guardando = Promise.resolve();
/** El plan se guarda entero: de uno en uno, para que dos cambios seguidos no se pisen. `cambios(plan)` da lo que cambia. */
function guardarPlan(id, cambios, otros = {}) {
  const tarea = guardando.then(async () => {
    const antes = buscarSubasta(id)?.seguimiento?.plan, plan = { ...antes, ...cambios(antes ?? {}) };
    await datos.seguir(Number(id), { plan, ...otros });
    const s = buscarSubasta(id);
    if (s) s.seguimiento = { ...s.seguimiento, plan, ...otros };
  });
  guardando = tarea.catch(() => {});
  return tarea;
}

/** El valor de mercado que has puesto tu. Si es el estimado por la web, null: asi se sigue actualizando. */
function ventaPropia(f) {
  const venta = Number(f.elements.venta.value), s = buscarSubasta(f.dataset.id), e = mercadoRapido(s, s.lotes[0]);
  return venta > 0 && (e?.mio || venta !== e?.valor) ? venta : null;
}

/** Solo lo escrito a mano; el valor de mercado se guarda aparte. Las cargas del anuncio no se copian: asi se siguen actualizando. */
function planDelFormulario(f) {
  const { venta, prueba, ...v } = Object.fromEntries(new FormData(f));
  const plan = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x === '' ? null : Number(x)]));
  const publicadas = buscarSubasta(f.dataset.id).lotes[0].detalles?.cargas ?? null;
  if (plan.cargas === (publicadas == null ? null : Number(publicadas))) plan.cargas = undefined;
  return plan;
}

function calculadora(s, l) {
  const p = datosPlan(s, l), banco = deBanco(s), inmueble = l.tipo === 'inmueble';
  const campo = (n, t, extra = '') => `<label>${t}<input type="number" name="${n}" min="0" step="any" inputmode="decimal" value="${esc(p[n])}" ${extra}></label>`;
  return plegado(`¿Hasta cuánto puedo ${banco ? 'ofrecer' : 'pujar'}?`, `<form data-form="calculo" data-id="${s.id}" class="calculo"><div class="campos">
      ${campo('venta', 'Lo que vale en el mercado (€)')}${campo('margen', 'Margen que quiero (%)')}
      ${campo('cargas', 'Cargas que asumo (€)', 'placeholder="Sin publicar"')}${campo('reforma', inmueble ? 'Reforma (€)' : 'Reparaciones (€)')}
      ${inmueble ? campo('desocupar', 'Desocuparlo (€)') + campo('vr', 'Valor de referencia (€)') : ''}${campo('otros', inmueble ? 'Notaría, registro y otros (€)' : 'Grúa, trámites y otros (€)')}
      ${campo('itp', 'Impuesto (%)', `placeholder="${inmueble ? 'General: 10' : 'General: 5'}"`)}${campo('prueba', banco ? 'Probar con esta oferta (€)' : 'Probar con esta puja (€)')}
    </div><div id="cuentas" aria-live="polite"></div></form>`, { id: 'calculadora' });
}

function pintarCuentas() {
  const f = document.querySelector('[data-form="calculo"]');
  if (!f) return;
  const s = buscarSubasta(f.dataset.id), l = s.lotes[0], banco = deBanco(s), inmueble = l.tipo === 'inmueble', p = Object.fromEntries(new FormData(f));
  const max = pujaMaxima(p, inmueble), sal = banco ? Number(l.valor_subasta) || null : salida(s, l)?.valor, prueba = Number(p.prueba) || (max && sal ? sal : max), c = coste(prueba, p, inmueble), gana = Number(p.venta) - c.total;
  const nombres = { precio: banco ? 'Oferta' : 'Puja', impuesto: 'Impuesto', cargas: 'Cargas', reforma: inmueble ? 'Reforma' : 'Reparaciones', desocupar: 'Desocupar', otros: 'Otros gastos' };
  const tramos = banco ? null : tramosJudiciales(s, l), entero = (x) => eur(Math.round(x));
  const avisos = [parteDe(l) && `${esc(parteDe(l))}: arriba pon lo que vale esa parte, no la propiedad entera.`, p.cargas === '' && inmueble && 'No se sabe si tiene cargas. Si las hay, tu máximo baja.',
    inmueble && p.itp === '' && l.cod_provincia && !['08', '17', '25', '43'].includes(l.cod_provincia) && `Está en ${esc(ccaaDe(l.cod_provincia))}, donde el impuesto es otro. Mira cuál es y ponlo en «Impuesto (%)»: mientras tanto se calcula con el de Cataluña.`].filter(Boolean);
  document.getElementById('cuentas').innerHTML = `${avisos.map((t) => `<p><b class="aviso-mal">${t}</b></p>`).join('')}${max == null ? '<p class="ambito">Pon cuánto vale en el mercado y verás hasta dónde puedes llegar.</p>' : `
    <p class="precio"><small>${banco ? 'Oferta máxima' : 'Puja máxima'}</small> ${eur(max)}</p>
    ${max === 0 ? '<p><b class="aviso-mal">Con estos gastos no salen las cuentas a ningún precio.</b></p>' : sal && sal > max ? `<p><b class="aviso-mal">${banco ? 'Pide' : 'Sale por'} ${eur(sal)}, por encima de tu máximo.</b></p>` : ''}
    ${max != null ? `<dl class="cuentas">${Object.entries(c.partes).filter(([, v]) => v).map(([k, v]) => `<div><dt>${nombres[k]}</dt><dd>${entero(v)}</dd></div>`).join('')}
      <div class="suma"><dt>Coste total</dt><dd>${entero(c.total)}</dd></div><div class="suma"><dt>${gana >= 0 ? 'Te queda' : 'Pierdes'}</dt><dd class="${gana >= 0 ? 'bien' : 'aviso-mal'}">${entero(Math.abs(gana))} (${Math.round(Math.abs(gana) / c.total * 100)} %)</dd></div></dl>` : ''}`}
    <div class="botonera"><button class="boton">Guardar cálculo</button>${max ? `<button type="button" class="boton suave" data-accion="usar-maximo" data-id="${s.id}" data-valor="${max}">Poner como mi máximo</button>` : ''}</div>
    ${tramos ? `<h3>Qué pasa según lo que ofrezcas</h3><dl class="tramos">${tramos.map(([pct, v, t]) => `<div><dt>Desde ${entero(v)} <small>${pct} %</small></dt><dd>${t}</dd></div>`).join('')}</dl><p class="ambito">Artículo 670 de la Ley de Enjuiciamiento Civil. En los procedimientos anteriores al 3 de abril de 2025 pueden valer otras reglas.</p>` : ''}
    <p class="ambito">${inmueble ? 'Impuesto general de Cataluña: 10 % hasta 600.000 €, y más a partir de ahí. Se paga sobre el valor de referencia del Catastro si es mayor que tu precio. Con 35 años o menos, familia numerosa u otros casos puede ser del 5 %. La obra nueva paga IVA en su lugar.' : 'Impuesto del 5 % en Cataluña. Si vende una empresa puede llevar IVA en su lugar: míralo en las condiciones.'} No cuenta impuestos ni gastos de una venta posterior.</p>`;
}

function revision(s, l) {
  const xs = riesgos(l, s.seguimiento?.plan?.riesgos, deBanco(s));
  return plegado(`Qué mirar antes de ${deBanco(s) ? 'comprar' : 'pujar'}`, `<form data-form="riesgos" data-id="${s.id}"><ul class="riesgos">${xs.map((x) => `<li><div><b>${x.titulo}</b><span>${x.nota}${x.segunAnuncio ? ' <i>Marcado según el anuncio.</i>' : ''}</span></div>
      <fieldset class="clases"><legend class="oculto">${x.titulo}</legend>${[['', 'Sin mirar'], ['bien', 'Bien'], ['mal', 'Problema']].map(([v, t]) => `<label><input type="radio" name="${x.k}" value="${v}" ${x.estado === v ? 'checked' : ''}><span>${t}</span></label>`).join('')}</fieldset></li>`).join('')}</ul></form>`, { id: 'revision', junto: `<span class="num" id="revisado">${textoRevision(xs)}</span>` });
}
const textoRevision = (xs) => { const mal = xs.filter((x) => x.estado === 'mal').length; return `${xs.filter((x) => x.estado).length} de ${xs.length} mirados${mal ? `, <b class="aviso-mal">${plural(mal, 'problema', 'problemas')}</b>` : ''}`; };

// ---------------------------------------------------------------- Ficha
const fila = (k, v) => (v == null || v === '' ? '' : `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`);

const mesFoto = (f) => { const [a, m] = f.split('-'); return m ? new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric' }).format(new Date(a, m - 1, 15)) : a; };
let imagenes = []; // las de la ficha abierta: { src, pie, enlace, clave, foto, punto, orientativa }

function galeria(s) {
  const l = [...s.lotes].sort((a, b) => a.numero - b.numero)[0];
  return `<section class="galeria" aria-label="Imágenes" data-id="${s.id}">
    <figure><div class="grande">${hueco(s, l)}<img id="grande" alt="" referrerpolicy="no-referrer" hidden><span class="punto" hidden></span></div><figcaption id="pie"></figcaption></figure>
    <div class="miniaturas"><span id="minis"></span>
      ${fotosDe(s.id).length < MAX_FOTOS ? `<label class="subir"><input type="file" accept="image/*" multiple data-fotos="${s.id}"><span>Añadir fotos</span></label>` : ''}</div>
    <p class="ayuda"><button type="button" class="enlace" data-accion="portada" hidden>Usar como portada</button> <button type="button" class="enlace" data-accion="quitar-foto" hidden>Quitar esta foto</button> <span class="con-raton">¿El anuncio original tiene fotos? Copia una allí (botón derecho, «Copiar imagen») y pégala aquí con Ctrl+V: saldrá la primera.</span></p>
  </section>`;
}

/** Reune las fotos propias, las del exterior, la vista aerea y la orientativa. */
async function prepararGaleria(id) {
  const caja = document.querySelector('.galeria');
  const s = buscarSubasta(id);
  const propias = fotosDe(id).map((f) => ({ src: f.datos, pie: 'Tu foto', clave: `foto:${f.id}`, foto: f.id }));
  imagenes = propias;
  pintarMiniaturas(s);
  const refs = [...new Map(s.lotes.filter(refCatastral).map((l) => [refCatastral(l).slice(0, 14), l])).values()];
  const suyas = s.lotes.flatMap((l) => oficiales(l).map((src) => ({ src, pie: `Foto publicada por ${s.organismo}.` })));
  const delExterior = [], aereas = [];
  await Promise.all(refs.map(async (l, i) => {
    const ref = refCatastral(l), lote = s.lotes.length > 1 ? `Lote ${l.numero}. ` : '';
    const [fotosFuera, sitio] = await Promise.all([exterior(ref), situar(ref)]);
    delExterior[i] = fotosFuera.map((x) => ({ src: x.src, clave: x.origen, pie: `${lote}${x.nombre}${x.fecha ? `, ${mesFoto(x.fecha)}` : ', sin fecha'}. ${x.credito}` }));
    if (!sitio) return;
    const paseo = `<a href="https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${sitio.lat},${sitio.lon}" target="_blank" rel="noopener noreferrer">Pasear en Street View</a>`;
    const mapa = document.querySelector(`[data-mapa="${ref}"]`);
    // Las condiciones de Google en Europa no dejan juntar sus fotos con ningun mapa.
    if (fotosFuera.some((x) => x.origen === 'google')) { if (mapa) mapa.innerHTML = paseo; return; }
    aereas[i] = { src: aerea(sitio), punto: true, pie: `${lote}Vista aérea. PNOA CC-BY 4.0 scne.es` };
    if (mapa) mapa.innerHTML = `<a href="https://www.google.com/maps/search/?api=1&query=${sitio.lat},${sitio.lon}" target="_blank" rel="noopener noreferrer">Abrir en el mapa</a> ${paseo}${sitio.direccion ? `<span>Dirección en el Catastro: ${esc(sitio.direccion)}</span>` : ''}`;
  }));
  const reales = [...propias, ...suyas, ...delExterior.flat(), ...aereas.filter(Boolean)];
  if (!reales.length) {
    const [l] = s.lotes, x = await orientativa(s, l, municipios.get(l.cod_municipio));
    if (x) {
      const c = await credito(x.archivo);
      const que = l.tipo === 'inmueble' ? `Foto del municipio, no del inmueble.` : l.tipo === 'vehiculo' ? 'Foto orientativa de un modelo parecido, no del vehículo que se subasta.' : 'Foto orientativa, no del bien que se subasta.';
      reales.push({ src: x.src, pie: que, enlace: c, orientativa: true });
    }
  }
  if (!caja.isConnected || reales.length === propias.length) return;
  imagenes = reales;
  pintarMiniaturas(s);
}

function refrescarGaleriaVacia() {
  document.getElementById('minis').innerHTML = '';
  document.getElementById('grande').hidden = true;
  document.querySelector('.punto').hidden = true;
  document.getElementById('pie').textContent = '';
}

function pintarMiniaturas(s) {
  const elegida = s.seguimiento?.portada;
  imagenes.sort((a, b) => (b.clave === elegida && !!elegida) - (a.clave === elegida && !!elegida));
  document.getElementById('minis').innerHTML = imagenes.length < 2 ? '' : imagenes.map((x, i) => `<button type="button" data-accion="ver-imagen" data-n="${i}" aria-label="Ver imagen ${i + 1}: ${esc(x.pie)}"><img src="${esc(x.src)}" alt="" referrerpolicy="no-referrer"></button>`).join('');
  if (imagenes.length) mostrarImagen(0);
}

function mostrarImagen(n) {
  const x = imagenes[n], img = document.getElementById('grande');
  document.querySelectorAll('#minis button').forEach((b) => (Number(b.dataset.n) === n ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
  img.src = x.src;
  img.alt = x.pie;
  img.hidden = false;
  img.classList.toggle('entera', !x.orientativa && !x.punto);
  document.querySelector('.punto').hidden = !x.punto;
  document.getElementById('pie').innerHTML = esc(x.pie) + (x.enlace ? ` <a href="${urlSegura(x.enlace.enlace)}" target="_blank" rel="noopener noreferrer">${esc(x.enlace.texto)}</a>` : '');
  const portada = document.querySelector('[data-accion="portada"]'), quitar = document.querySelector('[data-accion="quitar-foto"]');
  portada.hidden = !x.clave || n === 0;
  portada.dataset.clave = x.clave ?? '';
  quitar.hidden = !x.foto;
  quitar.dataset.foto = x.foto ?? '';
}

async function subirFotos(id, archivos) {
  const nuevas = [...archivos].filter((a) => a.type.startsWith('image/')).slice(0, MAX_FOTOS - fotosDe(id).length);
  if (!nuevas.length) return avisar('Ahí no hay ninguna imagen, o ya has llegado al máximo de 8.', true);
  avisar('Guardando fotos…');
  try {
    for (const a of nuevas) fotos.push(await datos.anadirFoto(id, await reducir(a)));
    avisar(nuevas.length === 1 ? 'Foto guardada.' : `${nuevas.length} fotos guardadas.`);
  } finally {
    if (location.hash === `#/subasta/${id}`) refrescarGaleria(id);
  }
}

// Solo se cambia la galeria, para no perder lo que se este escribiendo en las notas.
function refrescarGaleria(id) {
  document.querySelector('.galeria').outerHTML = galeria(buscarSubasta(id));
  prepararGaleria(id);
}

/** Precio de salida, deposito y valor, con la explicacion de cada uno. */
function resumenDinero(s, l) {
  if (deBanco(s)) return `<p class="precio">${l.valor_subasta == null ? '<small>Precio sin apuntar</small>' : eur(l.valor_subasta)}</p><p class="ayuda">${cambioDePrecio(s) ? `<span class="dinero">${cambioDePrecio(s)}</span> ` : ''}Precio que apuntaste el ${diaCorto(revisadoEl(s))}. Puede haber cambiado en su web.</p>`;
  const sal = salida(s, l), dep = deposito(s, l), v = l.valor_subasta;
  const linea = (k, n, nota) => `<div><dt>${k}</dt><dd>${n == null ? 'Sin publicar' : eur(n)}</dd>${nota && !nota.endsWith('del anuncio.') ? `<p>${esc(nota)}</p>` : ''}</div>`;
  return `<dl class="dinero">${linea('Puja desde', sal?.valor, sal?.nota)}${linea('Depósito para poder pujar', dep?.valor, dep?.nota)}${v != null && Number(v) !== sal?.valor ? linea('Valor de subasta', v) : ''}</dl>${!sal && !dep ? '<p class="ayuda">Los importes están en el anuncio oficial.</p>' : ''}`;
}

/** Lo que ya se sabe de los riesgos, en palabras. */
function resumenRiesgos(s, l) {
  const xs = revisados(s), cargas = Number(l.detalles?.cargas ?? 0), de = (e) => xs.filter((x) => x.estado === e).map((x) => (x.k === 'cargas' && e === 'mal' && cargas ? `Cargas de ${l.detalles.cargas_minimo ? 'al menos ' : ''}${eur(cargas)}, que paga quien compra` : x.k === 'completa' && e === 'mal' && parteDe(l) ? `${parteDe(l)}, no la propiedad completa` : x.titulo));
  const mal = de('mal'), bien = de('bien'), faltan = de('');
  const lista = (titulo, ys, clase = '') => (ys.length ? `<p class="${clase}"><b>${titulo}:</b> ${esc(ys.join('; '))}.</p>` : '');
  return lista(mal.length === 1 ? 'Problema' : 'Problemas', mal, 'aviso-mal') + lista('Bien', bien) + lista('Falta mirar', faltan);
}

/** El siguiente paso, segun como este la subasta. */
function queHago(s, l) {
  const e = estado(s), dep = s.lotes.length === 1 && deposito(s, l), sinSaber = l.tipo === 'sin_clasificar';
  if (deBanco(s)) return 'Abre el anuncio, comprueba que sigue a la venta y calcula hasta cuánto puedes ofrecer.';
  if (terminada(s)) return 'Ya ha terminado. No tienes que hacer nada.';
  if (e === 'suspendida') return 'Está parada. Guárdala y vuelve a mirar el anuncio dentro de unos días.';
  if (e === 'plazo cerrado') return 'Ya no se admiten pujas nuevas.';
  if (sinSaber) return `Abre el anuncio para ver qué se subasta.${esDelPortal(s) ? ' Luego copia su página y pégala en «Rellenar»: se completará sola.' : ' Luego marca abajo qué es.'}`;
  if (e === 'próxima') return `Todavía no se puede pujar. Guárdala y ten listo el depósito${dep ? ` de ${eur(dep.valor)}` : ''}.`;
  return `Lee el anuncio oficial y calcula hasta cuánto puedes pujar. Si te interesa, prepara el depósito${dep ? ` de ${eur(dep.valor)}` : ''} unos días antes de que acabe.`;
}
function ficha(id) {
  const s = buscarSubasta(id);
  if (!s) return marco('', '<h1>Subasta no encontrada</h1><p>Puede que ya se haya borrado. <a href="#/inicio">Volver al inicio</a></p>');
  const p = plazo(s), g = s.seguimiento ?? {}, b = diasParaBorrar(s);
  const enlace = urlSegura(s.enlace), boe = urlSegura(s.enlace_boe);
  const lotes = [...s.lotes].sort((a, c) => a.numero - c.numero);
  const precios = lotes.map((l) => precioDe(s, l)).filter((x) => x != null);
  const banco = deBanco(s), [uno] = lotes, solo = lotes.length === 1, conocido = uno.tipo !== 'sin_clasificar';
  const sitio = [...new Set(lotes.filter((l) => l.tipo !== 'sin_clasificar').map((l) => [l.detalles?.direccion, nombreLugar(l)].filter(Boolean).join('. ')))].join(' · ') || s.organismo;
  const que = solo ? [claseDe(s, uno), ...clavesDe(uno)].join(', ') : `${lotes.length} lotes: ${[...new Set(lotes.map((l) => claseDe(s, l).toLowerCase()))].join(', ')}`;
  const respuesta = (pregunta, texto, clase = '') => `<section class="respuesta ${clase}"><h2>${pregunta}</h2>${texto}</section>`;
  marco(banco ? 'bancos' : Object.keys(SECCIONES).find((k) => SECCIONES[k].tipo === uno.tipo) ?? '', `
    <a class="volver" href="#/inicio" data-accion="volver">← Volver</a>
    <div class="ficha">
      ${galeria(s)}
      <aside class="resumen">
        <h1>${esc(s.titulo)}</h1>
        ${b != null ? `<p class="nota-borrado">Se borra ${b === 0 ? 'esta noche' : `en ${plural(b, 'día', 'días')}`}, con sus fotos y notas.</p>` : ''}
        ${respuesta('¿Qué es?', `<p><b>${esc(que)}</b></p><p>${esc(sitio)}</p>${conocido ? '' : `<div class="decidir">${['inmueble', 'vehiculo', 'pertenencia'].map((t) => `<button class="opcion" data-accion="clasificar" data-id="${s.id}" data-tipo="${t}">${TIPOS[t]}</button>`).join('')}</div>`}`)}
        ${respuesta('¿Cuánto cuesta?', `${solo ? resumenDinero(s, uno) : `<p class="precio">${precios.length ? `<small>Desde</small> ${eur(Math.min(...precios))}` : '<small>Sin publicar</small>'}</p><p class="ayuda">Cada lote tiene su precio y su depósito. Están en «Todos los datos».</p>`}${conocido ? `<button class="boton suave" data-accion="mercado" data-id="${s.id}">Comparar con el mercado</button>` : ''}`)}
        ${banco ? '' : respuesta('¿Cuándo acaba?', `<p><b>${esc(p.fecha)}</b>${p.resta ? `. ${p.resta[0].toUpperCase()}${esc(p.resta.slice(1))}.` : ''}</p>${limite(s) > Date.now() && !terminada(s) ? `<button class="enlace" data-accion="calendario" data-id="${s.id}">Añadir al calendario</button>` : ''}`, p.clase)}
        ${conocido ? respuesta('¿Qué riesgos tiene?', `<div id="riesgos-resumen">${resumenRiesgos(s, uno)}</div>${solo ? '' : '<p>Mira cada lote por separado.</p>'}` + '<button class="enlace" data-accion="abrir" data-que="revision">Ver qué hay que mirar</button>') : ''}
        ${respuesta('¿Qué hago ahora?', `<p>${queHago(s, uno)}</p>
        <div class="botonera">
          ${enlace ? `<a class="boton" href="${enlace}" target="_blank" rel="noopener noreferrer" ${necesitaPasos(s.enlace) ? `data-accion="oficial" data-id="${s.id}"` : ''}>${banco ? 'Ver el anuncio' : 'Ver el anuncio oficial'}</a>` : ''}
          ${!conocido && esDelPortal(s) ? `<a class="boton suave" href="#/rellenar/${s.id}">Rellenar</a>` : solo && conocido && !terminada(s) ? '<button class="boton suave" data-accion="abrir" data-que="calculadora">Calcular mi máximo</button>' : ''}
          <button class="boton suave" data-accion="favorita" data-id="${s.id}" aria-pressed="${!!g.favorita}">${CORAZON}<span>${g.favorita ? 'Guardada' : 'Guardar'}</span></button>
        </div>
        ${s.fuente === 'seg_social' && uno.detalles?.expediente ? `<p class="ayuda">La web de la Seguridad Social tarda unos segundos en abrirla. Expediente ${esc(uno.detalles.expediente)}, lote ${esc(uno.detalles.lote_oficial)}.</p>` : ''}`)}
      </aside>
    </div>
    <section class="lote" id="mercado" aria-live="polite" hidden></section>
    ${banco ? preciosBanco(s) : ''}
    ${solo && conocido ? calculadora(s, uno) : ''}
    ${conocido ? revision(s, uno) : ''}
    ${!banco && solo && conocido ? `<details class="lote plegado" id="adjudicadas" data-id="${s.id}" hidden></details>` : ''}
    ${plegado('Todos los datos', `    ${lotes.map((l) => {
      const d = l.detalles ?? {}, ref = refCatastral(l);
      const sal = salida(s, l), dep = deposito(s, l), dist = distancia(l);
      const dato = (k, v) => fila(k, v || 'Sin publicar');
      const datosLote = `${banco ? dato('Precio', eur(l.valor_subasta)) : `${dato('Puja desde', sal && eur(sal.valor))}${dato('Depósito para pujar', dep && eur(dep.valor))}${dato('Valor de subasta', eur(l.valor_subasta))}${fila('Tasación', eur(l.tasacion))}${dato('Cargas anteriores', d.cargas === 0 ? 'Ninguna' : d.cargas_minimo ? `Al menos ${eur(d.cargas)}` : eur(d.cargas))}`}
        ${fila('Modalidad', l.detalles?.modalidad)}${fila('Se vende', parteDe(l))}${l.tipo === 'sin_clasificar' ? '' : fila(l.tipo === 'vehiculo' && s.fuente === 'seg_social' ? 'Provincia que lo subasta' : 'Ubicación', nombreLugar(l))}${fila(`Distancia a ${ORIGEN.nombre}`, dist && `${dist.km} km en línea recta${dist.aprox ? ', hasta la capital de la provincia' : ''}`)}
        ${l.tipo === 'inmueble' ? `${dato('Superficie', d.superficie && `${miles(d.superficie)} m²`)}${dato('Referencia catastral', d.referencia_catastral)}` : ''}
        ${l.tipo === 'vehiculo' ? `${dato('Marca', d.marca)}${dato('Modelo', d.modelo)}${dato(d.anio_estimado ? 'Año aproximado, por la matrícula' : 'Año', d.anio)}${dato('Kilómetros', d.kilometros && miles(d.kilometros))}${dato('Combustible', d.combustible)}${dato('Matrícula', d.matricula)}${dato('Llaves', d.llaves)}${dato('Documentación', d.documentacion)}` : ''}${fila('Situación posesoria', d.posesion)}${fila('Se puede visitar', d.visitable)}${fila('Vivienda habitual', d.vivienda_habitual)}`;
      return `<section class="dato-lote">${solo ? '' : `<h3>Lote ${l.numero}: ${esc(claseDe(s, l))}</h3>`}
        ${l.descripcion && l.descripcion !== s.titulo ? `<p>${esc(l.descripcion)}</p>` : ''}
        ${d.bienes ? `<ul class="bienes">${d.bienes.map((x) => `<li>${esc(x.nombre)}<span>${x.tasacion == null ? '' : eur(x.tasacion)}</span></li>`).join('')}</ul>` : ''}
        ${d.documentos ? `<p class="portales">${d.documentos.map((x, i, xs) => `<a class="boton suave" href="${urlSegura(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.nombre)}${xs.filter((y) => y.nombre === x.nombre).length > 1 ? ` ${xs.slice(0, i + 1).filter((y) => y.nombre === x.nombre).length}` : ''} (PDF)</a>`).join('')}</p>` : ''}
        ${datosLote.trim() ? `<dl class="datos">${datosLote}</dl>` : '<p class="ambito">El anuncio del BOE no da más datos. Están en el anuncio oficial.</p>'}
        ${ref ? `<p class="mapa" data-mapa="${ref}"></p>` : d.direccion ? `<p class="mapa"><a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${d.direccion}, ${d.codigo_postal ?? ''} ${nombreLugar(l)}`)}" target="_blank" rel="noopener noreferrer">Buscar la dirección en el mapa</a></p>` : ''}</section>`;
    }).join('')}
      <section class="dato-lote"><h3>${banco ? 'Origen' : 'Fechas y origen'}</h3><dl class="datos">
      ${fila('Apertura', fecha(s.inicio))}${fila('Fin para pujar u ofertar', fecha(s.fin))}${fila('Acto de subasta', fecha(s.celebracion))}${fila('Lugar del acto', uno.detalles?.lugar_acto)}
      ${fila(banco ? 'Banco o portal' : 'Organismo', s.organismo)}${fila('Expediente', uno.detalles?.expediente)}${banco ? fila('Guardado', fecha(s.creada)) : fila('Identificador', s.id_oficial) + fila('Fuente', FUENTES[s.fuente])}</dl>
      ${boe && boe !== enlace ? `<p class="mapa"><a href="${boe}" target="_blank" rel="noopener noreferrer">Ver la publicación en el BOE</a></p>` : ''}</section>`)}
    ${plegado('Mis notas', `<form data-form="notas" data-id="${s.id}" class="campos">
        <label>${banco ? 'Mi oferta máxima' : 'Mi puja máxima'} (€)<input type="number" name="puja_maxima" min="0" step="0.01" value="${esc(g.puja_maxima)}"></label>
        <label class="fase">Cómo la llevo<select data-fase="${s.id}">${opcion('', 'Sin estudiar', faseDe(s))}${opciones(banco ? FASES_BANCO : FASES, faseDe(s))}</select></label>
        <label class="ancho">Notas<textarea name="nota" rows="3">${esc(g.nota)}</textarea></label>
        <button class="boton">Guardar notas</button>
      </form>`, { junto: g.nota || g.puja_maxima ? '<span class="num">Hay algo apuntado</span>' : '' })}
    <div class="botonera">${conocido && esDelPortal(s) ? `<a class="boton suave" href="#/rellenar/${s.id}">Rellenar con el portal</a>` : ''}<a class="boton suave" href="#/editar/${s.id}">Corregir datos</a><button class="boton suave" data-accion="descartar" data-id="${s.id}">Descartar</button></div>
    <p class="legal">${banco ? 'Antes de ofertar, pregunta si está ocupado, si se vende la propiedad completa y qué gastos y deudas asumes. «Cesión de remate» significa que todavía viene de una subasta y no se puede visitar ni hipotecar como un piso normal.' : 'Datos orientativos. Antes de pujar, comprueba siempre las cargas, las condiciones y los importes en el anuncio oficial.'}</p>`);
  prepararGaleria(id);
  pintarCuentas();
  // Es un extra: si falla, la ficha sigue igual.
  if (!banco && solo && conocido) pintarAdjudicadas(s, uno).catch((e) => console.error(e));
}

// Fecha y hora de un <input> interpretada siempre como hora de Madrid.
const aCampo = (f) => (f ? new Intl.DateTimeFormat('sv-SE', { ...zona, dateStyle: 'short', timeStyle: 'short' }).format(new Date(f)).replace(' ', 'T') : '');
function deCampo(v) {
  if (!v) return null;
  const utc = Date.parse(`${v}Z`);
  return new Date(2 * utc - Date.parse(`${aCampo(utc)}Z`)).toISOString();
}

const opcionesClase = (tipo, actual) => opcion('', 'Deducir del texto', actual) + clasesDe(tipo).map(([k, t]) => opcion(k, t, actual)).join('');

function campoLote(l = {}, i) {
  const d = l.detalles ?? {};
  const tipo = l.tipo ?? 'inmueble';
  const campo = (n, t, v, extra = 'type="text"') => `<label>${t}<input name="${n}" value="${esc(v)}" ${extra}></label>`;
  const num = 'type="number" min="0" step="0.01"';
  return `<fieldset class="lote-form" data-numero="${l.numero ?? i + 1}" data-tipo="${tipo}" data-detalles="${esc(JSON.stringify(d))}"><legend>Lote ${l.numero ?? i + 1}</legend><div class="campos">
    <label>Tipo<select name="tipo">${Object.entries(TIPOS).map(([k, t]) => `<option value="${k}" ${k === tipo ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
    <label class="con-clase">Clase<select name="d_subtipo">${opcionesClase(tipo, d.subtipo)}</select></label>
    <label>Provincia<select name="cod_provincia"><option value="">Sin indicar</option>${provincias.map((p) => `<option value="${p.cod}" ${p.cod === l.cod_provincia ? 'selected' : ''}>${esc(p.nombre)}</option>`).join('')}</select></label>
    <label>Municipio<select name="cod_municipio">${opcionesMunicipio(l.cod_provincia, l.cod_municipio)}</select></label>
    <label class="ancho">Descripción<textarea name="descripcion" rows="2">${esc(l.descripcion)}</textarea></label>
    ${campo('valor_subasta', 'Valor de subasta (€)', l.valor_subasta, num)}${campo('tasacion', 'Tasación (€)', l.tasacion, num)}${campo('puja_minima', 'Puja mínima (€)', l.puja_minima, num)}${campo('deposito', 'Depósito (€)', l.deposito, num)}
    <div class="solo-inmueble campos ancho">${campo('d_superficie', 'Superficie (m²)', d.superficie, num)}${campo('d_referencia_catastral', 'Referencia catastral', d.referencia_catastral)}</div>
    <div class="solo-vehiculo campos ancho">${campo('d_marca', 'Marca', d.marca)}${campo('d_modelo', 'Modelo', d.modelo)}${campo('d_anio', 'Año', d.anio, 'type="number" min="1900" max="2100"')}${campo('d_kilometros', 'Kilómetros', d.kilometros, 'type="number" min="0"')}${campo('d_combustible', 'Combustible', d.combustible)}</div>
    ${i ? '<button type="button" class="enlace" data-accion="quitar-lote">Quitar este lote</button>' : ''}
  </div></fieldset>`;
}

const opcionesMunicipio = (prov, actual) => `<option value="">Sin indicar</option>${prov ? [...municipios].filter(([c]) => c.startsWith(prov)).sort((a, b) => a[1].localeCompare(b[1], 'es')).map(([c, n]) => `<option value="${c}" ${c === actual ? 'selected' : ''}>${esc(n)}</option>`).join('') : ''}`;

function formulario(id) {
  const s = id ? subastas.find((x) => x.id === id) : { lotes: [{}], estado: 'activa' };
  if (!s) return ficha(id);
  if (id && deBanco(s)) return formularioBanco(s);
  marco('ajustes', `
    <a class="volver" href="${id ? `#/subasta/${id}` : '#/inicio'}">← ${id ? 'Volver a la ficha' : 'Volver'}</a>
    <h1>${id ? 'Completar o corregir' : 'Añadir una subasta'}</h1>
    <form data-form="subasta" data-id="${id ?? ''}">
      <div class="campos">
        <label class="ancho">Título<input name="titulo" required maxlength="300" value="${esc(s.titulo)}"></label>
        <label class="ancho">Enlace al anuncio oficial<input name="enlace" type="url" pattern="https?://.+" value="${esc(s.enlace)}"></label>
        <label>Organismo<input name="organismo" value="${esc(s.organismo)}"></label>
        <label>Estado<select name="estado">${['activa', 'suspendida', 'cancelada', 'finalizada'].map((e) => `<option ${e === s.estado ? 'selected' : ''}>${e}</option>`).join('')}</select></label>
        <label>Apertura<input name="inicio" type="datetime-local" value="${aCampo(s.inicio)}"></label>
        <label>Fin para pujar<input name="fin" type="datetime-local" value="${aCampo(s.fin)}"></label>
      </div>
      <p class="ambito">Las fechas van en hora peninsular. Sin fecha de fin no se puede calcular el borrado a los 30 días.</p>
      <div id="lotes">${[...s.lotes].sort((a, b) => a.numero - b.numero).map(campoLote).join('')}</div>
      <button type="button" class="enlace" data-accion="otro-lote">Añadir otro lote</button>
      <div class="botonera"><button class="boton">Guardar subasta</button></div>
    </form>`);
}

async function guardarFormulario(form) {
  const v = Object.fromEntries(new FormData(form));
  const id = Number(form.dataset.id) || null;
  const previa = id ? subastas.find((s) => s.id === id) : null;
  const inicio = deCampo(v.inicio), fin = deCampo(v.fin);
  if (inicio && fin && inicio >= fin) return avisar('El fin tiene que ser posterior a la apertura.', true);
  const n = (x) => (x === '' ? null : Number(x));
  const lotes = [...form.querySelectorAll('.lote-form')].map((fs) => {
    const c = (nombre) => fs.querySelector(`[name="${nombre}"]`).value.trim();
    const tipo = c('tipo');
    const detalles = JSON.parse(fs.dataset.detalles);
    const propios = { inmueble: ['superficie', 'referencia_catastral'], vehiculo: ['marca', 'modelo', 'anio', 'kilometros', 'combustible'] };
    for (const k of [...Object.values(propios).flat(), 'subtipo']) delete detalles[k];
    if (c('d_subtipo')) detalles.subtipo = c('d_subtipo');
    for (const k of propios[tipo] ?? []) {
      const valor = c(`d_${k}`);
      if (valor) detalles[k] = ['superficie', 'anio', 'kilometros'].includes(k) ? Number(valor) : valor;
    }
    if (detalles.anio !== JSON.parse(fs.dataset.detalles).anio) delete detalles.anio_estimado;
    return { numero: Number(fs.dataset.numero), tipo, descripcion: c('descripcion') || null, cod_provincia: c('cod_provincia') || null, cod_municipio: c('cod_municipio') || null,
      valor_subasta: n(c('valor_subasta')), tasacion: n(c('tasacion')), puja_minima: n(c('puja_minima')), deposito: n(c('deposito')), detalles };
  });
  const portal = v.enlace.match(/[?&]\w+=(SUB-[A-Z]+-\d{4}-\w+)/)?.[1];
  const id_oficial = previa?.id_oficial ?? portal ?? `MANUAL-${crypto.randomUUID()}`;
  const repetida = !id && subastas.find((s) => s.id_oficial === id_oficial);
  if (repetida) { avisar('Esta subasta ya estaba guardada.'); location.hash = `#/subasta/${repetida.id}`; return; }
  const p = { id_oficial, fuente: previa?.fuente ?? 'manual', publicada: previa?.publicada ?? null, enlace_boe: previa?.enlace_boe ?? null,
    celebracion: previa?.celebracion ?? null, titulo: v.titulo.trim(), organismo: v.organismo.trim() || null, estado: v.estado, enlace: v.enlace.trim() || null, inicio, fin, lotes };
  const nuevo = await datos.guardar(p, id);
  await recargar();
  avisar('Subasta guardada.');
  location.hash = `#/subasta/${nuevo}`;
}

// ---------------------------------------------------------------- Rellenar con el texto del portal o de una alerta
const porComprobar = () => subastas.filter((s) => quizaTerminada(s) && s.estado === 'activa');
function pintarRellenar(id, comprobar = false) {
  const s = id ? buscarSubasta(id) : null, enlace = urlSegura(s?.enlace), dudosas = comprobar ? porComprobar() : [];
  // Ninguna ha cerrado antes de los 20 dias de pujas.
  const desde = Math.min(...dudosas.map((x) => Date.parse(x.publicada))) + 20 * DIA, dia = (t) => new Date(t).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Europe/Madrid' });
  if (id && !s) return ficha(id);
  marco('', `
    <a class="volver" href="${s ? `#/subasta/${id}` : '#/clasificar'}">← ${s ? 'Volver a la ficha' : 'Volver'}</a>
    <h1>${s ? 'Rellenar' : comprobar ? 'Comprobar si han terminado' : 'Rellenar varias'}</h1>
    ${s ? `<p>${esc(s.titulo)} · ${esc(s.id_oficial)}</p>
    <ol class="pasos"><li>${enlace ? `<a href="${enlace}" target="_blank" rel="noopener noreferrer">Abre esta subasta en el portal</a>` : 'Abre esta subasta en el portal'}.</li>
      <li>Selecciona toda la página (Ctrl+A), cópiala (Ctrl+C) y pégala aquí (Ctrl+V).</li>
      <li>Haz lo mismo con las pestañas «Bienes» o «Lotes» y «Autoridad gestora», una debajo de otra.</li></ol>`
    : comprobar ? (dudosas.length ? `<p><b>${plural(dudosas.length, 'subasta', 'subastas')}</b> sin comprobar. Ninguna se borra hasta que el portal diga que ha terminado.</p>
    <ol class="pasos"><li><a href="https://subastas.boe.es/subastas_ava.php" target="_blank" rel="noopener noreferrer">Abre el buscador del Portal de Subastas</a>.</li>
      <li>En el estado elige <b>Cualquiera</b>. En «Fecha fin Subasta» pon de <b>${dia(desde)}</b> a <b>${dia(Date.now() - DIA)}</b>. En «Resultados por página», <b>500</b>. Pulsa Buscar.</li>
      <li>Selecciona toda la página (Ctrl+A), cópiala (Ctrl+C) y pégala aquí (Ctrl+V). Si hay más páginas, repítelo con cada una.</li></ol>
    <p class="ambito">Solo se actualizan las que ya tienes. Las terminadas se borran solas unos 30 días después de cerrar.</p>` : '<p>No hay ninguna por comprobar.</p>')
    : `<p>Con una sola copia se completan hasta 500 subastas:</p>
    <ol class="pasos"><li><a href="https://subastas.boe.es/subastas_ava.php" target="_blank" rel="noopener noreferrer">Abre el buscador del Portal de Subastas</a>.</li>
      <li>Elige <b>Celebrándose</b>, el tipo de bien (por ejemplo, <b>Inmuebles</b>) y, en «Resultados por página», <b>500</b>. Pulsa Buscar.</li>
      <li>Selecciona toda la página (Ctrl+A), cópiala (Ctrl+C) y pégala aquí (Ctrl+V). Si hay más páginas, repítelo con cada una.</li></ol>
    <p class="ambito">También puedes pegar un correo de alerta entero, o varios seguidos.</p>`}
    <form data-form="rellenar" data-id="${id || ''}" ${comprobar ? 'data-comprobar' : ''}>
      ${s || comprobar ? '' : `<div class="campos"><label>¿Qué tipo de bien has elegido?<select name="pista">${opcion('', 'No lo sé', '')}${opcion('inmueble', 'Inmuebles', '')}${opcion('vehiculo', 'Vehículos', '')}${opcion('pertenencia', 'Otros bienes muebles', '')}</select></label>
      <label>¿Qué provincia has elegido?<select name="prov">${opcion('', 'Ninguna o varias', '')}${provincias.map((p) => opcion(p.cod, p.nombre, '')).join('')}</select></label></div>`}
      <label>Texto copiado<textarea name="pegado" rows="9" spellcheck="false"></textarea></label>
      <div id="entendido" aria-live="polite"></div>
      <div class="botonera"><button class="boton" disabled>Guardar datos</button></div>
    </form>`);
}

/** Lo que se va a guardar con el texto pegado, o el motivo por el que no se puede. */
function entender(form) {
  const texto = form.elements.pegado.value, s = Number(form.dataset.id) ? buscarSubasta(form.dataset.id) : null;
  if (!texto.trim()) return { cambios: [] };
  const { lista, avisos } = leerTexto(texto, { municipios: [...municipios], provincias }, { pista: form.elements.pista?.value || null, prov: form.elements.prov?.value || null });
  if (avisos.length) return { cambios: [], motivo: avisos[0] };
  if (!lista.length) return { cambios: [], motivo: 'No encuentro datos de una subasta en este texto. Copia la página entera del portal o el correo de alerta completo.' };
  const suya = (x) => (x.id ?? s?.id_oficial) === s?.id_oficial;
  if (s && !lista.some(suya)) return { cambios: [], motivo: `Este texto es de otra subasta (${lista[0].id}).` };
  if (!s && lista.some((x) => !x.id)) return { cambios: [], motivo: 'Falta el identificador de la subasta (SUB-…). Copia también la pestaña de información general.' };
  const fuera = s ? lista.filter((x) => !suya(x)) : lista.filter((x) => descartadas.has(x.id)), ids = fuera.map((x) => x.id).join(', ');
  const nota = !fuera.length ? '' : s ? `El texto trae también datos de otra subasta (${ids}). Esos no se guardan aquí.` : `${fuera.length === 1 ? 'Hay una que descartaste y se queda' : `Hay ${fuera.length} que descartaste y se quedan`} fuera: ${ids}.`;
  // Una terminada que no estaba guardada no interesa; al comprobar, ninguna nueva.
  const sobra = (x) => !s && ('comprobar' in form.dataset || ['finalizada', 'cancelada'].includes(x.estado)) && !subastas.some((y) => y.id_oficial === x.id);
  const buenas = lista.filter((x) => !fuera.includes(x) && !sobra(x));
  if (!buenas.length) return { cambios: [], motivo: nota || 'Ninguna de estas subastas está en tu web. Prueba con la página siguiente.' };
  return { nota, cambios: buenas.map((x) => {
    const previa = s ?? subastas.find((y) => y.id_oficial === x.id) ?? null;
    return { previa, p: combinar(previa, x, [...municipios]) };
  }) };
}
function verPegado(form) {
  const { cambios, motivo, nota } = entender(form), nuevas = cambios.filter((c) => !c.previa).length;
  form.querySelector('button').disabled = !cambios.length;
  document.getElementById('entendido').innerHTML = motivo ? `<p class="ambito"><strong>${esc(motivo)}</strong></p>` : !cambios.length ? '' : `
    <h2>Se va a guardar</h2>${nota ? `<p class="ambito">${esc(nota)}</p>` : ''}${cambios.length > 1 ? `<p class="ambito">${plural(cambios.length - nuevas, 'subasta completada', 'subastas completadas')} y ${plural(nuevas, 'nueva', 'nuevas')}.</p>` : ''}
    <ul class="pendientes">${cambios.slice(0, 20).map(({ p }) => {
      const [l] = p.lotes, d = l.detalles, datos = [TIPOS[l.tipo], l.cod_provincia && nombreLugar(l), ...clavesDe(l), l.valor_subasta != null && `Valor ${eur(l.valor_subasta)}`, l.deposito != null && `Depósito ${eur(l.deposito)}`, d.cargas != null && `Cargas ${d.cargas_minimo ? 'de al menos ' : ''}${eur(d.cargas)}`, p.fin && `Hasta el ${fecha(p.fin)}`, p.estado !== 'activa' && `Estado: ${p.estado}`];
      return `<li><div><strong>${esc(p.titulo)}</strong><span>${esc(datos.filter(Boolean).join(' · '))}</span></div></li>`;
    }).join('')}</ul>${cambios.length > 20 ? `<p class="ambito">Y ${cambios.length - 20} más.</p>` : ''}`;
}

async function guardarRellenado(form) {
  const { cambios, motivo } = entender(form);
  if (!cambios.length) return avisar(motivo ?? 'Pega primero el texto.', true);
  const fallos = [];
  let ultima;
  const cola = [...cambios], total = cola.length, boton = form.querySelector('button');
  await Promise.all(Array.from({ length: 5 }, async () => {
    for (let x; (x = cola.shift());) {
      try { ultima = await datos.guardar(x.p, x.previa?.id); } catch (e) { console.error(e); fallos.push(x.p.id_oficial); }
      if (total > 20) boton.textContent = `Guardando, faltan ${cola.length}`;
    }
  }));
  boton.textContent = 'Guardar datos';
  await recargar();
  if (fallos.length) return avisar(`No se han podido guardar ${fallos.length}: ${fallos.slice(0, 3).join(', ')}.`, true);
  avisar(cambios.length === 1 ? 'Datos guardados.' : `${cambios.length} subastas guardadas.`);
  if ('comprobar' in form.dataset) return pintarRellenar(0, true); // para pegar la pagina siguiente
  location.hash = cambios.length === 1 ? `#/subasta/${ultima}` : '#/inicio';
}

// ---------------------------------------------------------------- Panel de control
const LEIDAS = {
  boe_api: 'BOE: juzgados de toda España, Hacienda y otros organismos', seg_social: 'Seguridad Social', cido: 'Ayuntamientos y organismos catalanes (CIDO)',
  placsp: 'Ayuntamientos y organismos de España (Plataforma de Contratación)', placsp_autonomicas: 'Organismos con plataforma autonómica',
  boletines: 'Ayuntamientos que anuncian en su boletín provincial o autonómico',
  decomisos: 'Bienes decomisados (Policía, Guardia Civil y Aduanas)', aduanas: 'Aduanas',
  patrimonio_estado: 'Patrimonio del Estado (Hacienda)', defensa: 'Ministerio de Defensa (INVIED)',
  base_tarragona: 'BASE, Diputació de Tarragona',
};
/** Boletines que se leen, con su web. */
const BOLETINES = {
  'A Coruña': 'bop.dacoruna.gal/bopportal/', 'Ciudad Real': 'bop.dipucr.es/', Teruel: '236ws.dpteruel.es/DPT/bopt.nsf', Zaragoza: 'boletin.dpz.es/BOPZ/', Álava: 'www.araba.eus/botha/', Ávila: 'www.diputacionavila.es/boletin-oficial/',
  Cáceres: 'bop.dip-caceres.es/', Cádiz: 'www.bopcadiz.es/', Cantabria: 'boc.cantabria.es/boces/', Castellón: 'bop.dipcas.es/PortalBOP/', Córdoba: 'bop.dipucordoba.es/',
  Granada: 'bop.dipgra.es/', Guadalajara: 'boletin.dguadalajara.es/boletin/', Huelva: 's2.diphuelva.es/servicios/bope_web/UltimoBop', Huesca: 'bop.dphuesca.es/', León: 'bop.dipuleon.es/', Lugo: 'www.deputacionlugo.gal/boletin-oficial-da-provincia-de-lugo',
  Madrid: 'www.bocm.es/', Murcia: 'www.borm.es/', Ourense: 'bop.depourense.es/', 'Santa Cruz de Tenerife': 'www.bopsantacruzdetenerife.es/',
  Sevilla: 'bopsevilla.dipusevilla.es/', Soria: 'bop.dipsoria.es/', Valencia: 'bop.dival.es/', Zamora: 'www.diputaciondezamora.es/servicios/BOP/',
  Andalucía: 'www.juntadeandalucia.es/boja', Aragón: 'www.boa.aragon.es/', Canarias: 'www.gobiernodecanarias.org/boc/', 'Castilla y León': 'bocyl.jcyl.es/', Galicia: 'www.xunta.gal/diario-oficial-galicia', 'País Vasco': 'www.euskadi.eus/bopv2/datos/Ultimo.shtml',
};
/** Los que no contestaron la ultima vez pasan a rojo con los demas. */
const boletinesEnRojo = () => boletinesSinLeer(lecturas).filter(([n]) => BOLETINES[n]).map(([n, motivo]) => [`Boletín de ${n}`, `https://${BOLETINES[n]}`, motivo]);
const enPanel = { peticiones: [], lista: false, reloj: 0, correos: null, pasadas: null };
const estadoFuente = (k) => semaforo(lecturas, k, enPanel.peticiones.find((p) => p.fuente === k)?.momento);
const luz = ({ color, texto }) => `<span class="luz ${color}">${esc(texto)}</span>`;

async function leerPanel() {
  const [e, p, lista, correos] = await Promise.all([datos.ejecuciones(), datos.peticiones().catch(() => []), datos.sincronizacionLista().catch(() => false), datos.estadoCorreos().catch(() => null)]);
  lecturas = e;
  if (!enPanel.pasadas) enPanel.pasadas = await datos.ventasPasadas().then((xs) => xs.filter((x) => LOCAL.test(sinAcentos(x.organismo))).reduce((m, x) => ({ ...m, [x.cod_provincia]: (m[x.cod_provincia] ?? 0) + 1 }), {})).catch(() => null);
  Object.assign(enPanel, { peticiones: p, lista, correos });
  if (correos?.ultimo) LEIDAS.boe_alertas = 'Alertas del Portal de Subastas del BOE, por correo'; else delete LEIDAS.boe_alertas;
}

/** De donde sale cada subasta guardada: [organismo, cuantas]. */
function entidadesDe(k) {
  const m = new Map();
  for (const s of deSubasta()) if (s.fuente === k && !terminada(s)) m.set(s.organismo || 'Sin nombre', (m.get(s.organismo || 'Sin nombre') ?? 0) + 1);
  return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es'));
}

function listaBoletines() {
  const mal = new Set(boletinesEnRojo().map(([n]) => n)), todos = Object.keys(BOLETINES).sort((a, b) => a.localeCompare(b, 'es'));
  return `<details><summary>${todos.length - mal.size} de ${todos.length} boletines leídos</summary><ul>${todos.map((n) => `<li><a href="https://${BOLETINES[n]}" target="_blank" rel="noopener noreferrer">${n}</a>${luz(mal.has(`Boletín de ${n}`) ? { color: 'rojo', texto: 'No contestó' } : { color: 'verde', texto: 'Leído' })}</li>`).join('')}</ul></details>`;
}

/** Los organismos cuya web no se puede leer, con el color que les toca segun lo guardado. */
function caminosDeOrganismos() {
  const xs = deSubasta();
  return [
    ...boletinesEnRojo().map(([n, url, motivo]) => ({ n, url, motivo, color: 'rojo', texto: 'No contesta' })),
    ...SIN_ACCESO.map(([n, url, motivo, via]) => ({ n, url, motivo, ...caminoDe(via, xs, (k) => estadoFuente(k).color === 'verde', (k) => LEIDAS[k], enPanel.correos?.ultimo ? { completas: !faltanBusquedas(enPanel.correos.busquedas).length } : null, enPanel.pasadas ?? {}) })),
  ];
}

function listaPanel() {
  const filas = Object.entries(LEIDAS).map(([k, nombre]) => {
    const x = estadoFuente(k), ultima = lecturas.find((e) => e.fuente === k), suyas = entidadesDe(k), total = suyas.reduce((n, [, c]) => n + c, 0);
    return `<li>${luz(x)}<div><strong>${esc(nombre)}</strong>
        <span>${ultima ? `${fecha(ultima.momento)}. ${ultima.leidas ? `${miles(ultima.leidas)} ${ultima.leidas === 1 ? 'anuncio revisado' : 'anuncios revisados'}, ` : ''}${plural(ultima.nuevas, 'nuevo', 'nuevos')}.` : 'Aún no se ha leído.'}</span>
        ${k === 'boletines' && ultima ? listaBoletines() : ''}
        ${ultima?.errores && !x.espera && k !== 'boletines' ? `<details><summary>Qué ha fallado</summary><p>${esc(ultima.errores.split('\n').slice(0, 5).join('\n'))}</p></details>` : ''}
        ${suyas.length ? `<details><summary>${plural(total, 'subasta', 'subastas')} en curso de ${plural(suyas.length, 'entidad', 'entidades')}</summary><ul>${suyas.map(([o, n]) => `<li><span>${esc(o)}</span><span>${n}</span></li>`).join('')}</ul></details>` : ''}</div>
      <button type="button" class="boton suave" data-accion="sincronizar" data-fuente="${k}" ${x.espera ? 'disabled' : ''} aria-label="Sincronizar ${esc(nombre)}">${x.espera ? 'Leyendo…' : 'Sincronizar'}</button></li>`;
  });
  const conectadas = !!enPanel.correos?.ultimo;
  const alertas = conectadas ? '' : `<li>${luz({ color: 'naranja', texto: 'Sin conectar' })}<div><strong>Alertas del Portal de Subastas del BOE</strong><span>Te llegan al correo. Conéctalas una vez y sus subastas entrarán solas.</span></div><a class="boton suave" href="#/correos">Conectar</a></li>`;
  const caminos = caminosDeOrganismos(), de = (...cs) => caminos.filter((x) => cs.includes(x.color));
  const lista = (xs) => `<ul class="pendientes fuentes cerradas">${xs.map(({ n, url, motivo, color, texto, detalle }) => `<li>${luz({ color, texto })}<div><strong>${n}</strong><span>${detalle ? `${esc(detalle)} ` : ''}${motivo}</span></div><a class="boton suave" href="${url}" target="_blank" rel="noopener noreferrer" aria-label="Abrir ${n}">Abrir su web</a></li>`).join('')}</ul>`;
  const llegan = de('verde', 'naranja').sort((a, b) => (b.color === 'verde') - (a.color === 'verde')), no = de('rojo');
  return plegado('Las que se leen solas', `<ul class="pendientes fuentes">${filas.join('')}${alertas}</ul>`, { junto: `<span class="num">${filas.length + (conectadas ? 0 : 1)}</span>` })
    + plegado('Las que llegan por otra vía', `<p class="ambito">Su web no se puede leer, pero sus subastas llegan por otro sitio: en verde, todas las que publican ahí; en naranja, solo una parte, o lo que cubren tus alertas del correo.</p>${lista(llegan)}`, { junto: `<span class="num">${llegan.length}</span>` })
    + plegado('Las que no llegan', `<p class="ambito">Ábrelas tú y guarda lo que te interese con «Añadir una subasta», en Ajustes.</p>${lista(no)}`, { junto: `<span class="num">${no.length}</span>` });
}

const cifra = (color, n, texto) => `<span class="luz ${color}"><b>${n}</b><span>${texto}</span></span>`;

function pintarListaPanel() {
  const caja = document.getElementById('lista-panel');
  if (!caja) return;
  const xs = Object.keys(LEIDAS).map(estadoFuente), n = (c) => xs.filter((x) => x.color === c).length + (c === 'naranja' && !enPanel.correos?.ultimo ? 1 : 0);
  const grupos = [...caja.children].map((d) => d.open), abiertas = [...caja.querySelectorAll('.fuentes > li')].map((li) => [...li.querySelectorAll('details')].map((d) => d.open));
  const caminos = caminosDeOrganismos(), c2 = (c) => caminos.filter((x) => x.color === c).length;
  document.getElementById('cuenta-panel').innerHTML = [['verde', n('verde') + c2('verde'), 'al día'], ['naranja', n('naranja'), n('naranja') === 1 ? 'pendiente' : 'pendientes'], ['naranja', c2('naranja'), 'llegan en parte'], ['rojo', n('rojo'), 'sin funcionar'], ['rojo', c2('rojo'), 'no llegan']].map((x) => cifra(...x)).join('');
  caja.innerHTML = listaPanel();
  [...caja.children].forEach((d, i) => { d.open = !!grupos[i]; });
  caja.querySelectorAll('.fuentes > li').forEach((li, i) => li.querySelectorAll('details').forEach((d, j) => { d.open = !!abiertas[i]?.[j]; }));
  document.querySelector('[data-fuente="todas"]').disabled = xs.every((x) => x.espera);
  // Mientras algo se este leyendo, se mira cada poco si ha terminado.
  clearTimeout(enPanel.reloj);
  if (xs.some((x) => x.espera)) enPanel.reloj = setTimeout(() => intentar(mirarPanel), MODO_PRUEBA ? 1500 : 20_000);
}

async function mirarPanel() {
  if (!document.getElementById('lista-panel')) return;
  const antes = Object.keys(LEIDAS).filter((k) => estadoFuente(k).espera);
  await leerPanel();
  const hechas = antes.filter((k) => !estadoFuente(k).espera);
  if (hechas.length) {
    await recargar();
    const nuevas = hechas.reduce((n, k) => n + (lecturas.find((e) => e.fuente === k)?.nuevas ?? 0), 0);
    avisar(`${hechas.length === 1 ? LEIDAS[hechas[0]] : `${hechas.length} fuentes leídas`}: ${nuevas ? plural(nuevas, 'subasta nueva', 'subastas nuevas') : 'nada nuevo'}.`);
  }
  pintarListaPanel();
}

const RESPUESTAS = {
  en_marcha: 'Ya se ha pedido hace un momento. Espera un par de minutos.', sin_conectar: 'Falta conectar los botones con GitHub.',
  sin_permiso: 'GitHub no acepta el permiso: puede haber caducado. Crea uno nuevo.', fallo: 'GitHub no responde. Prueba en unos minutos.',
};

async function fuentes() {
  marco('fuentes', '<p class="cargando">Cargando…</p>', franja('Estado de las fuentes'));
  if (!(await intentar(async () => { await leerPanel(); return true; })) || location.hash !== '#/fuentes') return;
  marco('fuentes', `<p id="cuenta-panel" class="cuenta-panel encima"></p>
    ${enPanel.lista ? '' : '<p class="banda"><span><b>Los botones aún no están conectados.</b> Falta guardar en Supabase el permiso de GitHub. La lectura automática sigue funcionando.</span></p>'}
    <div id="lista-panel"></div>`,
  franja('Estado de las fuentes', 'Se leen solas dos veces al día. Si las sincronizas tú, tardan entre uno y treinta minutos.', { solapa: true, boton: '<button type="button" class="boton" data-accion="sincronizar" data-fuente="todas">Sincronizar todas</button>' }));
  pintarListaPanel();
}

// ---------------------------------------------------------------- Conectar los correos de alerta
async function correos() {
  marco('ajustes', '<p class="cargando">Cargando…</p>', franja('Alertas del BOE por correo'));
  const x = await intentar(async () => (await datos.estadoCorreos()) ?? {});
  if (!x || location.hash !== '#/correos') return;
  const faltan = faltanBusquedas(x.busquedas), parado = x.ultimo && Date.now() - new Date(x.ultimo) > 26 * 3_600_000;
  const pasos = `<p>Un pequeño programa en tu cuenta de Google mira cada hora si hay alertas nuevas y las manda aquí. Funciona con el ordenador apagado.</p>
    <ol class="pasos"><li>Pulsa este botón para copiar el programa:<br><button class="boton" data-accion="copiar-programa">Copiar el programa</button><div id="programa"></div></li>
      <li>Abre <a href="https://script.google.com/home/projects/create" target="_blank" rel="noopener noreferrer">Google Apps Script</a> con la cuenta que recibe las alertas.</li>
      <li>Borra lo que haya escrito, pega el programa (Ctrl+V) y guarda (Ctrl+S).</li>
      <li>Arriba, comprueba que pone <b>conectar</b> y pulsa <b>Ejecutar</b>.</li>
      <li>Google pide permiso. Como el programa es tuyo y no está en su tienda, avisa de que no lo ha verificado: pulsa <b>Configuración avanzada</b>, <b>Ir a Proyecto sin título</b> y <b>Permitir</b>.</li>
      <li>Vuelve aquí y recarga la página.</li></ol>
    <p class="ambito">Google solo ofrece un permiso general sobre el correo, pero el programa solo lee los mensajes de no-responder@boe.es: no envía, cambia ni borra nada. Puedes quitarle el permiso cuando quieras en tu cuenta de Google.</p>`;
  marco('ajustes', `<a class="volver" href="#/ajustes">← Volver</a><h1>Alertas del BOE por correo</h1>
    ${x.ultimo ? `<p>${luz(parado ? { color: 'rojo', texto: 'Parado' } : { color: 'verde', texto: 'Conectado' })} Última conexión: ${fecha(x.ultimo)}.</p>
      ${x.busquedas.length ? `<h2>Búsquedas que han llegado</h2><ul>${x.busquedas.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>` : ''}
      ${faltan.length ? `<h2>Para que llegue todo</h2><p>Falta recibir una alerta de toda España de: <b>${faltan.join(', ')}</b>. En el <a href="https://subastas.boe.es/subastas_ava.php" target="_blank" rel="noopener noreferrer">Portal de Subastas</a>, haz la búsqueda sin elegir provincia, guárdala como alerta y pon «España» en el nombre, por ejemplo «${faltan[0]} España».</p>` : '<p>Tus alertas cubren toda España.</p>'}
      <details${parado ? ' open' : ''}><summary>Volver a conectar</summary>${pasos}</details>` : pasos}`);
}

function ajustes() {
  const ir = (a, titulo, texto) => `<li><a href="#/${a}"><b>${titulo}</b><span>${texto}</span></a></li>`;
  const mal = problemasDeFuentes(lecturas).length;
  marco('ajustes', `<ul class="menu-ajustes">
      ${ir('fuentes', 'Estado de las fuentes', mal ? `<b class="aviso-mal">${plural(mal, 'fuente falla', 'fuentes fallan')}.</b> Mira cuál y vuelve a leerla.` : 'Todo se lee bien. Aquí puedes sincronizar cada organismo.')}
      ${ir('correos', 'Alertas del BOE por correo', 'Conéctalas y sus subastas entran solas.')}
      ${ir('rellenar', 'Pegar una alerta o una página del BOE', 'Copia el texto entero y se guardan sus subastas.')}
      ${ir('nueva', 'Añadir una subasta', 'Escribe a mano una que hayas visto en otra web.')}
      ${ir('ayuntamientos', 'Lista de ayuntamientos', `Los ${miles(municipios.size)} de España, con las subastas que tienen ahora.`)}
    </ul>
    ${plegado('Copia de tus datos', '<p>Descarga todas las subastas con lo que has guardado y tus notas. El plan gratuito de Supabase no hace copias.</p><button class="boton suave" data-accion="exportar">Descargar copia</button>')}
    ${plegado('Fotos de Google Street View', `<p class="ambito">${claveMapas ? 'Activadas. En cada inmueble se compara la fecha de la foto del Catastro con la de Google y se pone la más reciente.' : 'Sin activar: los inmuebles usan la foto del Catastro. Para comparar con Google hace falta una clave de Street View Static API.'}</p>
      <form data-form="clave" class="campos">${claveMapas ? '' : '<label>Clave de Google Maps<input name="clave" type="password" autocomplete="off" required maxlength="300"></label>'}<button class="boton suave">${claveMapas ? 'Quitar la clave' : 'Comprobar y guardar'}</button></form>`)}
    <div class="botonera"><button class="boton suave" data-accion="salir">${MODO_PRUEBA ? 'Reiniciar prueba' : 'Cerrar sesión'}</button></div>`, franja('Ajustes'));
}
function login(mensaje = '') {
  app.innerHTML = `<main class="login"><span class="marca">Subastas</span><h1>Entrar</h1>${mensaje ? `<p class="nota-borrado">${esc(mensaje)}</p>` : ''}
    <form data-form="login" class="campos"><label class="ancho">Correo<input name="email" type="email" autocomplete="username" required></label>
    <label class="ancho">Contraseña<input name="password" type="password" autocomplete="current-password" required></label><button class="boton">Entrar</button></form></main>`;
}

// ---------------------------------------------------------------- Navegacion y eventos
let dentro = false;
function pintar() {
  if (!dentro) return login();
  const [, seccion = 'inicio', id] = location.hash.split('/');
  ({ inicio, favoritas, fuentes, ajustes, ayuntamientos, correos, bancos, 'nuevo-banco': () => formularioBanco(), subasta: () => ficha(+id), nueva: () => formulario(), rellenar: () => pintarRellenar(+id), comprobar: () => pintarRellenar(0, true), editar: () => formulario(+id) }[seccion]
    ?? (SECCIONES[seccion]?.tipo ? () => listado(seccion) : inicio))();
}

function pintarSinSaltar() {
  const y = scrollY;
  pintar();
  scrollTo(0, y);
}

async function recargar() {
  fotos = await datos.fotos();
  const clave = await datos.ajuste('google_maps');
  if (clave !== claveMapas) usarClaveGoogle(claveMapas = clave);
  lecturas = await datos.ejecuciones().catch(() => []); // si falla, la web sigue sirviendo
  descartadas = new Set(await datos.descartadas());
  subastas = (await datos.listar()).map((s) => ({ ...s, seguimiento: Array.isArray(s.seguimiento) ? s.seguimiento[0] ?? null : s.seguimiento }));
  const lugares = { municipios: [...municipios] };
  for (const s of subastas) for (const l of s.lotes) { const p = provinciaProbable(s, l, lugares); if (p) l.prov_probable = p; }
}

async function entrarEnLaWeb() {
  if (!(await datos.permitido())) {
    dentro = false;
    await datos.salir();
    return login('Este usuario no tiene acceso. Falta ejecutar 03_dar_acceso.sql.');
  }
  await recargar();
  dentro = true;
  pintar();
}

const acciones = {
  async favorita(b) {
    const s = subastas.find((x) => x.id === +b.dataset.id);
    const favorita = !s.seguimiento?.favorita;
    await datos.seguir(s.id, { favorita });
    s.seguimiento = { ...s.seguimiento, favorita };
    if (b.classList.contains('boton')) {
      b.querySelector('span').textContent = favorita ? 'Guardada' : 'Guardar';
      b.setAttribute('aria-pressed', favorita);
      return;
    }
    pintarSinSaltar();
    document.querySelector(`[data-accion="favorita"][data-id="${s.id}"]`)?.focus();
  },
  async descartar(b) {
    const id = Number(b.dataset.id);
    await datos.descartar(id);
    await recargar();
    if (location.hash.startsWith('#/subasta/')) location.hash = '#/inicio';
    else pintarSinSaltar();
    avisar('Subasta descartada.', false, { texto: 'Deshacer', accion: 'recuperar', id });
  },
  async recuperar(b) {
    await datos.descartar(Number(b.dataset.id), false);
    await recargar();
    pintarSinSaltar();
    avisar('Subasta recuperada.');
  },
  async clasificar(b) {
    const s = buscarSubasta(b.dataset.id);
    const { id_oficial, fuente, organismo, titulo, estado: e, publicada, inicio: i, fin, celebracion, enlace, enlace_boe } = s;
    const lotes = [...s.lotes].sort((x, y) => x.numero - y.numero).map(({ id, subasta_id, ...l }) => (l.tipo === 'sin_clasificar' ? { ...l, tipo: b.dataset.tipo } : l));
    await datos.guardar({ id_oficial, fuente, organismo, titulo, estado: e, publicada, inicio: i, fin, celebracion, enlace, enlace_boe, lotes }, s.id);
    await recargar();
    pintarSinSaltar();
    avisar(`Guardada en ${{ inmueble: 'Inmuebles', vehiculo: 'Vehículos', pertenencia: 'Pertenencias' }[b.dataset.tipo]}.`, false, { texto: 'Completar datos', accion: 'completar', id: s.id });
  },
  async oficial(b, e) {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    if (!(await abrirPasoAPaso(buscarSubasta(b.dataset.id).enlace))) avisar('El navegador ha bloqueado la ventana. Permite las ventanas emergentes de esta web y vuelve a pulsar.', true);
  },
  mercado(b) { return abrirMercado(b.dataset.id); },
  abrir(b) {
    const d = document.getElementById(b.dataset.que);
    d.open = true;
    d.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    d.querySelector('summary').focus({ preventScroll: true });
  },
  completar(b) { location.hash = `#/editar/${b.dataset.id}`; },
  'ver-imagen'(b) { mostrarImagen(Number(b.dataset.n)); },
  async portada(b) {
    const id = Number(document.querySelector('.galeria').dataset.id);
    await datos.seguir(id, { portada: b.dataset.clave });
    await recargar();
    refrescarGaleria(id);
    avisar('Portada cambiada.');
  },
  async 'quitar-foto'(b) {
    const f = fotos.find((x) => x.id === Number(b.dataset.foto));
    if (!f) return;
    await datos.quitarFoto(f.id);
    fotos = fotos.filter((x) => x !== f);
    refrescarGaleria(f.subasta_id);
    avisar('Foto quitada.');
  },
  panel(b) {
    panelAbierto = !panelAbierto;
    document.getElementById('panel').hidden = !panelAbierto;
    b.setAttribute('aria-expanded', panelAbierto);
  },
  'mapa-bancos'() { enMapa.bancos = !enMapa.bancos; pintarSinSaltar(); },
  vista(b) {
    const k = b.dataset.seccion;
    enMapa[k] = !enMapa[k];
    b.textContent = enMapa[k] ? 'Ver lista' : 'Ver mapa';
    pintarResultados(k);
  },
  'ver-municipio'(b) {
    const { cod, seccion } = b.dataset;
    filtros[seccion] = { ...FILTRO_VACIO, prov: cod.slice(0, 2), muni: cod, dato: '1' };
    enMapa[seccion] = false;
    location.hash = `#/${seccion}`;
  },
  'mas-pueblos'() {
    const antes = pueblos.tope;
    pueblos.tope += 60;
    pintarPueblos();
    document.querySelectorAll('#lista-pueblos li a.boton')[antes]?.focus({ preventScroll: true });
  },
  'quitar-filtro'(b) {
    const f = filtros[b.dataset.seccion], k = b.dataset.campo;
    f[k] = FILTRO_VACIO[k];
    if (k === 'ccaa' || k === 'prov') f.muni = '';
    pintarSinSaltar();
  },
  mas(b) {
    const k = b.dataset.seccion, antes = mostradas[k];
    mostradas[k] += POR_PAGINA;
    pintarResultados(k);
    document.querySelectorAll('#resultados li > a, .pendientes li a')[antes]?.focus({ preventScroll: true });
  },
  async salir() {
    await datos.salir();
    if (MODO_PRUEBA) { await recargar(); pintar(); } else { dentro = false; subastas = []; login(); }
  },
  limpiar(b) { const k = b.dataset.seccion; filtros[k] = { ...FILTRO_VACIO, orden: filtros[k].orden }; pintarSinSaltar(); },
  volver(_, e) { if (history.length > 1) { e.preventDefault(); history.back(); } },
  'otro-lote'() { const c = document.getElementById('lotes'); c.insertAdjacentHTML('beforeend', campoLote({}, Math.max(0, ...[...c.children].map((x) => Number(x.dataset.numero))))); },
  'quitar-lote'(b) {
    b.closest('fieldset').remove(); // los demás conservan su número, que es el del anuncio

  },
  exportar() { bajar(`subastas-${new Date().toISOString().slice(0, 10)}.json`, 'application/json', JSON.stringify(subastas.map((s) => ({ ...s, fotos: fotosDe(s.id).map((f) => f.datos) })), null, 2)); },
  async 'copiar-programa'(b) {
    b.disabled = true;
    try {
      const texto = programaDeGoogle(SUPABASE_URL, SUPABASE_CLAVE_PUBLICA, await datos.conectarCorreos());
      document.getElementById('programa').innerHTML = `<label>El programa, por si no se ha copiado<textarea rows="5" readonly spellcheck="false">${esc(texto)}</textarea></label>`;
      try { await navigator.clipboard.writeText(texto); avisar('Programa copiado. Pégalo en Google Apps Script.'); } catch { avisar('Copia el texto del recuadro.', true); }
    } finally { b.disabled = false; }
  },
  async sincronizar(b) {
    const cual = b.dataset.fuente;
    b.disabled = true;
    try {
      const r = await datos.sincronizar(cual);
      if (r !== 'pedida') return avisar(RESPUESTAS[r] ?? RESPUESTAS.fallo, r !== 'en_marcha');
      avisar(cual === 'todas' ? 'Leyendo todas las fuentes.' : `Leyendo: ${LEIDAS[cual]}.`);
      await leerPanel();
    } finally { b.disabled = false; pintarListaPanel(); }
  },
  comparar() { enFavoritas.tabla = !enFavoritas.tabla; pintarSinSaltar(); },
  excel(b) {
    const k = b.dataset.seccion, { tipo } = SECCIONES[k];
    const lista = k === 'favoritas' ? subastas.filter((s) => s.seguimiento?.favorita && enLaFase(s)).sort(porDistancia()) : filtrar(tipo, filtros[k]);
    const num = (v) => (v == null ? '' : Number(v)), dia = (v) => (v ? aCampo(v).replace('T', ' ') : '');
    bajar(`${k}-${new Date().toISOString().slice(0, 10)}.csv`, 'text/csv', tablaExcel([['Título', 'Lugar', 'Km', 'Organismo', 'Precio o salida', 'Valor de subasta', 'Depósito', 'Mercado', 'Mi máximo', 'Fase', 'Termina', 'Enlace'],
      ...lista.map((s) => { const r = resumenDe(s, tipo); return [s.titulo, nombreLugar(r.l), num(r.km), s.organismo, num(r.precio), num(r.valor), num(r.deposito), num(r.mercado), num(r.maximo), nombreFase(s), dia(s.fin ?? s.celebracion), s.enlace]; })]));
  },
  calendario(b) {
    const s = buscarSubasta(b.dataset.id);
    bajar('subasta.ics', 'text/calendar', calendario(s));
    avisar('Abre el archivo descargado para guardarla con dos avisos.');
  },
  async 'usar-maximo'(b) {
    const f = b.form, puja_maxima = Number(b.dataset.valor), plan = planDelFormulario(f);
    await guardarPlan(f.dataset.id, () => plan, { puja_maxima, precio_mercado: ventaPropia(f) });
    if (f.isConnected) document.querySelector('[data-form="notas"] [name="puja_maxima"]').value = puja_maxima;
    avisar(`Tu máximo es ${eur(puja_maxima)}.`);
  },
};

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-accion]');
  if (b) intentar(async () => acciones[b.dataset.accion](b, e));
});

document.addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target, boton = f.querySelector('button:not([type="button"])');
  if (boton) boton.disabled = true;
  await intentar(async () => {
    if (f.dataset.form === 'buscar') {
      const v = Object.fromEntries(new FormData(f));
      buscarEn(v.que, v.donde, v.max);
    } else if (f.dataset.form === 'login') {
      const v = new FormData(f);
      await datos.entrar(v.get('email'), v.get('password'));
      await entrarEnLaWeb();
    } else if (f.dataset.form === 'notas') {
      const v = new FormData(f), id = +f.dataset.id;
      const cambios = { nota: v.get('nota').trim() || null, puja_maxima: v.get('puja_maxima') === '' ? null : Number(v.get('puja_maxima')) };
      await datos.seguir(id, cambios);
      const s = subastas.find((x) => x.id === id);
      s.seguimiento = { ...s.seguimiento, ...cambios };
      avisar('Notas guardadas.');
    } else if (f.dataset.form === 'calculo') {
      const plan = planDelFormulario(f);
      await guardarPlan(f.dataset.id, () => plan, { precio_mercado: ventaPropia(f) });
      avisar('Cálculo guardado.');
    } else if (f.dataset.form === 'mercado') {
      const id = Number(f.dataset.id), v = new FormData(f).get('precio_mercado'), precio_mercado = v === '' ? null : Number(v);
      await datos.seguir(id, { precio_mercado });
      const s = buscarSubasta(id);
      s.seguimiento = { ...s.seguimiento, precio_mercado };
      const venta = document.querySelector('[data-form="calculo"] [name="venta"]');
      if (venta) { venta.value = precio_mercado ?? ''; pintarCuentas(); }
      avisar(precio_mercado ? 'Precio guardado.' : 'Precio borrado.');
    } else if (f.dataset.form === 'clave') {
      const clave = (new FormData(f).get('clave') ?? '').trim();
      const motivo = clave && await probarClave(clave);
      if (motivo) return avisar(`Google no acepta la clave: ${motivo}`, true);
      await datos.guardarAjuste('google_maps', clave);
      await recargar();
      ajustes();
      avisar(clave ? 'Street View activado.' : 'Clave quitada.');
    } else if (f.dataset.form === 'precio-banco') await apuntarPrecio(+f.dataset.id, Number(new FormData(f).get('precio')));
    else if (f.dataset.form === 'banco') await guardarBanco(f);
    else if (f.dataset.form === 'subasta') await guardarFormulario(f);
    else if (f.dataset.form === 'rellenar') await guardarRellenado(f);
  });
  if (boton) boton.disabled = false;
});

document.addEventListener('input', (e) => {
  if (e.target.closest('[data-form="rellenar"]')) return verPegado(e.target.form);
  const f = e.target.closest('[data-form="filtros"]');
  if (f) {
    const clave = f.dataset.seccion, campo = e.target.name, { que, donde, ...v } = Object.fromEntries(new FormData(f));
    if (campo === 'que') return buscarEn(que, donde, v.max);
    mostradas[clave] = POR_PAGINA;
    Object.assign(filtros[clave], CASILLAS, v, campo === 'donde' ? deDonde(donde) : {});
    if (campo === 'ccaa') filtros[clave].prov = '';
    if (['ccaa', 'prov', 'donde'].includes(campo)) {
      filtros[clave].muni = '';
      pintarSinSaltar();
      document.querySelector(`[name="${campo}"]`).focus();
    } else pintarResultados(clave);
  }
  if (e.target.closest('[data-form="calculo"]')) pintarCuentas();
  const b = e.target.closest('[data-form="bancos"]');
  if (b) {
    const antes = enBancos.prov;
    Object.assign(enBancos, Object.fromEntries(new FormData(b)));
    if (enBancos.prov !== antes) { enBancos.muni = ''; b.elements.muni.innerHTML = municipiosDeBanco(); }
    pintarPortales();
  }
  const p = e.target.closest('[data-form="pueblos"]');
  if (p) { Object.assign(pueblos, { con: '', tope: 60 }, Object.fromEntries(new FormData(p))); pintarPueblos(); }
  const alta = e.target.closest('[data-form="banco"]');
  if (alta && e.target.name === 'cod_provincia') alta.elements.cod_municipio.innerHTML = opcionesMunicipio(e.target.value);
  const lote = e.target.closest('.lote-form');
  if (lote && e.target.name === 'tipo') {
    lote.dataset.tipo = e.target.value;
    lote.querySelector('[name="d_subtipo"]').innerHTML = opcionesClase(e.target.value);
  }
  if (lote && e.target.name === 'cod_provincia') lote.querySelector('[name="cod_municipio"]').innerHTML = opcionesMunicipio(e.target.value);
});

document.addEventListener('change', (e) => {
  const c = e.target;
  if (c.dataset.fase) intentar(async () => {
    // Lo que se empieza a seguir pasa a Guardadas, donde se agrupa por fase.
    const id = c.dataset.fase, fase = c.value;
    try { await guardarPlan(id, () => ({ fase }), fase ? { favorita: true } : {}); } catch (error) {
      if (c.value === fase) c.value = faseDe(buscarSubasta(id)); // no se ha guardado: vuelve a lo que habia
      throw error;
    }
    if (fase && c.isConnected) {
      const b = document.querySelector('.resumen [data-accion="favorita"]');
      b.setAttribute('aria-pressed', true);
      b.querySelector('span').textContent = 'Guardada';
    }
    avisar(fase ? 'Hecho. La tienes en Guardadas.' : 'Hecho.');
  });
  const rev = c.closest('[data-form="riesgos"]');
  if (rev) intentar(async () => {
    const { id } = rev.dataset, { name, value } = c;
    try { await guardarPlan(id, (plan) => ({ riesgos: { ...plan.riesgos, [name]: value } })); } catch (error) {
      const { estado: antes } = revisados(buscarSubasta(id)).find((x) => x.k === name);
      if (c.checked) for (const r of rev.elements[name]) r.checked = r.value === antes;
      throw error;
    }
    if (!rev.isConnected) return;
    const s = buscarSubasta(id);
    document.getElementById('revisado').innerHTML = textoRevision(revisados(s));
    document.getElementById('riesgos-resumen').innerHTML = resumenRiesgos(s, s.lotes[0]);
  });
  if (c.closest('[data-form="favoritas"]')) { enFavoritas.fase = c.value; pintarSinSaltar(); document.querySelector('[data-form="favoritas"] input:checked').focus(); }
  if (c.dataset.fotos) intentar(() => subirFotos(Number(c.dataset.fotos), c.files));
});

document.addEventListener('paste', (e) => {
  const id = Number(location.hash.match(/^#\/subasta\/(\d+)/)?.[1]);
  if (!dentro || !id || !buscarSubasta(id) || !e.clipboardData.files.length) return;
  e.preventDefault();
  intentar(() => subirFotos(id, e.clipboardData.files));
});

// Si una imagen no carga se prueba con la orientativa o se deja el hueco.
document.addEventListener('error', (e) => {
  const img = e.target;
  if (img.id === 'grande' || img.matches?.('#minis img')) {
    const n = imagenes.findIndex((x) => x.src === img.getAttribute('src'));
    if (n < 0) return;
    imagenes.splice(n, 1);
    const s = buscarSubasta(document.querySelector('.galeria').dataset.id);
    if (imagenes.length) return pintarMiniaturas(s);
    refrescarGaleriaVacia();
  } else if (img.dataset?.para) {
    img.hidden = true;
    if (img.dataset.real) ponerFoto(img, true);
  } else if (img.dataset?.articulo || 'oficial' in (img.dataset ?? {})) img.hidden = true;
}, true);

addEventListener('hashchange', () => { pintar(); scrollTo(0, 0); });

try {
  const [p, m, c, precios] = await Promise.all(['provincias', 'municipios', 'coordenadas', 'mercado'].map((n) => fetch(`datos/${n}.json`).then((r) => { if (!r.ok) throw new Error(`falta ${n}.json`); return r.json(); })));
  provincias = p.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  municipios = new Map(m);
  usarCoordenadas(c);
  usarPrecios(precios);
  if (await datos.iniciar(() => { dentro = false; subastas = []; login(); })) await entrarEnLaWeb();
  else login();
} catch (e) {
  console.error(e);
  app.innerHTML = `<main class="login"><h1>No se ha podido abrir la web</h1><p>${esc(e.message)}</p><button class="boton" onclick="location.reload()">Reintentar</button></main>`;
}
