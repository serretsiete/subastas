// Se abren en el navegador con probar.ps1: http://localhost:8123/pruebas/
// La base de datos es un Postgres real (PGlite) que corre dentro de la pagina.
import { PGlite } from 'https://cdn.jsdelivr.net/npm/@electric-sql/pglite@0.6.4/dist/index.js';
import { anunciosDeSubasta, analizar, fechaMadrid, juzgadoDe, partidoCatalan } from '../lectores/analizar.mjs';
import { agrupar, anioMatricula, leerFicha, leerLista } from '../lectores/analizar_seg_social.mjs';
import { analizarCido } from '../lectores/analizar_cido.mjs';
import { adjudicaciones, analizarPlacsp, leerArchivo, mesesPorLeer, reunir, seguirCanal, vehiculoDeTexto } from '../lectores/analizar_placsp.mjs';
import { leerAduana, leerDecomisos, paginasAduanas, paginasDecomisos } from '../lectores/analizar_estado.mjs';
import { conPrecio, deBanco, enIdealista, porRevisar, ultimoCambio, portalDe, portales } from '../web/js/bancos.js';
import { calendario, coste, impuesto, parecidas, pujaMaxima, riesgos, tablaExcel, tramosJudiciales } from '../web/js/estudio.js';
import { necesitaPasos } from '../web/js/oficial.js';
import * as muestras from './muestras.mjs';
import { boletines } from './boletines.js';
import { rellenar } from './rellenar.js';
import { portales as portalesPublicos } from './portales.js';
import { FILTRO_VACIO, cumple, deposito, distancia, boletinesCaidos, boletinesSinLeer, caminoDe, problemasDeFuentes, salida, semaforo, situacion, usarCoordenadas } from '../web/js/calculos.js';
import { buscarCoche, busquedas, estimarVivienda, usarPrecios } from '../web/js/mercado.js';

const pantalla = document.getElementById('r');
let fallos = 0, total = 0;
const igual = (nombre, real, esperado) => {
  total++;
  const bien = JSON.stringify(real) === JSON.stringify(esperado);
  if (!bien) fallos++;
  pantalla.textContent += `${bien ? 'OK   ' : 'FALLO'} ${nombre}${bien ? '' : `\n      real:     ${JSON.stringify(real)}\n      esperado: ${JSON.stringify(esperado)}`}\n`;
};
const falla = async (nombre, fn) => {
  let error = null;
  try { await fn(); } catch (e) { error = e; }
  igual(nombre, !!error, true);
};
const texto = (u) => fetch(u).then((r) => r.text());

const lugares = { provincias: await (await fetch('../web/datos/provincias.json')).json(), municipios: await (await fetch('../web/datos/municipios.json')).json() };

async function seguridadSocial() {
  const lista = leerLista(muestras.lista);
  igual('Lista: total y fichas', [lista.total, lista.filas.map((f) => f.id)], [21, ['4', '8']]);
  igual('Lista vacía', leerLista(muestras.vacia).total, 0);
  await falla('Página con otro formato: error', () => leerLista('<p>En mantenimiento</p>'));

  const f = (k, tipo) => ({ ...leerFicha(muestras[k]), id: '188', tipo });
  const r = agrupar([f('coche', 'vehiculo'), f('piso', 'inmueble'), f('fuera', 'inmueble'), f('silla', 'pertenencia'), f('mesa', 'pertenencia')], lugares);
  igual('Finca de fuera de Cataluña: se guarda', [r.length, r[2].lotes[0].cod_provincia], [4, '35']);
  const [coche, piso, , lote] = r;
  igual('Vehículo: datos', [coche.titulo, coche.lotes[0].valor_subasta, coche.lotes[0].cod_provincia, coche.celebracion], ['Peugeot 207', 1200.5, '28', '2027-01-20T08:30:00.000Z']);
  const v = coche.lotes[0].detalles;
  igual('Enlace a la ficha exacta', [coche.enlace, necesitaPasos(coche.enlace), necesitaPasos('https://www.boe.es/')], ['https://w6.seg-social.es/subastas/SubaSeControladorInter?opcion=13&EMB_ID=188&opcion2=1&tipoOperacion=0', true, false]);
  igual('Vehículo: detalles', [v.anio, v.anio_estimado, v.kilometros, v.combustible, v.llaves, v.documentacion, v.cargas], [2008, true, 422180, 'Diésel', 'Sí', 'No', 0]);
  igual('No se guarda la persona ni el bastidor', /inventad/i.test(JSON.stringify(r)), false);
  igual('Identificador estable', coche.id_oficial, 'TGSS-280126000001-L1-20270120-2375GDD');
  const d = piso.lotes[0].detalles;
  igual('Inmueble: lugar, parte y cargas', [piso.titulo, piso.lotes[0].cod_municipio, d.parte, d.derecho, d.superficie, d.cargas, d.referencia_catastral, d.direccion],
    ['Vivienda en Barcelona', '08019', '1/2', 'Nuda propiedad', 62, 25520.63, '1316501FS1411N0028DR', 'Calle Andrade 82 5 2']);
  igual('Lote de varios bienes: un precio y la lista', [lote.lotes.length, lote.lotes[0].valor_subasta, lote.lotes[0].tasacion, lote.lotes[0].detalles.bienes.map((b) => b.nombre)], [1, 300, 300, ['Silla skay', 'Mesa 70*70']]);
  igual('Año por matrícula', ['2762CMS', '4096JTR', 'C6526BVR', '0000AAA'].map(anioMatricula), [2003, 2016, null, null]);

  const hoy = Date.parse('2026-12-22');
  const cido = (a) => analizarCido({ id: '1', attributes: { institucioDesenvolupat: 'Ajuntament de la Selva del Camp', maxDataPublicacioDocument: '2026-12-16', urlCido: 'https://cido.diba.cat/contractacio/1', ...a } }, lugares, hoy);
  const terreno = cido({ titol: 'Alienació de la parcel·la B8.1', dataFinalitzacio: '2026-12-31', horaFinalitzacio: '23:55', importIvaExclos: 146615.4 });
  igual('CIDO: terreno municipal', [terreno.id_oficial, terreno.fin, terreno.lotes[0].cod_municipio, terreno.lotes[0].valor_subasta, terreno.lotes[0].detalles.subtipo], ['CIDO-1', '2026-12-31T22:55:00.000Z', '43145', 146615.4, 'terreno']);
  igual('CIDO: vehículo sin plazo pero reciente', cido({ titol: "Subhasta d'un vehicle Fiat 500", importIvaExclos: 0 }).lotes[0].tipo, 'vehiculo');
  igual('CIDO: anuncio parado hace meses, se ignora', cido({ titol: "Subhasta d'un bé moble", maxDataPublicacioDocument: '2025-01-09' }), null);
  igual('CIDO: alquileres y compras, se ignoran', [cido({ titol: "Arrendament d'un magatzem" }), cido({ titol: "Adquisició d'un bé immoble" }), cido({ titol: 'Alienació de fusta' })], [null, null, null]);
}

function preciosPasados() {
  const lote = (n, salida) => `<cac:ProcurementProjectLot><cbc:ID schemeName="ID_LOTE">${n}</cbc:ID><cac:ProcurementProject><cbc:Name>Plaza de garaje ${n}</cbc:Name><cac:BudgetAmount><cbc:TaxExclusiveAmount currencyID="EUR">${salida}</cbc:TaxExclusiveAmount></cac:BudgetAmount></cac:ProcurementProject></cac:ProcurementProjectLot>`;
  const fin = (n, cod, importe) => `<cac:TenderResult><cbc:ResultCode>${cod}</cbc:ResultCode><cbc:Description>Se adjudica a PERSONA INVENTADA</cbc:Description><cbc:AwardDate>2026-11-09</cbc:AwardDate><cbc:ReceivedTenderQuantity>3</cbc:ReceivedTenderQuantity><cac:WinningParty><cac:PartyName><cbc:Name>PERSONA INVENTADA</cbc:Name></cac:PartyName></cac:WinningParty><cac:AwardedTenderedProject><cbc:ProcurementProjectLotID>${n}</cbc:ProcurementProjectLotID><cac:LegalMonetaryTotal><cbc:TaxExclusiveAmount currencyID="EUR">${importe}</cbc:TaxExclusiveAmount></cac:LegalMonetaryTotal></cac:AwardedTenderedProject></cac:TenderResult>`;
  const base = muestras.entradaPlacsp({ id: 90, titulo: 'Enajenación de garajes', lotes: lote(1, 1000) + lote(2, 1000) + lote(3, 1000) }).replace(/(ContractFolderStatusCode[^>]*>)PUB/, '$1RES');
  const rs = adjudicaciones(base + fin(1, 9, 1500) + fin(2, 3, 0) + fin(3, 9, 5), lugares);
  igual('Adjudicaciones: vendida, sin comprador e importe disparatado', rs.map((x) => [x.id, x.estado, x.tipo, x.salida, x.importe, x.ofertas, x.fecha]), [['PLACSP-90-1', 'vendida', 'inmueble', 1000, 1500, 3, '2026-11-09'], ['PLACSP-90-2', 'desierta', 'inmueble', 1000, null, 3, '2026-11-09']]);
  igual('Adjudicaciones: nunca quien compra', /INVENTADA/.test(JSON.stringify(rs)), false);
  igual('Adjudicaciones: una venta abierta no cuenta', adjudicaciones(muestras.entradaPlacsp({ id: 90, titulo: 'Enajenación de garajes', lotes: lote(1, 1000) }) + fin(1, 9, 1500), lugares), []);
  const v = (importe, cod_provincia, clase = 'garaje') => ({ clase, cod_provincia, cod_municipio: null, estado: importe ? 'vendida' : 'desierta', salida: 100, importe, ofertas: 2, fecha: '2026-11-09' });
  const xs = [v(100, '25'), v(110, '25'), v(120, '25'), v(200, '08'), v(300, '08'), v(null, '08'), v(500, '25', 'nave')];
  const r = (op, min) => { const x = parecidas(xs, op, min); return x && [x.ambito, x.vendidas, x.desiertas, x.subida, x.suficiente]; };
  igual('Parecidas: provincia si hay bastantes; si no, España', [r({ clase: 'garaje', provincia: '25' }, 3), r({ clase: 'garaje', provincia: '25' }), r({ clase: 'nave' }), r({ clase: 'local' })], [['provincia', 3, 0, 10, true], ['espana', 5, 1, 20, true], ['espana', 1, 0, 400, false], null]);
  const piso = (precios, extra = {}) => ({ creada: '2026-11-01T10:00:00Z', lotes: [{ valor_subasta: precios.at(-1)?.valor ?? null, detalles: { precios, ...extra } }] });
  const uno = conPrecio([], 100000, '2026-11-01'), dos = conPrecio(uno, 95000, '2026-12-01');
  igual('Bancos: bajada, mismo precio y corrección del mismo día', [ultimoCambio(piso(dos)), conPrecio(dos, 95000, '2026-12-10').length, conPrecio(dos, 100000, '2026-12-01')], [{ euros: -5000, por: -5, fecha: '2026-12-01' }, 2, [{ fecha: '2026-11-01', valor: 100000 }]]);
  igual('Bancos: por revisar a los catorce días', [porRevisar(piso(dos), Date.parse('2026-12-10')), porRevisar(piso(dos), Date.parse('2026-12-20')), porRevisar(piso(dos, { revisado: '2026-12-19' }), Date.parse('2026-12-20')), porRevisar(piso(dos, { vendido: true }), Date.parse('2027-02-01'))], [false, true, false, false]);
}

async function todaEspana() {
  const ahora = Date.parse('2026-12-22'), leer = (x, op = {}) => analizarPlacsp(muestras.entradaPlacsp(x), lugares, { ahora, ...op });
  const a = leerArchivo(muestras.archivoPlacsp);
  igual('Archivo: entradas y anuladas', [a.entradas.length, a.anuladas], [1, ['99']]);
  igual('Marcas pegadas al modelo', ['vehículo MercedesBenz 5980BWY', 'vehículo Toyota_LandCruiser 9440-DCN'].map((t) => { const d = vehiculoDeTexto(t); return [d.marca, d.modelo, d.matricula]; }), [['Mercedes Benz', undefined, '5980BWY'], ['Toyota', 'Land Cruiser', '9440DCN']]);
  igual('Meses: al empezar, los dos', mesesPorLeer(null, Date.parse('2027-01-20')), ['202612', '202701']);
  igual('Meses: ya al día, solo el actual', mesesPorLeer(Date.parse('2027-01-19'), Date.parse('2027-01-20')), ['202701']);
  const v = (dia, estado) => `<id>x/7</id><updated>2026-12-${dia}T10:00:00Z</updated><x:ContractFolderStatusCode>${estado}</x:ContractFolderStatusCode><title>Enajenación de un vehículo</title>`;
  const canal = (dia, sigue) => `<feed>${sigue ? `<link href="https://otro.es/x/${sigue}" rel="next"/>` : ''}<entry><id>x/${dia}</id><updated>2026-12-${dia}T10:00:00Z</updated></entry></feed>`;
  const hojas = { 'a.atom': canal(22, 'b.atom'), 'b.atom': canal(18, 'c.atom'), 'c.atom': canal(13, 'd.atom'), 'd.atom': canal(10) };
  const sigue = async (dia) => { const r = reunir({ provincias: [], municipios: [] }), x = await seguirCanal('a.atom', Date.parse(`2026-12-${dia}T19:00:00Z`), r, async (f) => hojas[f]); return [x.n, x.enlazado, new Date(r.nueva).getUTCDate()]; };
  igual('Canal en directo: hasta enlazar con el paquete del mes', [await sigue(14), await sigue('05')], [[3, true, 22], [4, false, 22]]);
  const junta = (...e) => { const r = reunir({ provincias: [], municipios: [] }); r.sumar({ entradas: e, anuladas: [], nueva: null }); return r.abiertas().length; };
  igual('Vale la versión más nueva de cada anuncio', [junta(v('10', 'PUB')), junta(v('12', 'RES'), v('10', 'PUB')), junta(v('10', 'RES'), v('12', 'PUB')), junta(v('10', 'PUB'), v('12', 'ANUL'))], [1, 0, 1, 0]);
  await falla('Archivo con otro formato: error', () => leerArchivo('<html></html>'));
  const s = leer({ id: 77, titulo: 'Subasta de un vehículo 4x4 y una furgoneta', lotes: muestras.lotesPlacsp });
  igual('Ayuntamiento: identificador, cierre y enlace exacto', [s.id_oficial, s.fin, s.enlace], ['PLACSP-77', '2027-01-15T13:00:00.000Z', 'https://contrataciondelestado.es/wps/poc?uri=deeplink:detalle_licitacion&idEvl=abc%3D']);
  igual('Ayuntamiento: un lote por vehículo', s.lotes.map((l) => [l.valor_subasta, l.cod_municipio, l.detalles.marca, l.detalles.modelo, l.detalles.matricula, l.detalles.anio ?? null, l.detalles.kilometros ?? null]),
    [[820, '38031', 'Renault', 'Express 1.4', 'TF-2035-AU', null, null], [1040, '38031', 'Nissan', 'Patrol GR', '6236GSJ', 2009, 120500]]);
  igual('Ayuntamiento: no se guarda el bastidor', /INVENTADO/.test(JSON.stringify(s)), false);
  igual('Ayuntamiento: sin lotes, el anuncio entero', leer({ titulo: 'Enajenación de 43 vehículos abandonados' }).lotes.map((l) => l.valor_subasta), [7850]);
  igual('No son ventas de bienes, o ya no están abiertas', [
    { titulo: 'Suministro de un vehículo para la policía', tipo: 1 }, { titulo: 'Servicio de subasta de vehículos abandonados', tipo: 2 }, { titulo: 'Concesión demanial para recarga de vehículos y venta de energía' },
    { titulo: 'Enajenación de aprovechamiento de madera' }, { titulo: 'Subasta de la caza en la finca municipal' }, { titulo: 'Subasta de una finca', tipo: 1 }, { titulo: 'Subasta de un vehículo', estado: 'RES' }, { titulo: 'Subasta de un vehículo', fin: '2026-12-01' },
    { titulo: 'Servicio de venta de entradas', tipo: 8 }].map((x) => leer(x)), Array(9).fill(null));
  igual('Ayuntamiento: ventas con contrato privado', leer({ titulo: 'Enajenación de bien patrimonial', tipo: 8 }).lotes.map((l) => l.tipo), ['inmueble']);
  const clase = (titulo) => { const [l] = leer({ titulo }).lotes; return [l.tipo, l.detalles.superficie ?? null]; };
  igual('Ayuntamiento: inmuebles y otros bienes', ['Enajenación de una parcela de 1.250,50 m2', 'Subasta de vivienda con garaje para vehículos', 'Venta de maquinaria en desuso'].map(clase), [['inmueble', 1250.5], ['inmueble', null], ['pertenencia', null]]);
  igual('Autonómicas: las catalanas ya llegan por CIDO', [leer({ titulo: 'Subhasta de vehicles', zona: 'ES511' }, { agregada: true }), leer({ titulo: 'Subasta de vehículos', zona: 'ES618' }, { agregada: true }).id_oficial], [null, 'PLACSP-A1']);
  igual('Vehículo en una frase', vehiculoDeTexto('Turismo Seat León matrícula 1234 BCD'), { marca: 'Seat', modelo: 'León', matricula: '1234BCD', anio: 2000, anio_estimado: true });

  const [d, ...mas] = leerDecomisos(muestras.decomisos, lugares, ahora);
  igual('Decomisos: solo los abiertos, con su enlace', [mas.length, d.titulo, d.lotes[0].cod_municipio, d.inicio, d.fin, d.enlace], [0, 'Vehículos decomisados en Segovia', '40194', '2026-12-26T23:00:00.000Z', '2027-01-10T11:00:00.000Z', 'https://www.escrapalia.com/es/evento/vehiculo-ubicado-en-segovia-202611231044427600']);
  const [b] = leerDecomisos(muestras.barcos, lugares, ahora);
  igual('Decomisos: barco con la fecha detrás', [b.titulo, b.fin, b.lotes[0].detalles.subtipo], ['Embarcación pesquera “El Vilerda”', '2026-12-23T11:00:00.000Z', 'barco']);
  igual('Decomisos: páginas que se leen', paginasDecomisos('<a href="../proximas/a(1)/home.htm">Subasta 7/2026 (Veh&iacute;culos)</a><a href="../proximas/b/home.htm">Subasta 9/2026 (relojes)</a><a href="../proximas/c/home.htm">Subasta 1/2020 (Veh&iacute;culos)</a>', 'https://pnsd.sanidad.gob.es/x/proximas/home.htm', ahora).map((p) => p.url), ['https://pnsd.sanidad.gob.es/x/proximas/a(1)/home.htm']);
  const p = { url: 'https://sede.agenciatributaria.gob.es/Sede/x/otras-subastas/subasta-1-2027.html', titulo: 'Subasta nº 1/2027 de Andalucía' };
  const ad = leerAduana(muestras.aduana, p, lugares, ahora);
  igual('Aduanas: fecha, provincia y documentos', [ad.id_oficial, ad.celebracion, ad.lotes[0].cod_provincia, ad.lotes[0].tipo, ad.lotes[0].detalles.documentos.map((x) => x.nombre)], ['ADUANA-subasta-1-2027', '2027-03-18T09:00:00.000Z', '29', 'vehiculo', ['Fotos de los lotes', 'Lista de lotes']]);
  igual('Aduanas: las pasadas se ignoran', leerAduana(muestras.aduana, p, lugares, Date.parse('2027-04-01')), null);
  igual('Aduanas: páginas que se leen', paginasAduanas('<a href="/Sede/otras-subastas/a.html">Subasta 1/2026</a><a href="/Sede/otras-subastas/b.html">Subasta 1/2023</a>', 'https://sede.agenciatributaria.gob.es/', ahora).length, 1);
}

async function calculos() {
  usarCoordenadas(await (await fetch('../web/datos/coordenadas.json')).json());
  const km = (cod_municipio, cod_provincia = cod_municipio?.slice(0, 2)) => distancia({ cod_municipio, cod_provincia });
  igual('Distancia: el propio pueblo', km('25053'), { km: 0, aprox: false });
  igual('Distancia: Lleida cerca, Barcelona lejos', [km('25120').km < 15, km('08019').km > 120, km('08019').km < 150], [true, true, true]);
  igual('Distancia: solo provincia, hasta la capital', km(null, '08'), { km: km('08019').km, aprox: true });
  igual('Distancia: sin ubicación', km(null, null), null);
  const l = (extra = {}, detalles = {}) => ({ valor_subasta: 1000, puja_minima: null, deposito: null, cod_provincia: '25', cod_municipio: null, detalles, ...extra });
  const ss = { fuente: 'seg_social', id_oficial: 'TGSS-1' }, boe = { fuente: 'boe_api', id_oficial: 'BOE-B-1' }, portal = { fuente: 'manual', id_oficial: 'SUB-JA-2026-1' };
  igual('Seguridad Social: salida 75 % y depósito 25 %', [salida(ss, l()).valor, deposito(ss, l()).valor], [750, 250]);
  igual('Manda lo que diga el anuncio', [salida(ss, l({ puja_minima: 900 })).valor, deposito(ss, l({ deposito: 60 })).valor], [900, 60]);
  igual('BOE: sale por el tipo y no se inventa el depósito', [salida(boe, l()).valor, deposito(boe, l())], [1000, null]);
  igual('Portal: depósito 5 % y sin puja mínima', [salida(portal, l()), deposito({ ...portal, id_oficial: 'SUB-AT-2026-1' }, l()).valor], [null, 50]);
  igual('Sin precio publicado', [salida(ss, l({ valor_subasta: null })), deposito(ss, l({ valor_subasta: null }))], [null, null]);
  const pasa = (f, detalles, extra) => cumple(ss, l(extra, detalles), { ...FILTRO_VACIO, ...f }, () => 'Cataluña');
  igual('Filtro: cumple, no cumple y falta el dato', [{ kilometros: 90000 }, { kilometros: 200000 }, {}].map((d) => pasa({ km: '100000' }, d)), [true, false, null]);
  igual('Filtro: si un dato no cumple, que falte otro no lo salva', pasa({ km: '100000', anio: '2015' }, { anio: 2010 }), false);
  igual('Filtro: el precio es el de salida', [pasa({ max: '800' }), pasa({ max: '700' }), pasa({ dep: '200' })], [true, false, false]);
  igual('Filtro: municipio de otra provincia', [pasa({ muni: '25120' }), pasa({ muni: '08019' })], [null, false]);
}

async function mercado() {
  usarPrecios({ fecha: '2026-11', provincias: { 25: 1000 }, municipios: { 25120: 1500 } });
  const v = (cod_municipio, detalles) => estimarVivienda({ cod_provincia: '25', cod_municipio, detalles }, 'vivienda')?.valor ?? null;
  igual('Vivienda: municipio, provincia y mitad', [v('25120', { superficie: 100 }), v('25053', { superficie: 100 }), v('25120', { superficie: 100, parte: '1/2' })], [150000, 100000, 75000]);
  igual('Vivienda: sin superficie o sin la propiedad, no se inventa', [v('25120', {}), v('25120', { superficie: 100, derecho: 'Nuda propiedad' })], [null, null]);
  const tabla = await (await fetch('../web/datos/hacienda.json')).json();
  const c = (marca, modelo, anio) => buscarCoche(tabla, { detalles: { marca, modelo, anio } }, 2026);
  const kuga = c('Ford', 'Kuga', 2023), golf = c('Volkswagen', 'Golf 1.4', 2009);
  igual('Coche: el nuevo vale más que el viejo', [kuga.alto >= kuga.bajo, kuga.bajo > golf.alto, golf.bajo > 500], [true, true, true]);
  igual('Coche: modelo desconocido o sin año', [c('Ford', 'Inventado', 2020), c('Ford', 'Kuga', null)], [null, null]);
  const url = busquedas({ titulo: '' }, { tipo: 'inmueble', detalles: {} }, 'vivienda', 'Terrassa', 'Barcelona', 80)[0][1];
  igual('Búsqueda de Idealista ya filtrada', url, 'https://www.idealista.com/venta-viviendas/terrassa-barcelona/con-metros-cuadrados-mas-de_60,metros-cuadrados-menos-de_100/');
}

async function lector() {
  const leer = async (id, titulo, departamento = 'MINISTERIO') => analizar({ id, titulo, departamento, fecha: '2026-12-21', html: await texto(`${id}.html`) }, lugares);

  const aeat = await leer('BOE-B-2026-41677', 'U.R. SUBASTAS CATALUÑA');
  igual('AEAT: identificador, organismo y tipo', [aeat.id_oficial, aeat.organismo, aeat.lotes[0].tipo], ['SUB-AT-2026-26R0886001411', 'Agencia Tributaria · CATALUÑA', 'sin_clasificar']);

  const bcn = await leer('BOE-B-2026-41859', 'Resolución de la Tesorería General de la Seguridad Social por la que se anuncia primera subasta pública para la enajenación de inmuebles de su propiedad en la provincia de Barcelona, localidad Barcelona.');
  igual('Barcelona: precios y depósitos por lote', bcn.lotes.map((l) => [l.tipo, l.cod_municipio, l.valor_subasta, l.deposito]), [['inmueble', '08019', 400832, 20041.6], ['inmueble', '08019', 908412, 45420.6]]);
  igual('Barcelona: plazo y acto en hora de Madrid', [bcn.fin, bcn.celebracion], ['2027-02-05T13:00:00.000Z', '2027-02-18T09:30:00.000Z']);
  igual('Barcelona: referencia catastral', bcn.lotes[1].detalles.referencia_catastral, '3053910DF3835C0001UZ');
  igual('Superficie: total sí, parcial no', bcn.lotes.map((l) => l.detalles.superficie ?? null), [null, 1110.7]);
  igual('No se guarda el nombre de quien firma', /Firmante/.test(JSON.stringify(bcn)), false);

  const bilbao = 'Resolución de la Tesorería General de la Seguridad Social de Bizkaia por la que se anuncia la segunda Subasta Pública para la enajenación de un inmueble de su propiedad en Bilbao (Bizkaia).';
  igual('Inmueble fuera de Cataluña: se guarda', (await leer('BOE-B-2026-41860', bilbao)).lotes.map((l) => [l.tipo, l.cod_provincia]), [['inmueble', '48']]);
  const html = (c) => `<div id="textoxslt"><p class="parrafo">${c}</p><!-- #textoxslt -->`;
  const furgo = analizar({ id: 'X', titulo: 'Anuncio de subasta de vehículos en Bilbao (Bizkaia)', departamento: 'D', fecha: '2026-12-21', html: html('Furgoneta. Tipo de salida: 2.100,50 euros.') }, lugares);
  igual('Vehículo fuera de Cataluña: se guarda', [furgo.lotes[0].tipo, furgo.lotes[0].cod_municipio, furgo.lotes[0].valor_subasta], ['vehiculo', '48020', 2100.5]);
  igual('Juzgados catalanes, con su nombre', ['ARENYS MAR', "HOSPITALET DE LLOBREGAT (L')", 'SEU D URGELL (LA)', 'BISBAL', 'VILANOVA I LA GELTRU', 'MURCIA', 'CERVERA DE PISUERGA'].map(partidoCatalan),
    ['Arenys de Mar', "L'Hospitalet de Llobregat", "La Seu d'Urgell", "La Bisbal d'Empordà", 'Vilanova i la Geltrú', null, null]);
  igual('Juzgados de España, con su provincia', ['LAS PALMAS DE GRAN CANARIA', 'EJIDO(EL)', 'CORUÑA (A)', 'BISBAL', 'ALICANTE/ALACANT', 'JEREZ DE LA FRONTERA', 'OASIS DEL SUR', 'JUZGADO DE PRIMERA INSTANCIA Nº 9 DE VITORIA-GASTEIZ'].map((t) => { const x = juzgadoDe(t, lugares.municipios); return [x.organismo, x.prov]; }),
    [['Juzgado de Las Palmas de Gran Canaria', '35'], ['Juzgado del Ejido', '04'], ['Juzgado de A Coruña', '15'], ["Juzgado de La Bisbal d'Empordà", '17'], ['Juzgado de Alicante', '03'], ['Juzgado de Jerez de la Frontera', '11'], ['Juzgado de Oasis del Sur', null], ['Juzgado de Vitoria-Gasteiz', '01']]);
  const delJuzgado = (c) => analizar({ id: 'Y', titulo: 'VENDRELL (EL)', departamento: 'T', juzgado: true, fecha: '2026-12-21', html: html(c) }, lugares);
  const ja = delJuzgado('Anuncio de subasta judicial. Dirección electrónica: https://subastas.boe.es/ds.php?id=SUB-JA-2026-270041');
  igual('Subasta judicial: número, enlace y juzgado', [ja.id_oficial, ja.enlace, ja.organismo, ja.lotes[0].tipo, ja.lotes[0].detalles.prov_organismo, ja.lotes[0].cod_provincia ?? null], ['SUB-JA-2026-270041', 'https://subastas.boe.es/ds.php?id=SUB-JA-2026-270041', 'Juzgado del Vendrell', 'sin_clasificar', '43', null]);
  igual('Otros anuncios del juzgado: se ignoran', delJuzgado('Edicto de un concurso de acreedores.'), null);
  igual('Sumario: todos los juzgados', anunciosDeSubasta({ data: { sumario: { diario: { seccion: { codigo: '4', departamento: { nombre: 'T', item: [{ identificador: 'C', titulo: 'LLEIDA' }, { identificador: 'D', titulo: 'MADRID' }] } } } } } }).map((a) => a.id), ['C', 'D']);
  const estado = (c) => analizar({ id: 'BOE-B-1', titulo: 'Anuncio de la Delegación Especial de Economía y Hacienda de la Comunidad Valenciana-Valencia, en relación con el expediente de venta de un inmueble patrimonial de la Administración General del Estado', departamento: 'MINISTERIO DE HACIENDA', fecha: '2026-11-30', html: html(c) }, lugares);
  const olivar = estado('Se ha iniciado expediente de adjudicación directa, dado el interés mostrado por Dña Persona Inventada, para la enajenación del inmueble. Dicho bien se corresponde con la siguiente finca del término municipal de Buñol: finca clasificada como suelo no urbanizable, de carácter rústico, con cultivo de olivar secano, con una extensión superficial según Catastro en vigor de 2.164 m²., referencia catastral 46079A016005060000MH, encontrándose actualmente ocupado por un tercero. Se hace público que la tasación a precio alzado de venta como cuerpo cierto de dicho inmueble patrimonial es de 910 euros. Deberá manifestarlo desde el día de publicación de este anuncio hasta el día veinticinco de enero de dos mil veintisiete, con un depósito por importe de 45,50 euros.');
  igual('Venta directa del Estado: precio, plazo y lugar', [olivar.titulo, olivar.fin, olivar.lotes[0].cod_municipio, olivar.lotes[0].valor_subasta, olivar.lotes[0].deposito, olivar.lotes[0].detalles.superficie], ['Venta directa a precio fijo: finca rústica de 2164 m² en Buñol', '2027-01-25T22:59:00.000Z', '46077', 910, 45.5, 2164]);
  igual('Venta directa del Estado: sin nombres de personas', /Inventada/.test(JSON.stringify(olivar)), false);
  igual('Venta directa del Estado: plazo en cifras', estado('Desde hoy hasta el día 12 de enero de 2027.').fin, '2027-01-12T22:59:00.000Z');
  igual('Sumario: ventas del Estado que no dicen «subasta»', anunciosDeSubasta({ data: { sumario: { diario: { seccion: { codigo: '5B', departamento: { nombre: 'H', item: [
    { identificador: 'V', titulo: 'Anuncio en relación con el expediente de venta de un inmueble patrimonial de la Administración General del Estado' }, { identificador: 'N', titulo: 'Anuncio de la Comunidad de Regantes Venta la Chulapa' },
    { identificador: 'M', titulo: 'Acuerdo de la Delegación de Economía y Hacienda de Melilla de incoación del procedimiento de enajenación directa de una finca titularidad del Patrimonio del Estado.' }, { identificador: 'G', titulo: 'Anuncio de la Secretaría General Técnica, para la enajenación de ganado equino, no apto para el servicio' },
    { identificador: 'P', titulo: 'Licitación del expediente de: Enajenación del aprovechamiento de pastos en el paraje' }] } } } } } }).map((a) => a.id), ['V', 'M', 'G']);
  const de5B = (nombre, ...titulos) => anunciosDeSubasta({ data: { sumario: { diario: { seccion: { codigo: '5B', departamento: { nombre, item: titulos.map((titulo, i) => ({ identificador: `E${i}`, titulo })) } } } } } }).map((a) => [a.id, !!a.entidad]);
  igual('Sumario: agencias y diputaciones que solo ponen su nombre', [de5B('COMUNIDAD AUTÓNOMA DE CANARIAS', 'AGENCIA TRIBUTARIA CANARIA', 'Anuncio de la Consejería sobre un parque eólico', 'Resolución por la que se convoca subasta de fincas'), de5B('MINISTERIO DE HACIENDA', 'U.R. SUBASTAS MURCIA', 'TRIBUNAL')], [[['E0', true], ['E2', false]], [['E0', false]]]);
  const entidad = (titulo, id, departamento = 'ADMINISTRACIÓN LOCAL') => { const s = analizar({ id: 'E', titulo, departamento, entidad: true, fecha: '2026-12-21', html: html(id ? `Anuncio de subasta administrativa. Dirección electrónica: https://subastas.boe.es/ds.php?id=${id}` : 'Anuncio de otra cosa.') }, lugares); return s && [s.organismo, s.id_oficial, s.lotes[0].tipo, s.lotes[0].detalles]; };
  igual('Subasta de una agencia, diputación o ayuntamiento', [
    entidad('AGENCIA TRIBUTARIA CANARIA', 'SUB-RC-2026-3800100126020'), entidad('AYUNTAMIENTO DE SEVILLA LA NUEVA', 'SUB-RC-2026-2860900128609'), entidad('AYUNTAMIENTO DE LAUDIO - LLODIO', 'SUB-GA-2026-0140000110380'),
    entidad('CONSELL COMARCAL DE LA SELVA', 'SUB-RC-2026-1743000101016'), entidad('SUMA GESTIÓN TRIBUTARIA. DIPUTACIÓN DE ALICANTE', 'SUB-RC-2026-0026I20250102'), entidad('SUBDIRECCIÓN GENERAL DE RECAUDACIÓN. DIRECCIÓN GENERAL DE TRIBUTOS', 'SUB-RC-2026-28010001S2601', 'COMUNIDAD DE MADRID'), entidad('DIPUTACIÓN PROVINCIAL DE A CORUÑA', 'SUB-RC-2026-0083000090035'),
  ], [
    ['Agencia Tributaria Canaria', 'SUB-RC-2026-3800100126020', 'sin_clasificar', { ccaa_organismo: 'Canarias' }], ['Ayuntamiento de Sevilla la Nueva', 'SUB-RC-2026-2860900128609', 'sin_clasificar', { prov_organismo: '28' }], ['Ayuntamiento de Laudio - Llodio', 'SUB-GA-2026-0140000110380', 'sin_clasificar', { prov_organismo: '01' }],
    ['Consell Comarcal de la Selva', 'SUB-RC-2026-1743000101016', 'sin_clasificar', { prov_organismo: '17' }], ['Suma Gestión Tributaria. Diputación de Alicante', 'SUB-RC-2026-0026I20250102', 'sin_clasificar', { prov_organismo: '03' }], ['Subdirección General de Recaudación. Dirección General de Tributos · Comunidad de Madrid', 'SUB-RC-2026-28010001S2601', 'sin_clasificar', { prov_organismo: '28' }], ['Diputación Provincial de A Coruña', 'SUB-RC-2026-0083000090035', 'sin_clasificar', { prov_organismo: '15' }],
  ]);
  igual('Otros anuncios de un ayuntamiento: se ignoran', entidad('AYUNTAMIENTO DE MADRID', null), null);
  igual('Hora de verano',fechaMadrid(2027, 7, 1, 14, 0), '2027-07-01T12:00:00.000Z');
  igual('Sumario: objeto único y sección correcta', anunciosDeSubasta({ data: { sumario: { diario: { seccion: [
    { codigo: '3', departamento: { nombre: 'T', item: { identificador: 'A', titulo: 'Subastas de Letras del Tesoro' } } },
    { codigo: '5B', departamento: { nombre: 'H', epigrafe: { item: { identificador: 'B', titulo: 'U.R. SUBASTAS MURCIA' } } } }] } } } }).map((a) => a.id), ['B']);
}

async function base() {
  const db = new PGlite();
  // Lo minimo que Supabase ya trae de serie.
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create table auth.users (id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated, service_role;
    insert into auth.users values ('00000000-0000-0000-0000-000000000001', 'yo@x.es'), ('00000000-0000-0000-0000-000000000002', 'otro@x.es');`);
  await db.exec(await texto('../supabase/01_esquema.sql'));
  await db.exec(await texto('../supabase/04_fotos.sql'));
  await db.exec(await texto('../supabase/05_mas_fuentes.sql'));
  await db.exec(await texto('../supabase/06_mercado.sql'));
  await db.exec(await texto('../supabase/07_vehiculos_espana.sql'));
  await db.exec(await texto('../supabase/08_estudio.sql'));
  await falla('El estudio solo admite un objeto', () => db.exec(`insert into public.seguimiento (subasta_id, plan) select id, '[]'::jsonb from public.subastas limit 1; select 1 / count(*) from public.subastas`));
  await db.exec(`insert into public.usuarios_permitidos values ('00000000-0000-0000-0000-000000000001')`);
  const como = (rol, uid = '') => db.exec(`reset role; set test.uid = '${uid}'; set role ${rol};`);
  const uno = async (q, p) => Object.values((await db.query(q, p)).rows[0] ?? {})[0];
  const en = (d) => new Date(Date.now() + d * 86_400_000).toISOString();
  const alta = (id, extra = {}) => ({ id_oficial: id, fuente: 'boe_api', titulo: id, lotes: [{ tipo: 'inmueble' }, { tipo: 'vehiculo' }], ...extra });
  const importar = (p) => uno('select public.importar_subasta($1)', [p]);

  await como('service_role');
  igual('Importar una nueva', await importar(alta('vieja', { fin: en(-31) })), true);
  igual('Importar repetida no duplica', await importar(alta('vieja')), false);
  await importar(alta('reciente', { fin: en(-10) }));
  await importar(alta('futura', { fin: en(5) }));
  await importar(alta('acto posterior', { fin: en(-31), celebracion: en(-5) }));
  await importar(alta('suspendida', { fin: en(-60), estado: 'suspendida' }));
  await importar(alta('cancelada', { fin: en(-60), estado: 'cancelada' }));
  await importar(alta('sin fecha antigua', { publicada: en(-100).slice(0, 10) }));
  await importar(alta('sin fecha favorita', { publicada: en(-100).slice(0, 10) }));
  await falla('Sin lotes se rechaza entera', () => importar(alta('rota', { lotes: [] })));
  await falla('Dato inválido se rechaza entero', () => importar(alta('rota', { lotes: [{ tipo: 'nave' }] })));
  await db.exec(`insert into public.ejecuciones (fuente) values ('boe_api')`);

  const YO = '00000000-0000-0000-0000-000000000001', OTRO = '00000000-0000-0000-0000-000000000002';
  await como('authenticated', YO);
  igual('El propietario ve las 8', +(await uno('select count(*) from public.subastas')), 8);
  await db.exec(`insert into public.seguimiento (subasta_id, favorita, nota) select id, true, 'x' from public.subastas where id_oficial in ('vieja', 'sin fecha favorita')`);
  const idFutura = await uno(`select id from public.subastas where id_oficial = 'futura'`);
  await db.query('select public.guardar_subasta($1, $2)', [alta('futura', { titulo: 'Cambiada', fin: en(5), lotes: [{ tipo: 'vehiculo', valor_subasta: 100 }] }), idFutura]);
  igual('Editar cambia título y lotes', (await db.query('select titulo, (select count(*)::int from public.lotes where subasta_id = s.id) n from public.subastas s where id = $1', [idFutura])).rows[0], { titulo: 'Cambiada', n: 1 });
  igual('El propietario ve las cargas', +(await uno('select count(*) from public.ejecuciones')), 1);
  await db.exec(`insert into public.fotos (subasta_id, datos) select id, 'data:image/jpeg;base64,AAAA' from public.subastas where id_oficial in ('vieja', 'futura')`);
  await falla('Una foto que no es imagen se rechaza', () => db.exec(`insert into public.fotos (subasta_id, datos) select id, 'https://x.es/a.jpg' from public.subastas limit 1`));
  await falla('La web no puede ejecutar la limpieza', () => db.query('select public.mantenimiento()'));

  await como('authenticated', OTRO);
  igual('Otro usuario no ve nada', +(await uno('select count(*) from public.subastas')), 0);
  igual('Otro usuario no ve las fotos', +(await uno('select count(*) from public.fotos')), 0);
  await falla('Otro usuario no puede guardar', () => db.query('select public.guardar_subasta($1)', [alta('intruso')]));
  await falla('Otro usuario no puede darse acceso', () => db.exec(`insert into public.usuarios_permitidos values ('${OTRO}')`));
  await como('anon');
  await falla('Sin login no se puede leer', () => db.query('select * from public.subastas'));

  // Seguridad Social y CIDO se ponen al dia solas en cada lectura.
  const ss = (id, { precio = 100, ...extra } = {}) => ({ ...alta(id, { celebracion: en(20), ...extra }), fuente: 'seg_social', lotes: [{ tipo: 'vehiculo', valor_subasta: precio }] });
  const ver = async (id) => (await db.query('select titulo, estado, editada, (select sum(valor_subasta)::int from public.lotes where subasta_id = s.id) precio from public.subastas s where id_oficial = $1', [id])).rows[0];
  await como('service_role');
  for (const id of ['A', 'B', 'C']) await importar(ss(id));
  await como('authenticated', YO);
  await db.query('select public.guardar_subasta($1, (select id from public.subastas where id_oficial = $2))', [ss('B', { titulo: 'Mía' }), 'B']);
  await db.exec(`update public.subastas set descartada = true where id_oficial = 'A'`);
  await falla('La web no puede retirar subastas', () => db.query(`select public.retirar_ausentes('seg_social', '{A}')`));
  await como('service_role');
  igual('Releer no duplica', await importar(ss('A', { precio: 80 })), false);
  await importar(ss('B', { precio: 80 }));
  igual('Releer pone al día el precio', await ver('A'), { titulo: 'A', estado: 'activa', editada: false, precio: 80 });
  igual('Una descartada sigue descartada', await uno(`select descartada from public.subastas where id_oficial = 'A'`), true);
  igual('Lo que corriges tú no se toca', await ver('B'), { titulo: 'Mía', estado: 'activa', editada: true, precio: 100 });
  await importar(alta('futura', { titulo: 'Otra' }));
  igual('El BOE nunca pisa lo guardado', (await ver('futura')).titulo, 'Cambiada');
  await falla('Una lista vacía no retira nada', () => db.query(`select public.retirar_ausentes('seg_social', '{}')`));
  igual('Se retira solo la que desaparece', [await uno(`select public.retirar_ausentes('seg_social', '{A}')`), (await ver('C')).estado, (await ver('B')).estado, (await ver('futura')).estado], [1, 'cancelada', 'activa', 'activa']);
  await importar(ss('C'));
  igual('Si vuelve a salir, se reactiva', (await ver('C')).estado, 'activa');

  await db.exec(`update public.subastas set enlace = 'https://w6.seg-social.es/subastas/SubaSeControladorInter?opcion=3&avanzada=0' where id_oficial = 'B'`);
  await importar(ss('B', { enlace: 'https://w6.seg-social.es/exacto' }));
  igual('El enlace general se cambia por el exacto sin tocar lo corregido', [await uno(`select enlace from public.subastas where id_oficial = 'B'`), (await ver('B')).titulo], ['https://w6.seg-social.es/exacto', 'Mía']);
  for (const id of ['PLACSP-1', 'PLACSP-2']) await importar({ ...ss(id), fuente: 'placsp' });
  igual('Anulada por el ayuntamiento', [await uno(`select public.cancelar_subastas('{PLACSP-1}')`), (await ver('PLACSP-1')).estado, (await ver('PLACSP-2')).estado], [1, 'cancelada', 'activa']);
  await db.exec(`insert into public.ejecuciones (fuente, hasta) values ('placsp', now())`);
  igual('El lector sabe por dónde iba', !!(await uno(`select hasta from public.ejecuciones where fuente = 'placsp' and hasta is not null`)), true);
  await como('authenticated', YO);
  await falla('La web no puede cancelar en bloque', () => db.query(`select public.cancelar_subastas('{PLACSP-2}')`));

  await db.exec(`reset role; delete from public.subastas where id_oficial in ('A', 'B', 'C', 'PLACSP-1', 'PLACSP-2')`);
  igual('La limpieza borra 2', await uno('select public.mantenimiento()'), 2);
  igual('Quedan las que tocan', (await db.query('select id_oficial from public.subastas order by 1')).rows.map((r) => r.id_oficial).sort(), ['acto posterior', 'cancelada', 'futura', 'reciente', 'sin fecha favorita', 'suspendida']);
  igual('No quedan lotes ni notas sueltos', [+(await uno('select count(*) from public.lotes')), +(await uno('select count(*) from public.seguimiento'))], [11, 1]);
  igual('Las fotos se borran con su subasta', +(await uno('select count(*) from public.fotos')), 1);
  igual('La reciente pasa a finalizada', await uno(`select estado from public.subastas where id_oficial = 'reciente'`), 'finalizada');

  // Panel. Vault y la extension http son de Supabase: aqui se imitan, y GitHub contesta lo que se le diga.
  await db.exec(`create schema extensions; create schema vault;
    create table vault.secrets (name text, decrypted_secret text); create view vault.decrypted_secrets as select * from vault.secrets;
    create type extensions.http_header as (field varchar, value varchar);
    create type extensions.http_request as (method varchar, uri varchar, headers extensions.http_header[], content_type varchar, content varchar);
    create function extensions.http_header(f varchar, v varchar) returns extensions.http_header language sql as 'select row($1, $2)::extensions.http_header';
    create table public.github (estado int, cuerpo text, permiso text); insert into public.github values (204);
    create function extensions.http(r extensions.http_request) returns table (status int) language plpgsql as $$ begin
      update public.github set cuerpo = r.content, permiso = (r.headers[1]).value; return query select estado from public.github; end $$;`);
  await db.exec((await texto('../supabase/09_panel.sql')).replace(/create extension.*;/, ''));
  await db.exec(await texto('../supabase/10_boletines.sql'));
  const pedir = (f) => uno('select public.sincronizar($1)', [f]);
  await como('authenticated', OTRO);
  await falla('Panel: otro usuario no puede sincronizar', () => pedir('cido'));
  await como('anon');
  await falla('Panel: sin login no se puede sincronizar', () => pedir('cido'));
  await como('authenticated', YO);
  igual('Panel: sin permiso guardado lo dice', [await uno('select public.sincronizacion_lista()'), await pedir('cido')], [false, 'sin_conectar']);
  await db.exec(`reset role; insert into vault.secrets values ('github_lecturas', 'ficticio ')`);
  await como('authenticated', YO);
  await falla('Panel: fuente desconocida', () => pedir('otra'));
  await falla('Panel: la web no puede leer el permiso', () => db.query('select * from vault.secrets'));
  igual('Panel: pide una y no la repite', [await uno('select public.sincronizacion_lista()'), await pedir('cido'), await pedir('cido'), +(await uno('select count(*) from public.peticiones'))], [true, 'pedida', 'en_marcha', 1]);
  await db.exec('reset role');
  igual('Panel: lo que recibe GitHub', [JSON.parse(await uno('select cuerpo from public.github')), await uno('select permiso from public.github')], [{ ref: 'main', inputs: { fuente: 'cido' } }, 'Bearer ficticio']);
  await db.exec('update public.github set estado = 401');
  await como('authenticated', YO);
  igual('Panel: permiso caducado', await pedir('aduanas'), 'sin_permiso');
  await db.exec('reset role; update public.github set estado = 204');
  await como('authenticated', YO);
  igual('Panel: todas a la vez', [await pedir('todas'), +(await uno('select count(*) from public.peticiones'))], ['pedida', 14]);

  // El BOE solo da el numero: otro organismo lo completa. Lo corregido a mano no se pisa.
  await db.exec('reset role');
  await como('service_role');
  const boe = (id) => ({ id_oficial: id, fuente: 'boe_api', titulo: id, lotes: [{ tipo: 'sin_clasificar' }] }), cac = (id) => ({ id_oficial: id, fuente: 'caceres', titulo: 'Casa', lotes: [{ tipo: 'inmueble', valor_subasta: 7 }] });
  for (const x of [boe('SUB-1'), cac('SUB-1'), boe('SUB-1'), boe('SUB-2')]) await importar(x);
  await db.exec(`update public.subastas set editada = true where id_oficial = 'SUB-2'`);
  await importar(cac('SUB-2'));
  igual('Otro organismo completa lo que el BOE no dice', [(await ver('SUB-1')).titulo, (await ver('SUB-1')).precio, (await ver('SUB-2')).titulo], ['Casa', 7, 'SUB-2']);
  await importar(cac('CAC-1'));
  igual('Portales nuevos: se retira lo que desaparece', [await uno(`select public.retirar_ausentes('caceres', '{SUB-1}')`), (await ver('CAC-1')).estado], [1, 'cancelada']);

  // Numeros de lote del anuncio y precios que no van hacia atras.
  await db.exec('reset role');
  await db.exec(await texto('../supabase/11_adjudicaciones.sql'));
  await db.exec(await texto('../supabase/12_lotes_e_historial.sql'));
  await como('service_role');
  await importar(alta('numerada', { lotes: [{ numero: 2, tipo: 'inmueble' }, { numero: 5, tipo: 'vehiculo' }] }));
  await importar(alta('sin numerar'));
  const numeros = async (id) => (await db.query('select l.numero from public.lotes l join public.subastas s on s.id = l.subasta_id where s.id_oficial = $1 order by 1', [id])).rows.map((r) => r.numero);
  igual('Los lotes conservan su número', [await numeros('numerada'), await numeros('sin numerar')], [[2, 5], [1, 2]]);
  const guardarVenta = (importe, version) => db.query('select public.guardar_adjudicaciones($1)', [JSON.stringify([{ id: 'V-1', estado: 'vendida', tipo: 'inmueble', salida: 100, importe, fecha: en(-20).slice(0, 10), version }])]);
  const importe = async () => { await db.exec('reset role'); const n = +(await uno(`select importe from public.adjudicaciones where id = 'V-1'`)); await como('service_role'); return n; };
  await guardarVenta(200, en(-5));
  await guardarVenta(150, en(-15));
  const trasVieja = await importe();
  await guardarVenta(250, en(-1));
  igual('Un archivo viejo no pisa un resultado nuevo', [trasVieja, await importe()], [200, 250]);
  for (let i = 0; i < 2; i++) await db.query(`select public.apuntar_mes('a', '202611')`);
  igual('Meses leídos: se apuntan una vez', +(await uno('select count(*) from public.meses_leidos')), 1);
  await como('authenticated', YO);
  await falla('La web no puede apuntar meses', () => db.query(`select public.apuntar_mes('a', '202610')`));

  // Subastas del portal sin fecha: solo se borran si se ha comprobado que terminaron, a los 54 dias del anuncio.
  await db.exec('reset role; delete from public.subastas');
  await como('service_role');
  const hace = (d) => en(-d).slice(0, 10), portal = (id, d, extra) => importar({ ...boe(id), publicada: hace(d), ...extra });
  await portal('SUB-JA-95', 95); // de antes de este cambio: se recalcula y no se borra
  await db.exec('reset role');
  await db.exec(await texto('../supabase/15_terminadas.sql'));
  await como('service_role');
  for (const d of [42, 55]) await portal(`SUB-JA-${d}`, d, { estado: 'finalizada' });
  await portal('SUB-JA-FAV', 60);
  await portal('SUB-JA-REP', 60);
  await portal('SUB-JA-REP', 3); // el BOE la vuelve a anunciar
  await portal('SUB-JA-CON', 60, { fin: en(4) });
  await portal('SUB-JA-SUS', 60, { estado: 'suspendida' });
  await portal('BOP-1', 60);
  await db.exec(`reset role; insert into public.seguimiento (subasta_id, favorita) select id, true from public.subastas where id_oficial = 'SUB-JA-FAV'`);
  igual('Sin fecha: solo se borra la comprobada que terminó hace más de 30 días', [await uno('select public.mantenimiento()'), (await db.query('select id_oficial, estado from public.subastas order by 1')).rows.map((r) => `${r.id_oficial} ${r.estado}`).sort()],
    [1, ['BOP-1 activa', 'SUB-JA-42 finalizada', 'SUB-JA-95 activa', 'SUB-JA-CON activa', 'SUB-JA-FAV activa', 'SUB-JA-REP activa', 'SUB-JA-SUS suspendida']]);
  await falla('La web sigue sin poder ejecutar la limpieza', async () => { await como('authenticated', YO); await db.query('select public.mantenimiento()'); });
}

async function avisos() {
  const hace = (h, fuente, errores = 0) => ({ fuente, errores, momento: new Date(Date.now() - h * 3_600_000).toISOString() });
  igual('Avisa de la fuente parada', problemasDeFuentes([hace(1, 'cido'), hace(60, 'placsp'), hace(72, 'placsp')]), [{ fuente: 'placsp', dias: 2 }]);
  igual('Un fallo suelto no avisa, dos seguidos s\u00ed', problemasDeFuentes([hace(1, 'a', 1), hace(9, 'a'), hace(9, 'b', 2), hace(1, 'b', 1)]), [{ fuente: 'b', dias: 0 }]);
  igual('Boletines que no contestan', boletinesCaidos('Teruel: fetch failed (X)\nBOP-1: malo\nJaén: HTTP 403').map(([n]) => n), ['Teruel', 'Jaén']);
  const lec = (h, errores, leidas = 9) => ({ fuente: 'boletines', momento: new Date(Date.now() - h * 3_600_000).toISOString(), errores, leidas }), sinLeer = (...xs) => boletinesSinLeer(xs).map(([n]) => n);
  igual('Un fallo suelto de un boletín no lo pone en rojo; dos días fallando, sí', [sinLeer(lec(1, 'Soria: x'), lec(9, null)), sinLeer(lec(1, 'Soria: x'), lec(9, 'Soria: x')), sinLeer(lec(1, 'Soria: x'), lec(60, null)), sinLeer(lec(1, 'Soria: x'), lec(9, null, 0)), sinLeer()], [[], ['Soria'], ['Soria'], ['Soria'], []]);
  const camino = (via, xs = [], bien = true) => { const c = caminoDe(via, xs, () => bien, () => 'X'); return `${c.color}: ${c.texto}`; }, de = (organismo, fuente, cod_provincia) => ({ organismo, fuente, lotes: [{ cod_provincia }] });
  const bad = { provs: ['06'] }, adif = { es: /\badif\b/ };
  igual('Panel: el boletín que no se lee, según lo que llega de su provincia', [camino(bad, [de('Ayuntamiento de Mérida', 'placsp', '06')]), camino(bad, [de('Ayuntamiento de Jaca', 'placsp', '22')]), camino(bad, [de('Juzgado de Mérida', 'boe_api', '06')])], ['naranja: Llega en parte', 'rojo: No llega', 'rojo: No llega']);
  igual('Panel: el organismo que no se lee solo va en verde si llega solo', [camino(adif, [de('ADIF - Presidencia', 'placsp')]), camino(adif, [de('ADIF', 'placsp')], false), camino(adif, [de('ADIF', 'boe_alertas')]), camino(adif), camino({ portal: true })], ['verde: Llega', 'naranja: Llega, con retraso', 'naranja: Con las alertas', 'rojo: No llega', 'naranja: Con las alertas']);
  const portal = (alertas, bien = true) => { const c = caminoDe({ portal: true }, [], () => bien, () => 'X', alertas); return `${c.color}: ${c.texto}`; };
  igual('Panel: los del portal del BOE, según las alertas conectadas', [portal({ completas: true }), portal({ completas: false }), portal({ completas: true }, false), portal(null)], ['verde: Llega', 'naranja: Llega en parte', 'naranja: Llega, con retraso', 'naranja: Con las alertas']);
  const enBoe = { boe: true, es: /tributaria canaria/ };
  igual('Panel: el organismo que anuncia en el BOE', [camino(enBoe), camino(enBoe, [], false), camino({ provs: ['34'], boe: true }), camino({ provs: ['34'], boe: true }, [de('Diputación Provincial de Palencia', 'boe_api', '34')])], ['verde: Llega', 'naranja: Llega, con retraso', 'naranja: Llega en parte', 'naranja: Llega en parte']);
  igual('Panel: lo que llega solo en parte', camino({ es: /junta de extremadura/, parte: 'x' }), 'naranja: Llega en parte');
  igual('Panel: el organismo que publica en un boletín que se lee', [camino({ boletin: 'boletín de Álava', es: /foral de alava/ }), camino({ boletin: 'boletín de Álava', es: /foral de alava/ }, [], false)], ['verde: Llega', 'naranja: Llega, con retraso']);
  const pasado = caminoDe(bad, [], () => true, () => 'X', null, { '06': 3 });
  igual('Panel: un boletín sin ventas abiertas, pero que llegaron antes', [pasado.color, /llegaron 3/.test(pasado.detalle), caminoDe(bad, [], () => true, () => 'X', null, { 10: 3 }).color], ['naranja', true, 'rojo']);
  igual('Una fuente que ya no se lee no avisa', problemasDeFuentes([hace(1, 'caceres', 1), hace(9, 'caceres', 1), hace(99, 'bizkaia', 1)]), []);
  igual('Panel: CIDO trae los boletines catalanes', [camino({ por: 'cido', entero: true }), camino({ por: 'cido', entero: true }, [], false)], ['verde: Llega', 'naranja: Llega, con retraso']);
  igual('Sin errores no hay boletines caidos', boletinesCaidos(null), []);
  igual('Que falle algun boletin no avisa', problemasDeFuentes([1, 9].map((h) => ({ ...hace(h, 'boletines', 1), leidas: 50 }))), []);
  const luz = (es, pedida) => { const x = semaforo(es, 'a', pedida); return `${x.color}: ${x.texto}`; }, h = (n) => new Date(Date.now() - n * 3_600_000).toISOString();
  const e = (n, leidas = 5, errores = null) => ({ fuente: 'a', momento: h(n), leidas, errores });
  igual('Semáforo de cada fuente', [luz([e(1)]), luz([e(27), e(40)]), luz([]), luz([e(1, 5, 'x'), e(9)]), luz([e(1, 0, 'x'), e(9)]), luz([e(1, 5, 'x'), e(9, 5, 'x')]), luz([e(72)])],
    ['verde: Al día', 'naranja: Pendiente de leer', 'naranja: Sin leer todavía', 'naranja: Leída a medias', 'rojo: No funciona', 'rojo: No funciona', 'rojo: Parada, 3 días sin leerse']);
  igual('Semáforo al sincronizar', [luz([e(3)], h(0.1)), luz([e(0.05)], h(0.1)), luz([e(3)], h(2))], ['naranja: Sincronizando', 'verde: Al día', 'rojo: Se pidió y no ha respondido']);
  igual('Sin lecturas no hay avisos',problemasDeFuentes([]), []);
  usarCoordenadas({ '25120': [41.6, 0.6], '25053': [41.7, 0.6] });
  igual('Mapa: municipio exacto, capital o nada', [situacion({ cod_municipio: '25053', cod_provincia: '25' }), situacion({ cod_provincia: '25' }), situacion({})], [{ cod: '25053', lat: 41.7, lon: 0.6, aprox: false }, { cod: '25120', lat: 41.6, lon: 0.6, aprox: true }, null]);
}

async function bancos() {
  igual('Idealista solo bancos, con precio y metros', enIdealista({ clase: 'vivienda', max: '150000', m2: '60' }, 'Balaguer', 'Lleida'), 'https://www.idealista.com/venta-viviendas/balaguer-lleida/con-precio-hasta_150000,metros-cuadrados-mas-de_60,de-bancos/?ordenado-por=precios-asc');
  igual('Provincia entera y garajes sin metros', enIdealista({ clase: 'garaje', max: '', m2: '60' }, undefined, 'Lleida'), 'https://www.idealista.com/venta-garajes/lleida-provincia/con-de-bancos/?ordenado-por=precios-asc');
  igual('Solvia y Anticipa, solo a su portada', portales({ clase: 'vivienda' }, 'Lleida').filter(([n]) => ['Solvia', 'Anticipa'].includes(n)).map((x) => new URL(x[2]).pathname), ['/', '/']);
  igual('Reconoce el portal por el enlace', ['https://www.solvia.es/es/x', 'https://digloservicer.com/a', 'https://www.otro.es/1', 'nada'].map(portalDe), ['Solvia', 'Diglo (Santander)', 'otro.es', null]);
  igual('Distingue los guardados de banco', ['BANCO-1', 'SUB-AT-1', undefined].map((id_oficial) => deBanco({ id_oficial })), [true, false, false]);
}

async function estudio() {
  igual('Impuesto de Cataluña por tramos', [100_000, 700_000, 1_000_000].map((x) => Math.round(impuesto(x, true))), [10_000, 71_000, 105_000]);
  igual('Impuesto de vehículos y tipo a mano', [impuesto(10_000, false), impuesto(100_000, true, 5)], [500, 5000]);
  igual('Coste total, con valor de referencia mayor', coste(50_000, { vr: 80_000, reforma: 10_000, otros: 1000 }, true).total, 69_000);
  const p = { venta: 120_000, margen: 20, reforma: 12_000 };
  igual('Puja máxima: deja justo el margen', [pujaMaxima(p, true), coste(pujaMaxima(p, true), p, true).total <= 100_000], [80_000, true]);
  igual('Puja máxima sin valor o sin salida', [pujaMaxima({ margen: 20 }, true), pujaMaxima({ venta: 10_000, reforma: 50_000 }, true)], [null, 0]);
  const ja = { id_oficial: 'SUB-JA-2026-1' }, piso = { tipo: 'inmueble', valor_subasta: 100_000 };
  igual('Tramos solo en judiciales de inmuebles', [tramosJudiciales(ja, piso).map((x) => Math.round(x[1])), tramosJudiciales({ id_oficial: 'SUB-AT-1' }, piso)], [[70_000, 50_000, 40_000], null]);
  igual('Depósito judicial: 20 %, 10 % y mínimo', [deposito(ja, piso).valor, deposito(ja, { ...piso, tipo: 'vehiculo' }).valor, deposito(ja, { ...piso, valor_subasta: 2000 }).valor], [20_000, 10_000, 1000]);
  const r = (l, m, b) => Object.fromEntries(riesgos(l, m, b).map((x) => [x.k, x.estado]));
  igual('Riesgos ya sabidos por el anuncio', [r({ tipo: 'inmueble', detalles: { cargas: 0, parte: '1/2' } }).cargas, r({ tipo: 'inmueble', detalles: { parte: '1/2' } }).completa, r({ tipo: 'inmueble', detalles: { cargas: 0 } }, { cargas: 'mal' }).cargas, 'cesion' in r({ tipo: 'inmueble' }, {}, true)], ['bien', 'mal', 'mal', true]);
  const ics = calendario({ id: 1, titulo: 'Piso, en Lleida', fin: '2027-01-10T17:00:00Z', enlace: 'https://x.es' }, new Date('2026-12-22T00:00:00Z'));
  igual('Calendario', [ics.includes('DTEND:20270110T170000Z'), ics.includes('Piso\\, en Lleida'), ics.split('\r\n').every((x) => new TextEncoder().encode(x).length <= 75)], [true, true, true]);
  const acto = calendario({ id: 1, titulo: 'Coche', fin: null, celebracion: '2027-03-17T09:15:00Z' });
  igual('Calendario: el acto presencial empieza a su hora', ['DTSTART:20270317T091500Z', 'DTEND:20270317T101500Z', 'SUMMARY:Acto de subasta: Coche'].map((x) => acto.includes(x)), [true, true, true]);
  igual('Depósito judicial: sin clasificar no se calcula', deposito(ja, { ...piso, tipo: 'sin_clasificar' }), null);
  igual('Excel: decimales con coma y sin fórmulas', tablaExcel([['=1+1', 2.5, 'a"b']]), '\uFEFF"\'=1+1";2,5;"a""b"');
}

for (const [nombre, fn] of [['Rellenar', () => rellenar(igual, lugares)], ['Números y riesgos', estudio], ['Inmuebles de bancos', bancos], ['Lector del BOE', lector], ['Seguridad Social y CIDO', seguridadSocial], ['Toda España', todaEspana], ['Precios de adjudicación y de bancos', preciosPasados], ['Portales públicos', () => portalesPublicos(igual, falla, lugares)], ['Boletines provinciales', () => boletines(igual, lugares)], ['Distancia, precios y filtros', calculos], ['Precio de mercado', mercado], ['Mapa y avisos', avisos], ['Base de datos', base]]) {
  pantalla.textContent += `\n${nombre}\n`;
  try { await fn(); } catch (e) { fallos++; pantalla.textContent += `ERROR ${e.message}\n${e.stack}\n`; }
}
pantalla.textContent += `\nFIN: ${total - fallos} de ${total} correctas, ${fallos} fallos.`;
