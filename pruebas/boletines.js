// Pruebas de los boletines provinciales. Las muestras son inventadas, con el mismo formato que las webs.
import { analizarBoletin, BOLETINES, fechaDe, fechaLarga } from '../lectores/analizar_boletines.mjs';

const muestras = {
  Granada: '<li class="elementoListado pagina_1"><a href="/publica/x/" title="T"> Ir</a><h3 class="titulo_elemento"> SUBASTA DE UN SOLAR</h3><div class="campoPersonalizado campo_1"> <div class="container"> AYUNTAMIENTO DE LA ZUBIA</div></div></li>',
  Jaén: "<p class='subseccion'>AYUNTAMIENTO DE JIMENA (JAÉN)</p><article><p class='edicto'>Subasta de un solar.</p><p><a href='https://bop.dipujaen.es/descargarws.dip?a=1&b=2'>x</a></p></article>",
  'Ciudad Real': '<p class="clasificaciones">LA SOLANA</p> <ul><li id="4095"> <p><a href="https://se1.dipucr.es/d?e=5&doc=7" target="_blank">Subasta de un solar.</a><br>',
  Murcia: '{"anunciosBoletin":[{"sumario":"Subasta de un solar.","anunciante":"Cartagena","subAnunciante":null,"fechaPublicacion":"22-12-2026","numero":7}]}',
  Madrid: '<article id="n"><div class="field field-name-field-short-description"><div><p>– Pinto. Contratación. Subasta de un solar</p></div></div><a href="https://www.bocm.es/boletin/x/BOCM-1.PDF">pdf</a></article>',
  Navarra: '<p class="hd r-hn6 b-denominacion"> ODIETA </p> <p> <a href="https://bon.navarra.es/es/anuncio/-/texto/2026/255/42" title="S"> Subasta de un solar </a>',
  Ávila: '<div class="listado"><span>AYUNTAMIENTO DE AR&Eacute;VALO</span><p><ul> <li> <p class="num">n&ordm; 1/26 <p><a href="https://www.diputacionavila.es/bops/2026/22-12-2026/22-12-2026_1.pdf">SUBASTA DE UN SOLAR</a>',
  Cádiz: '<p><a href="/x.pdf#page=1" target="_blank"><strong> 428.337.- Ayuntamiento de Barbate.</strong> Subasta de un solar.</a></p>',
  Castellón: '<span class="titulo3">AJUNTAMENT D\'ALTURA</span> <span><a href="https://bop.dipcas.es/PortalBOP/api/descargarAnuncio/es/8K"><span>u</span></a></span><span class="titulo4">subasta de  un solar</span>',
  Córdoba: '<li class="emisor"><h2>Ayuntamiento de Espejo</h2><ul><li class="announcement "><p> <!-- -->Subasta de un solar</p><p class="ps-2"><a href="/visor-pdf/1.pdf">PDF</a>',
  Valencia: '<div id="a" class="ui-panel entidad entidad-8--63" data-widget="w"><div id="b" class="c">Ajuntament d\'Albaida</div></div><a id="c" href="#" aria-label="Anunci en PDF" onclick="f();" title="Anunci en PDF">Subhasta d\'un solar</a>',
  Valladolid: '<item> <title>Subasta&#xD; de un solar en Rueda.</title> <link>https://bop.sede.diputaciondevalladolid.es/1.pdf</link></item>',
  Zaragoza: '[\n{\n"NOrden" : "1 de 40",\n"Emisor" : "AYUNTAMIENTO DE ERLA",\n"Titulo" : "Subasta de un solar.",\n"UriEli" : "",\n"UrlPdf" : "`https://www.boa.aragon.es/cgi-bin/EBOA/BRSCGI?CMD=VEROBJ&MLKOB=1´`https://x/"\n}\n]',
  'Santa Cruz de Tenerife': '<b><i>AYUNTAMIENTO DE AGULO</i></b><br>- Subasta de un solar<br>',
  Cáceres: '{"data":[{"nombreEntidad":"Ayuntamiento de Jerte","tituloAnuncio":"BOP-2026-1 Subasta de un solar","csv":"BOP-2026-1"}]}',
  Huelva: '{"Anuncios":[{"entidad_anunciante":"Ayuntamiento de Cartaya","titulo":"Subasta de un solar","documento":"A_1.pdf"}]}',
  Ourense: '[{"boletin":{"edictos":[{"id":7,"sumarioCas":"Subasta de un solar","sumario":"SOLAR DEL AYUNTAMIENTO DE PADRENDA"}]}}]',
  Alicante: '{"boletin":{"bop":[{"registro":[{"denominacion":["Algorfa"],"extracto":["SUBASTA DE UN SOLAR"],"ubicacion":["https://www.dip-alicante.es/1.pdf"]}]}]}}',
  Asturias: '<h5>AYUNTAMIENTOS</h5><h6 style="x">DE NAVIA</h6><dl><dt> Subasta de un solar.&nbsp;<strong>[Cód. 2026-1]</strong></dt><dd><a href="https://x.es/texto">T</a><a href="/bopa/2026/12/18/2026-1.pdf">PDF</a></dd></dl>',
  Cantabria: '<div class="anuncio-boc" id="1"><p><strong class="titulo">Subasta de un solar.</strong></p><a href="https://boc.cantabria.es/boces/verAnuncioAction.do?idAnuBlob=4">PDF</a><div class="fecha-completa"> 22/12/2026 </div><div class="categoria emisor"> <a href="/x" target="_blank">Ayuntamiento de San Felices de Buelna</a></div>',
  Zamora: '<div id="anuncio"><li><span>Organismo: Ayuntamiento de Alcañices</span></li><li><span>Extracto:</span><div class="text">Subasta de un solar</div></li><a href="/opencms/1.pdf">D</a></div>',
  'La Rioja': '<li><h6>AYUNTAMIENTO DE BERGASA</h6> <p> <a href="https://ias1.larioja.org/x">Subasta de un solar</a> </p> <p> BOR nº 241 - Fecha: 16/12/2026 - <a class="btn" href="/bor-portada/boranuncio?n=anu-1">html</a>',
  Guadalajara: '<item> <title>Boletin num. 244 de martes, 22 de Diciembre de 2026</title><description><p class=\'x\'>S</p><div class=\'itemSumario\'><h3 class=\'c\'><a href=\'/boletin/1\'>SUBASTA DE UN SOLAR</a></h3><p class=\'pTituloCorto\'>AYUNTAMIENTO DE HITA. SECRETARÍA</p></div></item>',
  Álava: '<div class=\'t\' id=\'TitSeccion2\'><a name=\'a\'></a>Amurrio</div><a href="../Busquedas/Resultado.aspx?File=Boletines/2026/1/1_E.xml&amp;hl=">Lursail baten enkantea</a><a href="../Busquedas/Resultado.aspx?File=Boletines/2026/1/1_C.xml&amp;hl=">Subasta de un solar</a>',
  Soria: '<h3>Sumario</h3><div style="margin-left:5px;"> <p class="fec-f1">- AYUNTAMIENTOS </p></div><div style="margin-left:10px;"> <p class="fec-f1">- ALCUBILLA DE LAS PEÑAS </p></div><div style="margin-left:15px;"> <p class="fec-f1"> - Subasta de un solar </p></div><a href="http://bop.dipsoria.es/index.php/mod.documentos/mem.descargar/f.1">D</a>',
  Teruel: '[\n{\n"NOrden" : "1 de 40",\n"Emisor" : "Ayto. de San Agustín",\n"Titulo" : "Subasta de un solar.",\n"UriEli" : "",\n"UrlPdf" : "`https://www.boa.aragon.es/cgi-bin/EBOA/BRSCGI?CMD=VEROBJ&MLKOB=1´`https://x/"\n}\n]',
  Lugo: '<h2> BOP DE 22/12/2026 </h2><ul><li><strong>CHANTADA</strong> <ul><li><a class="f" href="/sites/x/22-12-2026.pdf#page=3">POXA DUN SOLAR (PAG. 3, R. 3503)</a></li></ul>',
  Pontevedra: '<li><span class="pub">Rosal, O</span><a class="botDescPDF" href="/web/x.pdf" target="_blank">PDF</a><p class="sumario"><a href="/web/boppo/detalle/1">ALLEACI&Oacute;N DUN SOLAR</a></p></li>',
  'A Coruña': '<h3 class = "tituloEdicto">Boiro</h3> <p class = "resumenSumario"> <a href = "1.pdf" title = "V"> 2026/1</a> <a href = "1.pdf" title = "V">Alleamento dun solar </a>',
  Salamanca: '   Armenteros.\n   Subasta de un solar.\n        CVE: BOP-SA-20261221-003\n',
  León: '- Ayuntamiento de Villadangos del Páramo\n\n   Subasta de un solar\n',
  Cuenca: 'Ayuntamiento de Almendros.— Subasta de un solar ........ 3\n\n',
  Andalucía: '<entry><title>Boletín número 245 de 22 de diciembre de 2026</title><p><strong>5. Anuncios</strong></p><p>Ayuntamientos</p><ul><li><a href="http://www.juntadeandalucia.es/boja/2026/245/60.html">Anuncio de 1 de diciembre de 2026, del Ayuntamiento de Baeza, por el que se convoca subasta de un solar en Baeza.</a><br/><a href="http://x/1.pdf"><strong>Descarga en PDF</strong></a></li></ul></entry>',
  'Castilla y León': '<h5 class="encabezado6">AYUNTAMIENTO DE LEDRADA (SALAMANCA)</h5>  <p>ANUNCIO de 1 de diciembre de 2026, relativo a la subasta de un solar.</p>\n <ul class="descargaBoletin">\n <li><a href=\'https://bocyl.jcyl.es/boletines/2026/12/22/pdf/1.pdf\' title="x">',
  Galicia: '<item><title>ANUNCIO de 1 de diciembre de 2026 por el que se convoca la subasta de un solar.</title><description><![CDATA[VI. Anuncios </br> Ayuntamiento de Boiro]]></description><link>https://www.xunta.gal/dog/1_es.html</link><pubDate>Tue, 22 Dec 2026 00:00:00 +0100</pubDate></item>',
  Canarias: '<item>\n <title>Ayuntamiento de Agulo.- Anuncio de 1 de diciembre de 2026, por el que se convoca subasta de un solar.</title>\n <link>https://www.gobiernodecanarias.org/boc/2026/256/019.html</link><pubDate>Tue, 22 Dec 2026 00:00:00 +0000</pubDate></item>',
  Aragón: '[\n{\n"NOrden" : "1 de 40",\n"Emisor" : "AYUNTAMIENTO DE BENASQUE",\n"Titulo" : "ANUNCIO del Ayuntamiento de Benasque, relativo a la subasta de un solar.",\n"UriEli" : "",\n"UrlPdf" : "`https://www.boa.aragon.es/cgi-bin/EBOA/BRSCGI?CMD=VEROBJ&MLKOB=1´`https://x/"\n}\n]',
  'País Vasco': '<h5 class="BOPVSumarioOrganismo">AYUNTAMIENTO DE AMURRIO </h5><div class="txtBloque"><p class="BOPVSumarioTitulo"><a href="2026/12/1a.shtml">ANUNCIO por el que se convoca subasta de un solar.</a></p>',
};
muestras.Huesca = muestras.Granada.replace('AYUNTAMIENTO DE LA ZUBIA', 'Benasque');
muestras.Sevilla = muestras.Granada.replace('AYUNTAMIENTO DE LA ZUBIA', 'Mairena del Aljarafe');
const pueblos = { Granada: 'La Zubia', Huesca: 'Benasque', Sevilla: 'Mairena del Aljarafe', Jaén: 'Jimena', 'Ciudad Real': 'La Solana', Murcia: 'Cartagena', Madrid: 'Pinto', Navarra: 'Odieta', Ávila: 'Arévalo', Cádiz: 'Barbate', Castellón: 'Altura', Córdoba: 'Espejo', Valencia: 'Albaida', Valladolid: 'Rueda', Zaragoza: 'Erla', 'Santa Cruz de Tenerife': 'Agulo',
  Cáceres: 'Jerte', Huelva: 'Cartaya', Ourense: 'Padrenda', Alicante: 'Algorfa', Asturias: 'Navia', Cantabria: 'San Felices de Buelna', Zamora: 'Alcañices', 'La Rioja': 'Bergasa', Guadalajara: 'Hita', Álava: 'Amurrio', Soria: 'Alcubilla de las Peñas', Teruel: 'San Agustín', Lugo: 'Chantada', Pontevedra: 'O Rosal', 'A Coruña': 'Boiro', Salamanca: 'Armenteros', León: 'Villadangos del Páramo', Cuenca: 'Almendros',
  'Castilla y León': 'Ledrada', Galicia: 'Boiro', Canarias: 'Agulo', Aragón: 'Benasque', 'País Vasco': 'Amurrio' };

export async function boletines(igual, lugares) {
  const pasar = (n, x) => analizarBoletin(x, n, '2026-12-22', lugares);
  const cab = (n, t) => `<p id='TitSeccion${n}'>${n === 2 ? "<a name='x'></a>" : ''}${t}</p>`, anun = (n, t) => `<a href="../Busquedas/Resultado.aspx?File=Boletines/2026/143/2026_143_0${n}_C.xml&hl=">${t}</a>`;
  igual('Álava: firma cada ayuntamiento, y no «Municipios»', BOLETINES.Álava.leer(cab(2, 'Anuncios de Diputacion Foral de Álava') + cab(3, 'Departamento (Departamento de Hacienda)') + anun(1, 'A') + cab(2, 'Udalak') + cab(2, 'Municipios') + cab(3, 'AMURRIOKO UDALA') + cab(3, 'AYUNTAMIENTO DE AMURRIO') + anun(2, 'B')).map((x) => x.quien), ['Departamento (Departamento de Hacienda)', 'AYUNTAMIENTO DE AMURRIO']);
  const alava = (titulo, url = 'https://www.araba.eus/botha/Boletines/2026/1.pdf') => pasar('Álava', { quien: 'DEPARTAMENTO DE HACIENDA, FINANZAS Y PRESUPUESTOS', titulo, url }), edicto = 'Edicto – Providencia y anuncio de subasta de bienes inmuebles';
  igual('Hacienda Foral de Álava: subastas, ventas directas y títulos repetidos', [alava(edicto).organismo, alava(edicto).lotes[0].tipo, alava(edicto).id_oficial === alava(edicto, 'https://x/2.pdf').id_oficial, alava('Anuncio de venta mediante gestión y adjudicación directas')?.titulo, alava('Anuncio de adjudicación de obras y venta')],
    ['Diputación Foral de Álava', 'inmueble', false, 'Anuncio de venta directa de bienes embargados', null]);
  for (const [n, b] of Object.entries(BOLETINES)) {
    const xs = b.leer(muestras[n], 'https://x.es/1.pdf'), s = pasar(n, xs[0]);
    igual(`Boletín de ${n}`, [xs.length, s?.organismo.toLowerCase(), s?.lotes[0].tipo, /^https:\/\/\S+$/.test(s?.enlace ?? '')], [1, (n === 'Andalucía' ? 'Ayuntamientos' : `ayuntamiento de ${pueblos[n]}`).toLowerCase(), 'inmueble', true]);
  }
  const auto = (n, titulo, quien = 'CONSEJERÍA DE ECONOMÍA Y HACIENDA') => pasar(n, { quien, titulo, url: 'https://x.es/' });
  const lugarDe = (s) => s && [s.lotes[0].cod_provincia, s.lotes[0].cod_municipio];
  igual('Autonómicos: provincia y pueblo', [
    auto('Castilla y León', 'RESOLUCIÓN de 1 de diciembre de 2026, de la Delegación Territorial de León, por la que se anuncia subasta pública de un local en Astorga.'),
    auto('Castilla y León', 'ACUERDO de 1 de diciembre de 2026, del Pleno, por el que se convoca concurso para la venta forzosa de inmueble.', 'AYUNTAMIENTO DE VAL DE SAN LORENZO (LEÓN)'),
    auto('Andalucía', 'Resolución por la que se anuncia la subasta de varios inmuebles en la provincia de Jaén.'),
    auto('Aragón', 'ANUNCIO relativo a la subasta de varios inmuebles de la Comunidad Autónoma.'),
  ].map(lugarDe), [['24', '24008'], ['24', '24185'], ['23', null], [null, null]]);
  igual('Autonómicos: lo que no vende bienes se ignora', [
    auto('Andalucía', 'Resolución de 1 de diciembre de 2026, por la que se hace público el resultado de las subastas de pagarés.'),
    auto('Castilla y León', 'ORDEN por la que se adjudica la subasta pública de un local en Ledrada.'),
    auto('Castilla y León', 'RESOLUCIÓN por la que se convocan ayudas en Venta de Baños (Palencia).'),
    auto('Galicia', 'ORDEN por la que se autoriza la enajenación de una finca.'),
    auto('Castilla y León', 'ORDEN por la que se regula la venta directa de productos agroalimentarios.'),
  ], [null, null, null, null, null]);
  const x = (titulo, quien = 'AYUNTAMIENTO DE JIMENA') => pasar('Jaén', { quien, titulo, url: 'https://x.es/' });
  igual('Boletines: lo que no es vender un bien se ignora', ['Ordenanza de venta ambulante', 'Subasta de aprovechamiento de pastos', 'Adjudicación de la subasta de un solar', 'Subasta de madera', 'Aprobación del presupuesto', 'Subasta extraordinaria de ganado', 'Proyecto de taller y venta de maquinaria', 'Subasta explotación de trufas', 'Licitación subasta chopos', 'Poxa pública do aproveitamento madeireiro en cinco parcelas'].map((t) => x(t)), Array(10).fill(null));
  igual('Boletines: juzgados y Hacienda ya llegan por el BOE', [x('Subasta de una vivienda', 'JUZGADO DE LO SOCIAL 1'), x('Celebración de Subasta de bienes propiedad del Estado.', 'Delegación de Económia y Hacienda en Teruel')], [null, null]);
  const t = (quien, titulo) => { const s = pasar('Teruel', { quien, titulo, url: 'https://x.es/' }); return s && [s.organismo, s.lotes[0].tipo]; };
  igual('Teruel: ventas por los datos abiertos de Aragón', [t('Ayuntamiento de Arcos de las Salinas', 'Convocatoria de subasta para la enajenación de parcelas.'), t('Ayuntamiento de Escucha', 'Convocatoria de subasta para enajenación de bien patrimonial.'), t('Ayuntamiento de Mezquita de Jarque', 'Convocatoria de la subasta para la enajenación del bien inmueble para destinarlo a instalación de explotación ganadera.')], [['Ayuntamiento de Arcos de las Salinas', 'inmueble'], ['Ayuntamiento de Escucha', 'inmueble'], ['Ayuntamiento de Mezquita de Jarque', 'inmueble']]);
  igual('Boletines: sin nombres de personas', x('Subasta de una vivienda propiedad de PERSONA INVENTADA').titulo, 'Subasta de una vivienda');
  igual('Boletines: vehículo, y sin saber qué es', [x('Enajenación de un vehículo').lotes[0].tipo, x('Anuncio de subasta').lotes[0].tipo], ['vehiculo', 'sin_clasificar']);
  igual('Boletines: fecha escrita con letra', [fechaLarga('lunes, 1 de Diciembre de 2026'), fechaLarga('sin fecha'), fechaLarga(undefined)], ['2026-12-01', null, null]);
  igual('Boletines: fecha de la página', [fechaDe('<p>martes, 22 de diciembre de 2026</p>', Date.parse('2026-12-23')), fechaDe('<p>BOP 1 de enero de 1998</p>', Date.parse('2026-12-23'))], ['2026-12-22', '2026-12-23']);
}
