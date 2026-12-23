// Ventas que se anuncian en los boletines provinciales y autonomicos. Sin red, para poder probarlo aparte.
// Solo se lee el sumario: quien anuncia, el titulo y el enlace. El precio y el plazo estan en el anuncio.
import { inmuebleDeTexto, INMUEBLE, NO_BIENES, NO_VENTA, tipoDe, VEHICULO, vehiculoDeTexto } from './analizar_placsp.mjs';
import { frase, limpiar } from './analizar_seg_social.mjs';
import { municipioExacto, municipioTras } from './lugares.mjs';

const VENTA = /enajenaci|enajenar|subasta|alienaci|alienar|subhasta|\balleaci[oó]n|\ballea(?:r|mento)\b|\bpoxa\b|\bventa\b|\bvenda\b/i;
// Palabras de anuncios que hablan de ventas sin vender un bien, o de ventas ya acabadas.
const RUIDO = /ordenan[zç]a|reglament|ambulante|no sedentaria|proyecto|presupuest|pressupost|cr[eé]dit|adjudica|formalizaci|desiert|precios? p[uú]blico|\btasas?\b|loter|actividad|exposici[oó]n|informaci[oó]n p[uú]blica|puntos? de venta|delegaci[oó]n|avocaci|competenc|notificaci|impuesto|establecimiento|explotaci[oó]n|trufa|aproveitament|madeir|chop[oe]|\b[aá]rbol|\ble[nñ]a|correcci[oó]n de error|orzament|\btaxas?\b|desistimiento|suspensi[oó]n|anulaci/i;
// Para que se usara lo vendido no dice si es una venta: "inmueble para destinarlo a explotacion ganadera".
const DESTINO = /\b(?:para destinarl[oa]s?|con destino|destinad[oa]s?) a\b[\s\S]*$/i;
const YA_LEIDOS = /juzgado|tribunal|delegaci[oó]n (?:especial )?de econ|agencia (?:estatal|tributaria)|tesorer[ií]a general/i;

const dos = (n) => String(n).padStart(2, '0');
const absoluta = (ruta, base) => { try { return new URL(ruta.replace(/&amp;/g, '&'), base).href; } catch { return base; } };

/** Recorre el sumario en orden: cada cabecera dice quien anuncia lo que viene detras. */
function porCabeceras(html, cabecera, anuncio, sacar) {
  const salida = [], re = new RegExp(`${cabecera.source}|${anuncio.source}`, 'g');
  let quien = null;
  for (const m of html.matchAll(re)) {
    if (m.groups.quien != null) quien = limpiar(m.groups.quien);
    else salida.push({ quien, ...sacar(m.groups) });
  }
  return salida;
}

const inpro = (base) => (html) => html.split(/<li class="elementoListado/).slice(1).map((x) => ({
  quien: limpiar(x.match(/campo_1">([\s\S]*?)<\/div>/)?.[1] ?? '') || null,
  titulo: limpiar(x.match(/titulo_elemento">([\s\S]*?)<\/h3>/)?.[1] ?? ''),
  url: absoluta(x.match(/<a href="([^"]+)"/)?.[1] ?? '', base),
}));
const conFecha = (base) => (f) => `${base}/publica/consulta-de-bops/buscador/BOP-${dos(f.d)}-${dos(f.m)}-${f.a}/`;

const MESES = 'enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split(' ');
/** "martes, 22 de diciembre de 2026" → 2026-12-22; si no hay fecha, null. */
export const fechaLarga = (s) => {
  const m = s?.match(/(\d{1,2}) de (\p{L}+) de (\d{4})/iu), mes = m ? MESES.indexOf(m[2].toLowerCase()) + 1 : 0;
  return mes ? `${m[3]}-${dos(mes)}-${dos(m[1])}` : null;
};
const deRss = (x, quien) => x.split('<item>').slice(1).map((i) => {
  const titulo = limpiar(limpiar(i.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? '')), dia = Date.parse(i.match(/<pubDate>([^<]+)/)?.[1]);
  // La medianoche de aqui es la vispera en hora universal.
  return { quien: quien(i, titulo), titulo, fecha: dia ? new Date(dia + 7_200_000).toISOString().slice(0, 10) : null, url: absoluta(i.match(/<link>\s*([^<\s]+)/)?.[1] ?? '', 'https://www.boe.es') };
});
/** Datos abiertos de Aragon: el boletin autonomico (BOLE) y los provinciales (BZHT). */
const aragon = (base, provincia) => (f) => `https://www.boa.aragon.es/cgi-bin/EBOA/BRSCGI?CMD=VERLST&OUTPUTMODE=JSON&BASE=${base}&DOCS=1-500&SEC=OPENDATABOAJSON&SORT=-PUBL&SEPARADOR=&PUBL=${f.a}${dos(f.m)}${dos(f.d)}${provincia ? `&SECC-C=${provincia}` : ''}`;
// Lo que entrega no siempre es JSON valido: se saca campo a campo.
const deAragon = (t) => t.split('"NOrden"').slice(1).map((x) => ({
  quien: limpiar(x.match(/"Emisor"\s*:\s*"([^"\n]*)/)?.[1] ?? '') || null, titulo: limpiar(x.match(/"Titulo"\s*:\s*"([^\n]*?)",?\s*\n/)?.[1] ?? ''),
  url: absoluta(x.match(/"UrlPdf"\s*:\s*"`?([^`"´\s]+)/)?.[1] ?? '', 'https://www.boa.aragon.es/'),
}));
/** `cerrado`: su web rechaza al servidor de lecturas o tiene mal el certificado; no se lee. Cada boletin: provincia, direccion (con fecha si deja ver dias pasados) y como se lee su sumario. */
export const BOLETINES = {
  Granada: { prov: '18', dia: conFecha('https://bop.dipgra.es'), leer: inpro('https://bop.dipgra.es') },
  Huesca: { prov: '22', dia: conFecha('https://bop.dphuesca.es'), leer: inpro('https://bop.dphuesca.es') },
  Sevilla: { prov: '41', dia: conFecha('https://bopsevilla.dipusevilla.es'), leer: inpro('https://bopsevilla.dipusevilla.es') },
  Jaén: {
    prov: '23', cerrado: true, dia: (f) => `https://bop.dipujaen.es/bop/${dos(f.d)}-${dos(f.m)}-${f.a}`,
    leer: (h) => porCabeceras(h, /<p class='subseccion'>(?<quien>[\s\S]*?)<\/p>/, /<p class='edicto'>(?<t>[\s\S]*?)<\/p>[\s\S]*?href='(?<u>[^']+)'/, (g) => ({ titulo: limpiar(g.t), url: absoluta(g.u, 'https://bop.dipujaen.es') })),
  },
  'Ciudad Real': {
    prov: '13', cadena: 'bop.dipucr.es', dia: (f) => `https://bop.dipucr.es/bop/${f.a}/${dos(f.m)}/${dos(f.d)}`,
    leer: (h) => porCabeceras(h, /<p class="clasificaciones">(?<quien>[\s\S]*?)<\/p>/, /<li id="\d+">\s*<p>\s*<a href="(?<u>[^"]+)"[^>]*>(?<t>[\s\S]*?)<\/a>/, (g) => ({ titulo: limpiar(g.t), url: absoluta(g.u, 'https://bop.dipucr.es') })),
  },
  Murcia: {
    prov: '30', dia: (f) => [`https://www.borm.es/services/boletin/fecha/${dos(f.d)}-${dos(f.m)}-${f.a}/sumario`, { headers: { Accept: 'application/json' } }],
    leer: (t) => (JSON.parse(t).anunciosBoletin ?? []).map((x) => ({ quien: x.subAnunciante || x.anunciante, titulo: limpiar(x.sumario ?? ''), url: `https://www.borm.es/#/home/anuncio/${x.fechaPublicacion}/${x.numero}` })),
  },
  // Madrid: cada numero tiene una pagina aparte para los ayuntamientos.
  Madrid: {
    prov: '28', pausa: 10_000, indice: 'https://www.bocm.es/boletines.rss',
    numeros: (rss) => [...rss.matchAll(/<link>(https:\/\/www\.bocm\.es\/boletin\/bocm-(\d{4})(\d\d)(\d\d)-\d+)<\/link>/g)].map((m) => ({ url: m[1], fecha: `${m[2]}-${m[3]}-${m[4]}` })),
    seccion: (h) => { const r = h.match(/href="(\/boletin-completo\/[^"]*\/iii\.[^"]*ayuntamientos)"/)?.[1]; return r ? `https://www.bocm.es${r}` : null; },
    leer: (h) => h.split(/<article /).slice(1).map((x) => {
      const titulo = limpiar(x.match(/field-name-field-short-description[\s\S]*?<p>([\s\S]*?)<\/p>/)?.[1] ?? '').replace(/^[–-]\s*/, '');
      return { quien: titulo.match(/^([^.]+)\./)?.[1] ?? null, titulo, url: absoluta(x.match(/href="([^"]+\.PDF)"/i)?.[1] ?? '', 'https://www.bocm.es') };
    }),
  },
  Navarra: {
    cerrado: true, prov: '31', indice: 'https://bon.navarra.es/es/ultimo',
    // Los numeros son seguidos: del ultimo se va hacia atras.
    numeros: (h, cuantos) => {
      const m = h.match(/BOLET[IÍ]N N[ºo°]\s*(\d+)\s*-\s*\d+ de \p{L}+ de (\d{4})/iu);
      if (!m) throw new Error('no se ve el número del último boletín');
      return Array.from({ length: Math.min(cuantos, +m[1]) }, (_, i) => ({ url: `https://bon.navarra.es/es/boletin/-/sumario/${m[2]}/${m[1] - i}` }));
    },
    leer: (h) => porCabeceras(h, /<p class="hd r-hn\d b-(?:denominacion|seccion|ambito)">(?<quien>[\s\S]*?)<\/p>/, /<a href="(?<u>https:\/\/bon\.navarra\.es\/es\/anuncio\/-\/texto\/[^"]+)"[^>]*>(?<t>[\s\S]*?)<\/a>/, (g) => ({ titulo: limpiar(g.t), url: g.u }))
      .map((x) => (/^\d/.test(x.quien ?? '') ? { ...x, quien: null } : x)),
  },
  Cáceres: {
    prov: '10', dia: (f) => `https://bop.dip-caceres.es/bop/services/anuncios/fechaPublicacion?fechaPublic=${dos(f.m)}/${dos(f.d)}/${f.a}`,
    leer: (t) => (JSON.parse(t).data ?? []).map((x) => ({ quien: x.nombreEntidad, titulo: limpiar(x.tituloAnuncio ?? '').replace(/^BOP-\d+-\d+\s*/, ''), url: `https://bop.dip-caceres.es/bop/anuncio.html?csv=${x.csv}` })),
  },
  Huelva: {
    prov: '21', dia: (f) => ['https://s2.diphuelva.es/lib/bope/anuncios_bop/ajaxAnuncios.php', { method: 'POST', body: new URLSearchParams({ tipo: '2', fecha: `${f.a}-${dos(f.m)}-${dos(f.d)}` }) }],
    leer: (t) => (JSON.parse(t).Anuncios ?? []).map((x) => ({ quien: x.entidad_anunciante, titulo: limpiar(x.titulo ?? ''), url: `https://s2.diphuelva.es/portalweb/bope/anuncios/${encodeURIComponent(x.documento)}` })),
  },
  Ourense: {
    prov: '32', dia: (f) => `https://bop.depourense.es/portalapi/api/boletin/getFecha/${f.a}${dos(f.m)}${dos(f.d)}`,
    // Quien anuncia no va aparte: se busca en los dos resumenes.
    leer: (t) => JSON.parse(t).flatMap((b) => b.boletin?.edictos ?? []).map((x) => ({
      quien: `${x.sumarioCas} ${x.sumario}`.match(/(?:[Aa]yuntamiento|AYUNTAMIENTO|[Cc]oncello|CONCELLO) (?:de |do |da |DE |DO |DA )?((?:(?:[OA]s?|OS|AS|San|SAN|Santa|SANTA) )?\p{Lu}\p{L}+(?: (?:de|do|da|DE|DO|DA) \p{Lu}\p{L}+)*)/u)?.[1] ?? null,
      titulo: limpiar(x.sumarioCas || x.sumario || ''), url: `https://bop.depourense.es/portal/anuncio/${x.id}`,
    })),
  },
  Alicante: {
    cerrado: true, prov: '03', dia: (f) => `https://sede.diputacionalicante.es/wp-content/themes/Desarrollo-Diputacion/webservices/wseConsultaAjax.php?nemo=BOP_CON&usuario=-&param=${encodeURIComponent(`<raiz><entrada><registro><fechaPub>${dos(f.d)}/${dos(f.m)}/${f.a}</fechaPub><tipoorganismo>4</tipoorganismo></registro></entrada></raiz>`)}`,
    leer: (t) => (JSON.parse(t).boletin?.bop ?? []).flatMap((b) => b.registro ?? []).map((x) => ({ quien: x.denominacion?.[0] ?? null, titulo: limpiar(x.extracto?.[0] ?? ''), url: absoluta(x.ubicacion?.[0] ?? '', 'https://sede.diputacionalicante.es/consultas-bop/') })),
  },
  Asturias: {
    cerrado: true, prov: '33', dia: (f) => `https://miprincipado.asturias.es/bopa-sumario?p_p_id=pa_sede_bopa_web_portlet_SedeBopaSummaryWeb&p_p_lifecycle=0&p_p_state=normal&p_p_mode=view&p_r_p_summaryDate=${dos(f.d)}%2F${dos(f.m)}%2F${f.a}&p_r_p_summaryIsSearch=false`,
    fecha: (h) => fechaLarga(h.match(/Bolet[ií]n N[ºo°][^<]*/i)?.[0]), // sin boletin ese dia, ensena el ultimo
    leer: (h) => h.split('<h5>').slice(1).flatMap((x) => {
      const clase = { AYUNTAMIENTOS: 'Ayuntamiento ', MANCOMUNIDADES: 'Mancomunidad ', 'PARROQUIAS RURALES': 'Parroquia rural ' }[limpiar(x.split('</h5>')[0])] ?? '';
      return porCabeceras(x, /<h6[^>]*>(?<quien>[\s\S]*?)<\/h6>/, /<dt>(?<t>[\s\S]*?)<\/dt>[\s\S]*?href="(?<u>[^"]+\.pdf)"/, (g) => ({ titulo: limpiar(g.t.replace(/<strong>[\s\S]*$/, '')), url: absoluta(g.u, 'https://miprincipado.asturias.es') }))
        .map((a) => ({ ...a, quien: a.quien && clase + a.quien.replace(/^(DEL?) /, (_, d) => `${d.toLowerCase()} `) }));
    }),
  },
  // Cantabria: la web del boletin no contesta al servidor de lecturas; el Gobierno publica los ultimos anuncios tambien en la suya.
  Cantabria: {
    prov: '39', soloUltimos: true, paginas: ['https://www.cantabria.es/web/boc'],
    leer: (h) => h.split('class="anuncio-boc"').slice(1).map((x) => {
      const f = x.match(/fecha-completa">\s*(\d\d)\/(\d\d)\/(\d{4})/);
      return {
        quien: limpiar(x.match(/categoria emisor">\s*<a[^>]*>([\s\S]*?)<\/a>/)?.[1] ?? '') || null, titulo: limpiar(x.match(/class="titulo">([\s\S]*?)<\/strong>/)?.[1] ?? ''),
        fecha: f && `${f[3]}-${f[2]}-${f[1]}`, url: absoluta(x.match(/href="([^"]*verAnuncioAction[^"]*)"/)?.[1] ?? '', 'https://www.cantabria.es'),
      };
    }),
  },
  Zamora: {
    prov: '49', indice: 'https://www.diputaciondezamora.es/opencms/servicios/BOP/',
    numeros: (h) => [...h.matchAll(/<div class="text"><a href="([^"]*\/indice-bop\/[^"]+)"[^>]*><div class="teaser-date">([^<]+)</g)].map((m) => ({ url: absoluta(m[1], 'https://www.diputaciondezamora.es'), fecha: fechaLarga(m[2]) })),
    leer: (h) => h.split('id="anuncio"').slice(1).map((x) => ({
      quien: limpiar(x.match(/Organismo:([\s\S]*?)<\/span>/)?.[1] ?? '') || null,
      titulo: limpiar(x.match(/Extracto:[\s\S]*?<div class="text">([\s\S]*?)<\/div>/)?.[1] ?? ''),
      url: absoluta(x.match(/href="([^"]+\.pdf)"/)?.[1] ?? '', 'https://www.diputaciondezamora.es'),
    })),
  },
  // La Rioja: su buscador da lo mas reciente que menciona cada palabra, con la fecha de cada anuncio.
  'La Rioja': {
    prov: '26', cerrado: true, paginas: ['subasta', 'enajenación'].map((q) => `https://web.larioja.org/bor-portada/bor?q=${encodeURIComponent(q)}`),
    leer: (h) => [...h.matchAll(/<h6>([\s\S]*?)<\/h6>\s*<p>\s*<a href="[^"]*">([\s\S]*?)<\/a>[\s\S]*?Fecha: (\d\d)\/(\d\d)\/(\d{4})[\s\S]*?href="([^"]+)"/g)]
      .map((m) => ({ quien: limpiar(m[1]), titulo: limpiar(m[2]), fecha: `${m[5]}-${m[4]}-${m[3]}`, url: absoluta(m[6], 'https://web.larioja.org') })),
  },
  Guadalajara: {
    prov: '19', paginas: ['https://boletin.dguadalajara.es/boletin/index.php?format=feed&type=rss'],
    leer: (t) => t.split('<item>').slice(1, 32).flatMap((i) => {
      const fecha = fechaLarga(i.match(/<title>([^<]*)/)?.[1]);
      return i.split(/class=['"]itemSumario['"]/).slice(1).map((x) => ({
        fecha, quien: limpiar(x.match(/pTituloCorto['"]>([\s\S]*?)<\/p>/)?.[1] ?? '').replace(/\.\s.*$/, '') || null,
        titulo: limpiar(x.match(/<h3[^>]*>([\s\S]*?)<\/h3>/)?.[1] ?? ''), url: absoluta(x.match(/href=['"]([^'"]+)/)?.[1] ?? '', 'https://boletin.dguadalajara.es'),
      }));
    }),
  },
  Lugo: {
    prov: '27', ultimo: 'https://www.deputacionlugo.gal/es/boletin-oficial-da-provincia-de-lugo/ultimo-bop',
    leer: (h) => porCabeceras(h, /<strong>(?<quien>[^<]*)<\/strong>/, /<a [^>]*href="(?<u>[^"]+\.pdf#page=\d+)"[^>]*>(?<t>[\s\S]*?)<\/a>/, (g) => ({ titulo: limpiar(g.t).replace(/\s*\(PAG\.[^)]*\)\s*$/i, ''), url: absoluta(g.u, 'https://www.deputacionlugo.gal') })),
  },
  // Estos tres solo publican PDF: el lector los pasa antes a texto.
  Salamanca: {
    cerrado: true, prov: '37', pdf: true, dia: (f) => `https://sede.diputaciondesalamanca.gob.es/documentacion/bop/${f.a}/${f.a}${dos(f.m)}${dos(f.d)}/BOP-SA-${f.a}${dos(f.m)}${dos(f.d)}-000.pdf`,
    // Cada anuncio: entidad acabada en punto, titulo y su CVE debajo.
    leer: (t) => [...t.matchAll(/([^\n]+)\.[ \t]*\n((?:(?!CVE:)[^\n]*\n)+?)\s*CVE:\s*BOP-SA-(\d{8})-(\d{3})/g)].map((m) => ({
      quien: limpiar(m[1]), titulo: limpiar(m[2]), url: `https://sede.diputaciondesalamanca.gob.es/documentacion/bop/${m[3].slice(0, 4)}/${m[3]}/BOP-SA-${m[3]}-${m[4]}.pdf`,
    })),
  },
  León: {
    prov: '24', pdf: true, dia: conFecha('https://bop.dipuleon.es'),
    sumario: (h) => { const r = h.match(/href="([^"]*Sumarios-en-PDF\/[^"]+\.pdf)"/)?.[1]; return r ? absoluta(r, 'https://bop.dipuleon.es') : null; },
    leer: (t, url) => {
      const salida = [];
      let quien = null;
      for (const b of t.split(/\n\s*\n|\n(?=\s*[-–•·]\s*\p{Lu})/u)) {
        const lineas = b.split('\n').map((x) => x.trim()).filter(Boolean), cabeza = lineas[0]?.match(/^(?:[-–•·]\s*)?((?:Ayuntamiento|Junta Vecinal|Mancomunidad|Consorcio|Diputaci[oó]n|Comunidad)\b.*)$/i)?.[1];
        if (cabeza) { quien = limpiar(cabeza); lineas.shift(); }
        if (lineas.length) salida.push({ quien, titulo: limpiar(lineas.join(' ')), url });
      }
      return salida;
    },
  },
  Cuenca: {
    prov: '16', cerrado: true, pdf: true, dia: (f) => `https://www.dipucuenca.es/boletin?p_p_id=as_asac_asset_search_AssetSearchInstancePortlet_INSTANCE_4WltI3x65yUH&p_p_lifecycle=0&p_p_state=normal&p_p_mode=view&p_r_p_endDate=${dos(f.d)}%2F${dos(f.m)}%2F${f.a}&p_r_p_startDate=${dos(f.d)}%2F${dos(f.m)}%2F${f.a}`,
    sumario: (h) => { const r = h.match(/href="(\/documents\/[^"]+)"[^>]*>\s*BOP firmado/)?.[1]; return r ? absoluta(r, 'https://www.dipucuenca.es') : null; },
    // El sumario va al principio: "Ayuntamiento de X.— Titulo".
    leer: (t, url) => [...t.slice(0, 12_000).matchAll(/((?:Ayuntamiento|Diputaci[oó]n|Mancomunidad|Entidad|Consorcio)[^\n]{3,90}?)\s*\.\s*[-—–]\s*((?:(?!\n\s*\n|\.\s*[-—–])[\s\S]){10,500}?)(?=\n\s*\n|\.{4}|\n\s*(?:Ayuntamiento|Diputaci|Mancomunidad|Entidad|Consorcio)|$)/g)]
      .map((m) => ({ quien: limpiar(m[1]), titulo: limpiar(m[2]).replace(/[\s.]+\d*$/, ''), url })),
  },
  // Los siguientes solo ensenan el ultimo numero.
  // Pontevedra y A Coruña vetan las fichas y los PDF: se lee solo la portada con el sumario.
  Pontevedra: {
    cerrado: true, prov: '36', ultimo: 'https://boppo.depo.gal/',
    leer: (h) => porCabeceras(h, /<span class="pub">(?<quien>[\s\S]*?)<\/span>/, /<p class="sumario"><a href="(?<u>[^"]+)">(?<t>[\s\S]*?)<\/a>/, (g) => ({ titulo: limpiar(g.t), url: absoluta(g.u, 'https://boppo.depo.gal') })),
  },
  'A Coruña': {
    prov: '15', ultimo: 'https://bop.dacoruna.gal/bopportal/ultimoBoletin',
    leer: (h) => porCabeceras(h, /<h3 class = "tituloEdicto">(?<quien>[\s\S]*?)<\/h3>/, /<p class = "resumenSumario">\s*<a [^>]*>(?<n>[^<]*)<\/a>\s*<a [^>]*>(?<t>[\s\S]*?)<\/a>/, (g) => ({ titulo: `${limpiar(g.t)} (anuncio ${limpiar(g.n)})`, url: 'https://bop.dacoruna.gal/bopportal/ultimoBoletin' })),
  },
  Álava: {
    prov: '01', ultimo: 'https://www.araba.eus/botha/Inicio/SGBO5001.aspx',
    // Cada anuncio sale en euskera y en castellano: valen los segundos (_C).
    leer: (h) => porCabeceras(h, /id='TitSeccion[23]'>(?:<a[^>]*><\/a>)?(?<quien>[^<]*)</, /href="\.\.\/Busquedas\/Resultado\.aspx\?File=(?<u>Boletines\/[^"&]*_C)\.xml[^"]*"[^>]*>(?<t>[^<]+)<\/a>/, (g) => ({ titulo: limpiar(g.t), url: `https://www.araba.eus/botha/${g.u}.pdf` })),
  },
  Soria: {
    prov: '42', ultimo: 'https://bop.dipsoria.es/index.php/mod.menus/mem.detalle/idmenu.147',
    leer: (h) => {
      const salida = [];
      let quien = null, titulo = null;
      for (const m of h.slice(h.indexOf('<h3>Sumario</h3>')).matchAll(/margin-left:(10|15)px;">\s*<p class="fec-f1">\s*-?\s*([\s\S]*?)<\/p>|href="([^"]*mem\.descargar[^"]*)"/g)) {
        if (m[1] === '10') quien = limpiar(m[2]);
        else if (m[1]) titulo = limpiar(m[2]);
        else if (titulo) { salida.push({ quien, titulo, url: m[3].replace(/^http:/, 'https:') }); titulo = null; }
      }
      return salida;
    },
  },
  // La web de Teruel y la de Zaragoza no contestan al servidor de lecturas; Aragon entrega los dos boletines en sus datos abiertos.
  Teruel: { prov: '44', dia: aragon('BZHT', 'teruel'), leer: (t) => deAragon(t).map((x) => ({ ...x, quien: x.quien?.replace(/^Ayto\.?\s/i, 'Ayuntamiento ') ?? null })) },
  Ávila: {
    prov: '05', ultimo: 'https://www.diputacionavila.es/boletin-oficial/',
    leer: (h) => porCabeceras(h, /<div class="listado"><span>(?<quien>[\s\S]*?)<\/span>/, /<a href="(?<u>[^"]*\/bops\/\d{4}\/[^"/]+\/[^"]+\.pdf)">(?<t>[\s\S]*?)<\/a>/, (g) => ({ titulo: limpiar(g.t), url: absoluta(g.u, 'https://www.diputacionavila.es') })),
  },
  Cádiz: {
    prov: '11', ultimo: 'https://www.bopcadiz.es/',
    leer: (h) => [...h.matchAll(/<a href="([^"]+)"[^>]*>\s*<strong>\s*[\d.]+\s*\.?-([\s\S]*?)<\/strong>([\s\S]*?)<\/a>/g)].map((m) => ({ quien: limpiar(m[2]).replace(/\.$/, ''), titulo: limpiar(m[3]), url: absoluta(m[1], 'https://www.bopcadiz.es') })),
  },
  Castellón: {
    prov: '12', ultimo: 'https://bop.dipcas.es/PortalBOP/',
    leer: (h) => porCabeceras(h, /<span class="titulo3">(?<quien>[\s\S]*?)<\/span>/, /<a href="(?<u>[^"]*descargarAnuncio[^"]*)">[\s\S]*?<span class="titulo4">(?<t>[\s\S]*?)<\/span>/, (g) => ({ titulo: limpiar(g.t), url: absoluta(g.u, 'https://bop.dipcas.es') })),
  },
  Córdoba: {
    prov: '14', ultimo: 'https://bop.dipucordoba.es/',
    leer: (h) => porCabeceras(h, /<li class="emisor">\s*<h2[^>]*>(?<quien>[\s\S]*?)<\/h2>/, /<li class="announcement[^"]*">\s*<p[^>]*>(?<t>[\s\S]*?)<\/p>[\s\S]*?href="(?<u>[^"]+)"/, (g) => ({ titulo: limpiar(g.t), url: absoluta(g.u, 'https://bop.dipucordoba.es') })),
  },
  Valencia: {
    prov: '46', ultimo: 'https://bop.dival.es/bop/',
    leer: (h) => porCabeceras(h, /class="[^"]*\bentidad entidad-[^"]*"[^>]*><div [^>]*>(?<quien>[^<]*)<\/div>/, /aria-label="Anunci en PDF"[^>]*>(?<t>[^<]+)<\/a>/, (g) => ({ titulo: limpiar(g.t), url: 'https://bop.dival.es/bop/' })),
  },
  Valladolid: {
    cerrado: true, prov: '47', ultimo: 'https://bop.sede.diputaciondevalladolid.es/buscarenbop/-/resultado-busqueda/rss/last-bop',
    leer: (x) => [...x.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, i]) => ({ quien: null, titulo: limpiar(limpiar(i.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? '')), url: absoluta(i.match(/<link>([^<]+)/)?.[1] ?? '', 'https://bop.sede.diputaciondevalladolid.es') })),
  },
  Zaragoza: { prov: '50', dia: aragon('BZHT', 'zaragoza'), leer: (t) => deAragon(t) },
  'Santa Cruz de Tenerife': {
    prov: '38', ultimo: 'https://www.bopsantacruzdetenerife.es/bopsc2/main1.php',
    leer: (h) => porCabeceras(h, /<b><i>(?<quien>[^<]*)<\/i><\/b>/, /<br>\s*-\s(?<t>[^<]+)/, (g) => ({ titulo: limpiar(g.t), url: 'https://www.bopsantacruzdetenerife.es/' })),
  },
  // Boletines de comunidades autonomas: `provs` en lugar de `prov`.
  Andalucía: {
    clave: 'AND', provs: ['04', '11', '14', '18', '21', '23', '29', '41'], paginas: ['https://www.juntadeandalucia.es/boja/distribucion/boja.xml'],
    leer: (x) => x.split('<entry>').slice(1).flatMap((e) => {
      const fecha = fechaLarga(e.match(/<title>([^<]*)/)?.[1]);
      return porCabeceras(e, /<p>(?!<strong>)(?<quien>[^<]*)<\/p>/, /<li><a href="(?<u>[^"]+\.html)">(?<t>[\s\S]*?)<\/a>/, (g) => ({ fecha, titulo: limpiar(g.t), url: g.u.replace(/^http:/, 'https:') }));
    }),
  },
  'Castilla y León': {
    clave: 'CYL', provs: ['05', '09', '24', '34', '37', '40', '42', '47', '49'], dia: (f) => `https://bocyl.jcyl.es/boletin.do?fechaBoletin=${dos(f.d)}/${dos(f.m)}/${f.a}`,
    leer: (h) => porCabeceras(h, /<h[56] class="encabezado[56]"[^>]*>(?<quien>[\s\S]*?)<\/h[56]>/, /<p>(?<t>[^<]*)<\/p>\s*<ul class="descargaBoletin">\s*<li><a href='(?<u>[^']+\.pdf)'/, (g) => ({ titulo: limpiar(g.t), url: g.u })),
  },
  Galicia: {
    clave: 'GAL', provs: ['15', '27', '32', '36'], paginas: ['https://www.xunta.gal/diario-oficial-galicia/rss/Sumario_es.rss'],
    leer: (x) => deRss(x, (i) => limpiar(i.match(/<\/br>([\s\S]*?)\]\]>/)?.[1] ?? '') || null),
  },
  Canarias: {
    clave: 'CAN', provs: ['35', '38'], paginas: ['otros_anuncios', 'anuncios'].map((c) => `https://www.gobiernodecanarias.org/boc/feeds/capitulo/${c}.rss`),
    leer: (x) => deRss(x, (i, titulo) => titulo.match(/^(.{3,150}?)\.-\s/)?.[1] ?? null),
  },
  Aragón: {
    clave: 'ARA', provs: ['22', '44', '50'], dia: aragon('BOLE'), leer: (t) => deAragon(t),
  },
  'País Vasco': {
    clave: 'EUS', provs: ['01', '20', '48'], ultimo: 'https://www.euskadi.eus/bopv2/datos/Ultimo.shtml',
    leer: (h) => porCabeceras(h, /<h5 class="BOPVSumarioOrganismo">(?<quien>[\s\S]*?)<\/h5>/, /<p class="BOPVSumarioTitulo"><a href="(?<u>[^"]+)">(?<t>[\s\S]*?)<\/a>/, (g) => ({ titulo: limpiar(g.t), url: absoluta(g.u, 'https://www.euskadi.eus/bopv2/datos/') })),
  },
};
/** Provincias de las que puede hablar un boletin. */
export const provinciasDe = (nombre) => BOLETINES[nombre].provs ?? [BOLETINES[nombre].prov];

/** Fecha del boletin que se ve en la pagina; si no se ve ninguna reciente, la de hoy. */
export function fechaDe(html, ahora = Date.now()) {
  const hoy = new Date(ahora).toISOString().slice(0, 10), t = limpiar(html.slice(0, 400_000).replace(/<(script|style)[\s\S]*?<\/\1>/g, ' '));
  const vistas = [...t.matchAll(/\b(\d{1,2}) (?:de )?(\p{L}+) (?:de |del )?(\d{4})\b/giu)].map((m) => [m[3], MESES.indexOf(m[2].toLowerCase()) + 1, m[1]])
    .concat([...t.matchAll(/\b(\d{1,2})[/-](\d{1,2})[/-](20\d\d)\b/g)].map((m) => [m[3], m[2], m[1]]));
  const buenas = vistas.filter(([, m]) => +m >= 1 && +m <= 12).map(([a, m, d]) => `${a}-${dos(m)}-${dos(d)}`).filter((f) => f <= hoy && Date.parse(f) > ahora - 10 * 86_400_000);
  return buenas.sort().at(-1) ?? hoy;
}

const huella = (s) => { let h = 0xcbf29ce484222325n; for (const c of s) h = BigInt.asUintN(64, (h ^ BigInt(c.codePointAt(0))) * 0x100000001b3n); return h.toString(36); };
const sinAcentos = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
/** Los nombres de personas embargadas van detras de estas palabras: no se guardan. */
const sinPersonas = (s) => s.replace(/[\s,.;:(-]*\b(?:deudor(?:a|es)?|propiedad de|a nombre de|contra|seguid[oa] a|embargad[oa]s? a)\b[\s\S]*$/i, '').trim();
const DE_PUEBLO = /^(?:excmo\.?\s+)?(?:ayuntamiento|ajuntament|ajuntamiento)\s+(?:de\s+la\s+|de\s+|del\s+|d['’]\s*)?/i;

// En los boletines autonomicos el titulo empieza por quien firma y la fecha: lo que importa viene detras.
const asuntoDe = (t) => t.replace(/^.*?\b(?:por (?:el|la|los|las) que(?: se)?|relativ[oa]s? al?|referid[oa]s? al?)\s+/i, '');
const RUIDO_AUTONOMICO = /pagar[eé]s|valores|\bbonos?\b|obligaciones|deuda|energ|el[eé]ctric|autoriza|resultado|resuelv|modific|medicament|farmac|premio|ayudas|subvenci|convenio|\bcursos?\b|estatutos|\bregula|aliment|agroaliment|comercializaci/i;
const PALABRA = String.raw`\p{Lu}[\p{L}'’-]*`;
const LUGAR = String.raw`\s+(${PALABRA}(?:\s+(?:(?:de|del|la|las|los|el|do|da|y|e)\s+)*${PALABRA})*)`;
/** Con varias provincias solo vale el nombre completo y en mayuscula, para no confundir palabras con pueblos. */
function municipioNombrado(texto, municipios, provs) {
  for (const clave of ['(?:[Aa]yuntamiento|[Cc]oncello|[Mm]unicipio|[Mm]unicipal|[Ll]ocalidad|AYUNTAMIENTO)\\s+(?:de|do|da|DE)', '\\b(?:en|sit[oa]s? en)']) {
    for (const [, nombre] of texto.matchAll(new RegExp(clave + LUGAR, 'gu'))) {
      for (let p = nombre.split(/\s+/); p.length; p = p.slice(0, -1)) {
        const cod = municipioExacto(p.join(' '), municipios, provs);
        if (cod) return cod;
      }
    }
  }
  return null;
}

/** Un anuncio del sumario pasa a subasta solo si vende un bien; si no, null. */
export function analizarBoletin({ quien, titulo, url }, nombre, publicada, { municipios, provincias = [] }) {
  const { prov, provs, clave } = BOLETINES[nombre];
  // La Hacienda de Alava vende asi lo que quedo sin pujas: no es una venta ya acabada. Firma con el nombre de su departamento, y repite titulos.
  const foral = nombre === 'Álava' && /^(?:anuncios de )?(?:orden foral|departamento|direcci[oó]n|servicio|diputaci[oó]n foral)/i.test(quien ?? '');
  const asunto = provs ? asuntoDe(titulo).replace(/\bVenta de Baños\b/gi, 'V. de Baños') : foral ? titulo.replace(/\bmediante gesti[oó]n y adjudicaci[oó]n directas?/i, 'directa de bienes embargados') : titulo;
  if (!VENTA.test(asunto) || (NO_VENTA.test(asunto) && !(provs && /venta forzosa/i.test(asunto))) || NO_BIENES.test(asunto) || RUIDO.test(asunto.replace(DESTINO, '')) || (provs && RUIDO_AUTONOMICO.test(asunto)) || YA_LEIDOS.test(quien ?? '')) return null;
  const texto = sinPersonas(asunto);
  if (!VENTA.test(texto)) return null;
  const lugar = quien?.replace(/\s*\([^)]*\)\s*$/, '').replace(DE_PUEBLO, '').trim();
  // "AYUNTAMIENTO DE LEDRADA (SALAMANCA)" o "en la provincia de Salamanca".
  const entreParentesis = sinAcentos((`${quien ?? ''} ${titulo}`.match(/\(([^()]{3,30})\)/g) ?? []).join(' ')), liso = sinAcentos(titulo);
  const dichas = provincias.filter(({ cod: c, nombre: n }) => provs?.includes(c) && n.split('/').map(sinAcentos).some((x) => entreParentesis.includes(x) || liso.includes(`provincia de ${x}`))).map(({ cod: c }) => c);
  const donde = provs ? (dichas.length === 1 ? dichas : provs) : [prov];
  const cod = (lugar ? municipioExacto(lugar, municipios, donde) ?? municipioExacto(quien.replace(/^ayuntamiento de\s+/i, ''), municipios, donde) : null)
    ?? (provs ? municipioNombrado(texto, municipios, donde) : municipioTras(texto, /\b(?:ayuntamiento de|ajuntament de|en|de)\s+/gi, municipios, prov));
  const suProvincia = cod?.slice(0, 2) ?? (donde.length === 1 ? donde[0] : null);
  const conocido = INMUEBLE.test(texto) || /\bterreos?\b|\bpredios?\b|\bvivendas?\b/i.test(texto) || VEHICULO.test(texto) || /mobiliario|maquinaria|material|muebles/i.test(texto);
  const tipo = conocido ? tipoDe(texto) : 'sin_clasificar';
  const pueblo = cod && municipios.find(([c]) => c === cod)[1].split('/')[0].replace(/^(.+), (.+)$/, (_, a, b) => b + (b.endsWith("'") ? '' : ' ') + a);
  // Solo se cambia el nombre si quien anuncia es el propio ayuntamiento.
  const suyo = pueblo && lugar && municipioExacto(lugar, municipios, donde) === cod;
  const bonito = frase(texto), corto = bonito.length > 220 ? `${bonito.slice(0, 219).trimEnd()}…` : bonito;
  return {
    id_oficial: `BOP-${clave ?? prov}-${publicada.slice(0, 4)}-${huella(sinAcentos(`${quien ?? ''} ${titulo}${foral ? ` ${url}` : ''}`))}`, fuente: 'boletines',
    organismo: foral ? 'Diputación Foral de Álava' : (suyo ? null : quien) || (pueblo && (suyo || !provs) ? `Ayuntamiento de ${pueblo}` : `Boletín Oficial de ${nombre}`),
    titulo: corto[0].toUpperCase() + corto.slice(1), publicada, enlace: url,
    lotes: [{
      tipo, descripcion: bonito.slice(0, 1500), cod_provincia: suProvincia, cod_municipio: cod,
      detalles: { ...(tipo === 'vehiculo' ? vehiculoDeTexto(texto) : tipo === 'inmueble' ? inmuebleDeTexto(texto) : {}), boletin: nombre, ...(suProvincia ? { prov_organismo: suProvincia } : {}) },
    }],
  };
}