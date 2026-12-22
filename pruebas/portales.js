// Pruebas de los portales publicos nuevos. Las muestras son inventadas, con el mismo formato que las webs.
import * as portal from '../lectores/analizar_portales.mjs';

const avisosEstado = `<?xml version="1.0"?><rss><channel><title>Subastas</title>
  <item><title>Subasta de fincas</title><link>https://www.hacienda.gob.es/es-ES/Paginas/Subastas/DEH-Teruel/subasta de fincas.aspx</link><description>Delegación: TERUEL - Fecha y Hora: 21/01/2027 10:00</description><pubDate>Tue, 01 Dec 2026 10:00:00 GMT</pubDate></item>
  <item><title>Subasta pasada</title><link>https://www.hacienda.gob.es/x/y.aspx</link><description>Delegación: LEÓN - Fecha y Hora: 21/12/2026 10:00</description></item></channel></rss>`;
const dt = (k, v) => `<dt class="listaDT"><span><span lang="es-ES">${k}</span></span></dt> <dd class="listaDD"><div><p>${v}</p></div></dd>`;
const fichaEstado = dt('Delegación', 'TERUEL') + dt('Denominación', 'Finca rústica en Alcañiz') + dt('Naturaleza de los bienes o derechos', 'Inmuebles rústicos') + dt('Fecha límite presentación solicitudes', '20/01/2027')
  + dt('Superficie', '1.250 m2') + dt('Precio', '4.525,95') + dt('Fianza', '453,00') + dt('Documentación', '<a href="/dgpatrimonio/x/pliegos.pdf">PLIEGOS.pdf</a> <a href="/dgpatrimonio/x/acta.pdf">Acta.pdf</a>');
const listaBizkaia = '<h2>Listado de subastas activas</h2><h4 class="t" id="_IYBIWSUB_title1_123">50% garaje en Bilbao</h4>';
const caracteristica = (k, v) => `<li class="col-6"><p class="sb-feature-title">${k}</p><p> ${v} </p></li>`;
const fichaBizkaia = (modalidad = 'Subasta', dir = '<p>Gran Vía, 81,</p><p>Bilbao, Bizkaia</p>') => `<ul>${caracteristica('Tipo de bien', 'Garaje/ trastero')}${caracteristica('Dep&oacute;sito', '2.000,00€')}${caracteristica('Direcci&oacute;n', dir)}${caracteristica('Modalidad de venta', modalidad)}${caracteristica('Cargas preferentes', 'Sin cargas')}${caracteristica('Tipo de licitaci&oacute;n', '40.000,00€')}${caracteristica('Fin de presentaci&oacute;n de ofertas', '26/01/2027')}${caracteristica('Celebraci&oacute;n de la subasta', '27/01/2027')}</ul>
  <div class="sb-description-text"><p>Plaza de garaje.</p></div><img src="/documents/880307/1/Portada.png/abc?t=1"><img src="/documents/880307/1/Portada.png/abc?t=2"><a href="/documents/880307/1/BOB_1.pdf/x">Anuncio</a>`;
const entradaCaceres = { date: '2026-12-01T10:00:00', link: 'https://oargt.dip-caceres.es/x/', content: { rendered: `<p><strong>Localización:</strong> Calle Falsa 3, Trujillo (Cáceres)</p><p>Descripción: Vivienda unifamiliar de dos plantas en el casco urbano.</p><p>Linda con VECINA INVENTADA.</p><p>Referencia catastral 1316501FS1411N0028DR</p>
  <p>Valoración de la totalidad del bien: 60.000,00 €</p><p>Tipo de la subasta: 50.000,00 €</p><p>Depósito: 2.500,00 €</p><p>Puja mínima: 25.000,00 €</p><p>Deuda: 999,00 €</p><img src="https://oargt.dip-caceres.es/wp-content/uploads/2026/12/foto-300x200.jpg"><a href="https://subastas.boe.es/detalleSubasta.php?idSub=SUB-RC-2026-100001&amp;idBus=xyz">Portal</a>` } };
const base = (fila = '') => `<h2>Subhastes</h2><table><tr><th>Subhasta</th></tr>${fila}<!--<tr><td>1</td><td>VALLS</td><td><a href="https://subastas.boe.es/ds.php?id=SUB-RC-2026-1">x</a></td></tr>--></table>${fila ? '' : '<p>No hi ha cap subhasta</p>'}`;
const filaBase = '<tr><td>2</td><td>EL MORELL</td><td><a href="https://subastas.boe.es/ds.php?id=SUB-RC-2026-2">x</a></td></tr>';
const defensa = (texto) => `<nav>Subastas en curso</nav><p>fin menu</p><h1>Subastas en curso</h1>${texto}`;

export async function portales(igual, falla, lugares) {
  const ahora = Date.parse('2026-12-22'), av = portal.leerAvisosEstado(avisosEstado, false, ahora);
  igual('Estado: solo los que no han pasado', [av.leidas, av.abiertas.length, av.abiertas[0].url.includes(' ')], [2, 1, false]);
  const e = portal.leerFichaEstado(fichaEstado, av.abiertas[0], lugares), [el] = e.lotes;
  igual('Estado: ficha', [e.organismo, e.titulo, e.fin, e.celebracion, el.tipo, el.cod_municipio, el.valor_subasta, el.deposito, el.detalles.superficie, el.detalles.documentos.map((d) => d.nombre)],
    ['Patrimonio del Estado · Teruel', 'Finca rústica en Alcañiz', '2027-01-20T22:59:00.000Z', '2027-01-21T09:00:00.000Z', 'inmueble', '44013', 4525.95, 453, 1250, ['PLIEGOS']]);
  const [b] = portal.leerListaBizkaia(listaBizkaia), f = portal.leerFichaBizkaia(fichaBizkaia(), b, lugares, ahora), [bl] = f.lotes;
  igual('Bizkaia: ficha', [f.id_oficial, bl.tipo, bl.cod_municipio, bl.valor_subasta, bl.puja_minima, bl.deposito, bl.detalles.subtipo, bl.detalles.parte, bl.detalles.cargas, bl.detalles.direccion, bl.detalles.fotos.length, bl.detalles.documentos.map((d) => d.nombre)],
    ['BIZKAIA-123', 'inmueble', '48020', 40000, 20000, 2000, 'garaje', '1/2', 0, 'Gran Vía, 81', 1, ['Boletín oficial']]);
  const haro = portal.leerFichaBizkaia(fichaBizkaia('Venta libre', '<p>Calle Pilar Alto 10,</p><p>Haro, Rioja, La</p>'), b, lugares, ahora).lotes[0];
  igual('Bizkaia: venta libre en otra provincia', [haro.cod_municipio, haro.puja_minima, haro.detalles.modalidad], ['26071', null, 'Venta libre']);
  igual('Bizkaia: las pasadas se ignoran', portal.leerFichaBizkaia(fichaBizkaia(), b, lugares, Date.parse('2027-03-01')), null);
  const c = portal.leerCaceres(entradaCaceres, lugares, ahora), [cl] = c.lotes;
  igual('Cáceres: ficha', [c.id_oficial, c.enlace, c.titulo, cl.cod_municipio, cl.valor_subasta, cl.tasacion, cl.puja_minima, cl.deposito, cl.detalles.referencia_catastral, cl.detalles.fotos],
    ['SUB-RC-2026-100001', 'https://subastas.boe.es/detalleSubasta.php?idSub=SUB-RC-2026-100001', 'Vivienda en Trujillo', '10195', 50000, 60000, 25000, 2500, '1316501FS1411N0028DR', ['https://oargt.dip-caceres.es/wp-content/uploads/2026/12/foto.jpg']]);
  igual('Cáceres: ni vecinos ni deudas', /INVENTADA|999/.test(JSON.stringify(c)), false);
  igual('Tarragona: sin subastas, una antigua y una de este año', [portal.leerBase(base(), lugares, ahora).subastas.length, portal.leerBase(base(filaBase.replace('RC-2026', 'RC-2025')), lugares, ahora), portal.leerBase(base(filaBase), lugares, ahora).subastas.map((x) => [x.id_oficial, x.lotes[0].cod_municipio])], [0, { leidas: 1, subastas: [] }, [['SUB-RC-2026-2', '43095']]]);
  igual('Defensa: sin subasta, y con pliego', [portal.leerDefensa(defensa('<p>Actualmente no hay subasta pública en curso</p>')).length, portal.leerDefensa(defensa('<a href="/invied/ficheros/SUBASTA_01_2027/PCA.pdf">Pliego</a>')).map((x) => x.id_oficial)], [0, ['INVIED-SUBASTA_01_2027']]);
  await falla('Bizkaia con otro formato: error', () => portal.leerListaBizkaia('<p>x</p>'));
  await falla('Tarragona con otro formato: error', () => portal.leerBase('<p>x</p>', lugares));
}
