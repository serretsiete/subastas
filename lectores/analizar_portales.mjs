// Portales publicos con anuncios propios: Patrimonio del Estado, Hacienda Foral de Bizkaia,
// Diputacion de Caceres, BASE Tarragona y Defensa. Sin red, para poder probarlo aparte.
import { fechaMadrid, provinciaDe } from './analizar.mjs';
import { claseInmueble, limpiar } from './analizar_seg_social.mjs';
import { VEHICULO, vehiculoDeTexto } from './analizar_placsp.mjs';
import { municipioExacto, municipioTras } from './lugares.mjs';

const DIA = 86_400_000;
const plano = (s) => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const recortar = (s, n) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
const importe = (s) => { const m = String(s ?? '').match(/\d[\d.]*(?:,\d+)?/); return m ? Number(m[0].replace(/\./g, '').replace(',', '.')) : null; };
const absoluta = (u, base) => { try { return new URL(u.replace(/&amp;/g, '&'), base).href; } catch { return null; } };
/** "26/01/2027" o "21/12/2026 10:00". Sin hora vale hasta el final del dia. */
function fechaDe(s, h = 23, min = 59) {
  const m = String(s ?? '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d\d))?/);
  return m ? fechaMadrid(+m[3], +m[2], +m[1], m[4] ? +m[4] : h, m[4] ? +m[5] : min) : null;
}
const parteDe = (pct) => { const n = Number(String(pct).replace(',', '.')); return !(n > 0 && n < 100) ? null : n === 50 ? '1/2' : n === 25 ? '1/4' : `${pct} %`; };
const pdfs = (html, base) => [...new Map([...html.matchAll(/<a\s[^>]*href="([^"]+?\.pdf(?:[/?][^"]*)?)"[^>]*>([\s\S]*?)<\/a>/gi)].map((m) => {
  const url = absoluta(m[1], base);
  return [url, { url, texto: limpiar(m[2]) }];
}).filter(([u]) => u)).values()];

// ---------------------------------------------------------------- Patrimonio del Estado
/** Lo que trae el canal de avisos: [{ url, titulo, fecha, directa }]. */
export function leerAvisosEstado(xml, directa, ahora = Date.now()) {
  if (!/<channel>/.test(xml)) throw new Error('el canal de avisos no tiene el formato esperado');
  const dato = (x, k) => x.match(new RegExp(`<${k}>\\s*(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?\\s*</${k}>`))?.[1].trim() ?? '';
  const todos = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, x]) => ({
    url: absoluta(dato(x, 'link')), titulo: limpiar(dato(x, 'title')), directa, publicada: dato(x, 'pubDate'),
    delegacion: dato(x, 'description').match(/Delegaci[oó]n:\s*(.+?)\s+-\s/)?.[1] ?? null, fecha: fechaDe(dato(x, 'description')),
  }));
  return { leidas: todos.length, abiertas: todos.filter((x) => x.url?.startsWith('https://www.hacienda.gob.es/') && x.fecha && Date.parse(x.fecha) > ahora) };
}

export function leerFichaEstado(html, aviso, { provincias, municipios }) {
  const c = {};
  for (const m of html.matchAll(/<dt[^>]*>([\s\S]*?)<\/dt>\s*<dd[^>]*>([\s\S]*?)<\/dd>/g)) c[plano(limpiar(m[1]))] ??= limpiar(m[2]);
  const naturaleza = c['naturaleza de los bienes o derechos'];
  if (!naturaleza) throw new Error('la ficha no tiene el formato esperado');
  const prov = provinciaDe(c.delegacion ?? aviso.delegacion ?? '', provincias, municipios), nombre = c.denominacion || aviso.titulo;
  const tipo = /inmueble/i.test(naturaleza) ? 'inmueble' : VEHICULO.test(nombre) ? 'vehiculo' : 'pertenencia';
  const cod = prov && municipioTras(nombre, /\b(?:en|de)\s+|\(/gi, municipios, prov);
  const detalles = {};
  if (aviso.directa) detalles.modalidad = 'Venta directa, sin pujas';
  if (importe(c.superficie)) detalles.superficie = importe(c.superficie);
  const documentos = pdfs(html, aviso.url).filter((x) => !/acta/i.test(x.texto)).slice(0, 12)
    .map((x) => ({ nombre: recortar(x.texto.replace(/\.pdf$/i, '').replace(/[-_]/g, ' ') || 'Documento', 60), url: x.url }));
  if (documentos.length) detalles.documentos = documentos;
  const lugar = provincias.find((p) => p.cod === prov)?.nombre.split('/')[0].split(', ').reverse().join(' ') ?? null;
  const generico = !/\bfincas?\b|garaje|vivienda|solar|parcela|local|veh[ií]cul/i.test(nombre);
  return {
    id_oficial: `ESTADO-${aviso.url.split('/').slice(-2).join('-').replace(/\.aspx$/i, '').replace(/%20|\s/g, '-')}`.slice(0, 200), fuente: 'patrimonio_estado',
    organismo: `Patrimonio del Estado${lugar ? ` · ${lugar}` : ''}`, titulo: recortar(generico && lugar ? `${naturaleza} del Estado en ${lugar}` : nombre, 300),
    publicada: Number.isFinite(Date.parse(aviso.publicada)) ? new Date(aviso.publicada).toISOString().slice(0, 10) : null,
    fin: fechaDe(c['fecha limite presentacion solicitudes']) ?? (aviso.directa ? aviso.fecha : null), celebracion: aviso.directa ? null : aviso.fecha, enlace: aviso.url,
    lotes: [{ tipo, descripcion: generico ? `${nombre}. Los bienes, los precios y las fianzas de cada lote están en los documentos.` : nombre, cod_provincia: prov, cod_municipio: cod,
      valor_subasta: importe(c.precio), deposito: importe(c.fianza), detalles }],
  };
}

// ---------------------------------------------------------------- Hacienda Foral de Bizkaia
const BIZKAIA = 'https://www.bizkaia.eus/es/subastas?p_p_id=IYBIWSUB&p_p_lifecycle=0&p_p_state=normal&p_p_mode=view';
export const listaBizkaia = `${BIZKAIA}&_IYBIWSUB_cur=1&_IYBIWSUB_delta=60`;
export const fichaBizkaia = (id) => `${BIZKAIA}&_IYBIWSUB_destinationPage=detailView_1.jsp&_IYBIWSUB_groupId=880307&_IYBIWSUB_articleId=${id}&_IYBIWSUB_filtrar=false&_IYBIWSUB_parameterMvcRenderCommand=mvcRenderCommandName&_IYBIWSUB_templateKey=14445333`;

export function leerListaBizkaia(html) {
  if (!/Listado de subastas activas|id="resultAuction"/.test(html)) throw new Error('la lista no tiene el formato esperado');
  return [...new Map([...html.matchAll(/<h4[^>]*id="_IYBIWSUB_title1_(\d+)"[^>]*>([\s\S]*?)<\/h4>/g)].map((m) => [m[1], { id: m[1], titulo: limpiar(m[2]) }])).values()];
}

const CLASES_BIZKAIA = [['vivienda', /vivienda/], ['garaje', /garaje/], ['local', /local/], ['terreno', /solar|rustica/], ['nave', /pabellon/]];
export function leerFichaBizkaia(html, { id, titulo }, { provincias, municipios }, ahora = Date.now()) {
  const c = {};
  for (const m of html.matchAll(/<p class="sb-feature-title">([\s\S]*?)<\/p>([\s\S]*?)<\/li>/g)) c[plano(limpiar(m[1]))] ??= limpiar(m[2]);
  const clase = plano(c['tipo de bien']), precio = importe(c['tipo de licitacion']);
  if (!clase || !c['modalidad de venta']) throw new Error('la ficha no tiene el formato esperado');
  const fin = fechaDe(c['fin de presentacion de ofertas']), celebracion = fechaDe(c['celebracion de la subasta'], 10, 0);
  if (Math.max(...[fin, celebracion].filter(Boolean).map((x) => Date.parse(x))) < ahora) return null;
  const tipo = /vehiculo/.test(clase) ? 'vehiculo' : /joya|accion|participaci|maquinaria|mobiliario/.test(clase) || !c.direccion ? 'pertenencia' : 'inmueble';
  // "Calle Pilar Alto 10, 1E, Haro, Rioja, La": la provincia va al final y delante, el municipio.
  const dir = (c.direccion ?? '').replace(/\s*,\s*/g, ', ');
  const final = (x) => x.nombre.split('/').flatMap((n) => [n.replace(/^(La|Las|A) (.+)$/, '$2, $1'), n]).find((n) => dir.endsWith(n)), p = provincias.find(final);
  const antes = p ? dir.slice(0, -final(p).length).replace(/[,\s]+$/, '').split(', ') : [dir];
  const prov = p?.cod ?? '48', cod = p ? municipioExacto(antes.at(-1), municipios, [prov]) : null;
  const descripcion = limpiar(html.match(/<div class="sb-description-text">([\s\S]*?)<\/div>/)?.[1] ?? '');
  const detalles = tipo === 'vehiculo' ? { ...vehiculoDeTexto(descripcion), ...vehiculoDeTexto(titulo) } : {};
  const sub = tipo === 'inmueble' && CLASES_BIZKAIA.find(([, r]) => r.test(clase))?.[0];
  if (sub) detalles.subtipo = sub;
  if (cod && antes.length > 1) detalles.direccion = antes.slice(0, -1).join(', ');
  const parte = parteDe(titulo.match(/(?<![\d.,])(\d{1,2}(?:,\d+)?)\s*%/)?.[1]);
  if (parte) detalles.parte = parte;
  if (/^sin cargas/i.test(c['cargas preferentes'] ?? '')) detalles.cargas = 0;
  const subasta = /^subasta/i.test(c['modalidad de venta']);
  if (!subasta) detalles.modalidad = c['modalidad de venta'];
  // Las fotos se enlazan desde la web oficial, no se copian.
  const fotos = [...new Map([...html.matchAll(/<img[^>]+src="(\/documents\/880307\/[^"]+)"/g)].map((m) => [m[1].split('?')[0], absoluta(m[1], BIZKAIA)])).values()].slice(0, 8);
  if (fotos.length) detalles.fotos = fotos;
  const documentos = pdfs(html, BIZKAIA).filter((x) => x.url.includes('/documents/880307/')).map((x) => ({ url: x.url, nombre: /\/BOB/i.test(x.url) ? 'Boletín oficial' : /catastr/i.test(x.url) ? 'Ficha catastral' : null })).filter((x) => x.nombre);
  if (documentos.length) detalles.documentos = documentos;
  return {
    id_oficial: `BIZKAIA-${id}`, fuente: 'bizkaia', organismo: 'Hacienda Foral de Bizkaia', titulo: recortar(titulo, 300), fin, celebracion, enlace: fichaBizkaia(id),
    // En las subastas solo se admiten ofertas desde el 50 % del tipo (articulo 80 de su reglamento de recaudacion).
    lotes: [{ tipo, descripcion: recortar(descripcion || titulo, 1500), cod_provincia: prov, cod_municipio: cod, valor_subasta: precio,
      puja_minima: subasta && precio ? Math.round(precio * 50) / 100 : null, deposito: importe(c.deposito), detalles }],
  };
}

// ---------------------------------------------------------------- Diputacion de Caceres
/** Cada entrada de su web es una subasta del portal del BOE, con el bien, el precio y las fotos. */
export function leerCaceres(entrada, { municipios }, ahora = Date.now()) {
  const html = String(entrada.content?.rendered ?? '');
  // No ponen cuando acaba: las antiguas se dan por cerradas.
  if (ahora - Date.parse(entrada.date) > 120 * DIA) return null;
  const portal = html.match(/idSub=(SUB-[A-Z]+-\d{4}-\w+)/)?.[1];
  if (!portal) return null;
  const lineas = html.split(/<\/?(?:p|li|ul|div|h\d|br|td|tr|figure)\b[^>]*>/).map(limpiar).filter(Boolean), texto = lineas.join('\n');
  // Solo la descripcion y los importes: el resto nombra a los vecinos y las deudas.
  const desc = lineas.map((l) => l.match(/^(?:Descripci[oó]n:\s*(.{20,})|((?:Urbana|R[uú]stica):.{20,}))$/i)).find(Boolean);
  const descripcion = desc?.[1] ?? desc?.[2] ?? null, tras = (r) => importe(texto.match(r)?.[1]);
  const loc = texto.match(/Localizaci[oó]n:\s*(.+)/i)?.[1] ?? '', pueblo = loc.match(/,\s*([^,(\d]+?)\s*\(C[aá]ceres\)/i)?.[1];
  const cod = (pueblo && municipioExacto(pueblo, municipios, ['10'])) || municipioTras(texto, /finca\s+(?:n[º°]\s*)?[\d.]+\s+de\s+/gi, municipios, '10');
  const [subtipo, nombre] = claseInmueble(plano(descripcion ?? texto));
  const detalles = { subtipo };
  const ref = texto.match(/\b(?:\d{7}[A-Z]{2}\d{4}[A-Z]\d{4}[A-Z]{2}|\d{5}[A-Z]\d{12}[A-Z]{2})\b/)?.[0];
  if (ref) detalles.referencia_catastral = ref;
  const m2 = (subtipo === 'terreno' && tras(/terreno\s+de\s+([\d.,]+)\s*m/i)) || (tras(/superficie\s+construida(?:\s+total)?\s*(?:de|:)?\s*([\d.,]+)\s*m/i) ?? tras(/superficie[^.\n]{0,40}?([\d.]+(?:,\d+)?)\s*m2/i));
  if (m2) detalles.superficie = m2;
  const parte = parteDe(texto.match(/(\d{1,3}(?:,\d+)?)\s*%\s+del\s+pleno/i)?.[1]);
  if (parte) detalles.parte = parte;
  if (/CARGAS:\s*libre/i.test(texto)) detalles.cargas = 0;
  if (loc) detalles.direccion = loc.replace(/[.,-]*\s*\d{2}\.?\d{3}\b.*$/, '').trim();
  const fotos = [...new Set([...html.matchAll(/<img[^>]+src="(https:\/\/oargt\.dip-caceres\.es\/wp-content\/uploads\/[^"]+)"/g)].map((m) => m[1].replace(/-\d+x\d+(?=\.\w+$)/, '')))].slice(0, 8);
  if (fotos.length) detalles.fotos = fotos;
  if (entrada.link) detalles.anuncio = entrada.link;
  const lugar = cod && municipios.find(([x]) => x === cod)[1].split('/')[0].split(', ').reverse().join(' ');
  return {
    id_oficial: portal, fuente: 'caceres', organismo: 'Diputación de Cáceres (OARGT)', titulo: `${nombre} en ${lugar || 'la provincia de Cáceres'}`,
    publicada: entrada.date.slice(0, 10), enlace: `https://subastas.boe.es/detalleSubasta.php?idSub=${portal}`,
    lotes: [{ tipo: 'inmueble', descripcion: descripcion && recortar(descripcion, 1500), cod_provincia: '10', cod_municipio: cod,
      valor_subasta: tras(/Tipo\s+de\s+(?:\S+\s+)?subasta\s*:\s*([\d.,]+)/i), tasacion: tras(/Valoraci[oó]n de la totalidad del bien\s*:\s*([\d.,]+)/i),
      puja_minima: tras(/Puja\s+m[ií]nima\s*:\s*([\d.,]+)/i), deposito: tras(/Dep[oó]sito\s*:\s*([\d.,]+)/i), detalles }],
  };
}

// ---------------------------------------------------------------- BASE (Diputacio de Tarragona)
export const BASE_TARRAGONA = 'https://www.base.cat/ciutada/ca/tramits/altres-tramits/subhastes.html';
/** Una tabla con el municipio y el enlace al portal del BOE. Las terminadas quedan dentro de comentarios. */
export function leerBase(html, { municipios }, ahora = Date.now()) {
  const visible = html.replace(/<!--[\s\S]*?-->/g, ' ');
  const filas = [...visible.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/g)].map((m) => m[1]).filter((x) => /[?&]id(?:Sub)?=SUB-/.test(x));
  if (!filas.length && !/cap subhasta/i.test(visible)) throw new Error('la página no tiene el formato esperado');
  // No quitan las antiguas ni ponen fechas: solo valen las de este año, o las del anterior en enero y febrero.
  const hoy = new Date(ahora), desde = hoy.getUTCFullYear() - (hoy.getUTCMonth() < 2 ? 1 : 0);
  return { leidas: filas.length, subastas: filas.map((x) => {
    const id = x.match(/[?&]id(?:Sub)?=(SUB-[A-Z]+-(\d{4})-\w+)/), celdas = [...x.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/g)].map((m) => limpiar(m[1]));
    if (Number(id[2]) < desde) return null;
    const cod = celdas.map((c) => municipioExacto(c, municipios, ['43'])).find(Boolean) ?? null;
    const lugar = cod && municipios.find(([c]) => c === cod)[1].split('/')[0].split(', ').reverse().join(' ').replace("' ", "'");
    return {
      id_oficial: id[1], fuente: 'base_tarragona', organismo: 'BASE · Diputació de Tarragona', titulo: `Inmueble en ${lugar || 'la provincia de Tarragona'}`, enlace: `https://subastas.boe.es/detalleSubasta.php?idSub=${id[1]}`,
      lotes: [{ tipo: 'inmueble', descripcion: 'Su web solo publica el municipio. El inmueble, el precio y las fechas están en el anuncio oficial.', cod_provincia: '43', cod_municipio: cod, detalles: {} }],
    };
  }).filter(Boolean) };
}

// ---------------------------------------------------------------- Defensa (INVIED)
export const DEFENSA = 'https://www.defensa.gob.es/invied/02-ventas-inmuebles/subastas-en-curso/';
/** Su pagina solo dice si hay subasta y enlaza los pliegos: se guarda un aviso con ellos. */
export function leerDefensa(html) {
  const cuerpo = html.slice(Math.max(0, html.lastIndexOf('fin menu')));
  if (!/subastas en curso/i.test(cuerpo)) throw new Error('la página no tiene el formato esperado');
  if (/no hay (?:ninguna )?subasta/i.test(limpiar(cuerpo))) return [];
  const documentos = pdfs(cuerpo, DEFENSA).slice(0, 12).map((x) => ({ nombre: recortar(x.texto || 'Documento', 60), url: x.url }));
  if (!documentos.length) throw new Error('parece que hay una subasta, pero sin documentos: míralo en su web');
  const carpeta = documentos.map((x) => x.url.match(/\/(SUBASTA[^/]*)\//i)?.[1]).find(Boolean) ?? documentos[0].url.split('/').pop().replace(/\.pdf.*$/i, '');
  return [{
    id_oficial: `INVIED-${decodeURIComponent(carpeta).replace(/[^\w-]+/g, '-')}`.slice(0, 200), fuente: 'defensa', organismo: 'Ministerio de Defensa (INVIED)', titulo: 'Subasta de inmuebles de Defensa', enlace: DEFENSA,
    lotes: [{ tipo: 'inmueble', descripcion: 'Defensa vende inmuebles en subasta pública. La lista, los precios, las fianzas y el plazo están en los documentos.', cod_provincia: null, cod_municipio: null, detalles: { documentos } }],
  }];
}
