// Pruebas de «Rellenar». Los textos son inventados, con el formato de los correos de alerta y de la ficha del portal.
import { cantidad, combinar, leerTexto, loteDeTexto, provinciaProbable, municipioDe, superficieDe } from '../web/js/rellenar.js';
import { leerCorreo, textoDeCorreo } from '../lectores/analizar_correos.mjs';
import { faltanBusquedas, programaDeGoogle } from '../web/js/correos.js';
import { quizaTerminada } from '../web/js/calculos.js';

const una = (id, desc, lotes = '') => `1. SUBASTA: ${id}${lotes} Estado: Celebrándose\n[Fecha prevista de finalización: 11/01/2027 a las 18:00]\nDescripción: ${desc}\nVer subasta: ${id}${lotes}\n`;
const correo = (busqueda, ...xs) => `Resultados del día 22/12/2026 :\nMi búsqueda "${busqueda}" (Subastas): ${xs.length} resultados\n${xs.join('')}`;
const FICHA = `Portal de Subastas\nSubasta SUB-JA-2026-900001\nIdentificador\tSUB-JA-2026-900001
Tipo de subasta\tJUDICIAL EN VIA DE APREMIO\nCuenta expediente\t1234 0000 05 0001 26
Fecha de inicio\t22-12-2026 18:00:00 CET (ISO: 2026-12-22T18:00:00+01:00)\nFecha de conclusión\t11-01-2027 18:00:00 CET (ISO: 2027-01-11T18:00:00+01:00)
Cantidad reclamada\t99.000,00 €\nLotes\tSin lotes\nValor subasta\t120.500,50 €\nTasación\t130.000,00 €\nPuja mínima\tSin puja mínima\nImporte del depósito\t6.025,03 €`;
const AUTORIDAD = '\nIdentificador\tSUB-JA-2026-900001\nCódigo\t2512042001\nDescripción\tJUZGADO DE PRUEBA DE LLEIDA\nDirección\tCALLE DEL JUZGADO 1\nTeléfono\t973000000';
const BIEN = '\nBien 1 - Inmueble (Vivienda)\nDescripción\tPISO SEGUNDO. Linda: derecha, con Fulano de Tal.\nReferencia catastral\t1234567CG0113S0001AB\nDirección\tCALLE MAYOR 3\nCódigo Postal\t25001\nLocalidad\tLLEIDA\nProvincia\tLleida\nSituación posesoria\tNo consta\nVisitable\tNo\nCargas\t1.000,00 €';

export function rellenar(igual, { municipios, provincias }) {
  const lugares = { municipios, provincias };
  igual('rellenar: números con letras', ['ochenta y dos', 'veintitres mil seiscientos treinta y nueve', 'mil', '1.234,5', '87.5'].map(cantidad), [82, 23639, 1000, 1234.5, 87.5]);
  igual('rellenar: superficie construida y no la del solar', superficieDe('CASA; superficie solar, ochenta y dos metros cuadrados; tiene una superficie total construida de ciento ocho metros, diez decímetros cuadrados', 'vivienda'), 108.1);
  igual('rellenar: con varias plantas no se inventa', superficieDe('superficie construída de sesenta y cuatro metros; superficie construída de setenta y cinco metros', 'vivienda'), null);
  igual('rellenar: la terraza no cuenta', superficieDe('superficie útil de setenta metros, contando con una terraza de superficie aproximada cinco metros', 'vivienda'), 70);
  igual('rellenar: municipios', [['CL GIRONA 1. 43202 REUS (TARRAGONA)', '43'], ['CL/ X. 08718 CABRERA DANOIA (BARCELONA)', '08'], ['sito en Pradell de la Teixeta, calle de Dalt', '43'], ['situada en Santa Agnès, término municipal de La Roca del Vallès', '08'], ['Plaza X 6 4ºC Sabadell', '08'], ['calle Barcelona, 4', '08'], ['Registro de la Propiedad de Lloret de Mar -1', '17'], ['08718 CABRERA DIGUALADA (BARCELONA)', '08']]
    .map(([t, p]) => municipioDe(t, p, municipios)), ['43123', '08028', '43115', '08181', '08187', null, null, null]);
  const coches = leerTexto(correo('Vehiculos Espana', una('SUB-AT-2026-1A', 'TURISMO NACIONAL/IMPORTAC 0000KCC KIA SPORTAGE'), una('SUB-JV-2026-2', 'Subasta con varios lotes. Lote 1: DESCRIPCION COMPLETA DEL LOTE: vehículo marca FIAT, modelo FIAT 500, matrícula 0000HKV y bastidor nº ZFA31200000000000. Lote 2: INMUEBLE', '(2 lotes)')), lugares).lista;
  igual('rellenar: correo con vehículos', coches.map((s) => [s.id, s.fin, s.lotes.map((l) => [l.tipo, l.detalles.marca, l.detalles.modelo, l.detalles.anio].filter(Boolean))]), [['SUB-AT-2026-1A', '2027-01-11T17:00:00.000Z', [['vehiculo', 'Kia', 'Sportage', 2017]]], ['SUB-JV-2026-2', '2027-01-11T17:00:00.000Z', [['vehiculo', 'Fiat', '500', 2012], ['inmueble']]]]);
  const html = (n, filas) => `<html><head><title>Mis búsquedas</title></head><body><h2 style='x'>Suscripción de </h2><h3>\r\n   Mi búsqueda "Otros bienes Espa&ntilde;a" (Subastas): ${n} resultado\r\n</h3><ol>${filas}</ol></body></html>`;
  const fila = `<li><dl><dt>SUBASTA:</dt>\r\n<dd style='m'>SUB-NN-2026-1(2 lotes)</dd><dt>Estado:</dt><dd>Celebrándose [Fecha prevista de finalización: 11/01/2027 a las 18:00]</dd><dt>Descripción:</dt><dd>Subasta con varios lotes. Lote 1: Reloj &amp; anillo Lote 2: Vehículo marca KIA, modelo RIO </dd><dt>Ver subasta:</dt><dd><a href='https://x.es/?a=1&acc=l'>SUB-NN-2026-1(2 lotes)</a></dd></dl></li>`;
  const c1 = leerCorreo(html(1, fila), lugares);
  igual('correos: una alerta tal como llega', [c1.busquedas, c1.lista.map((s) => [s.id, s.fin, s.estado, s.lotes.map((l) => [l.numero, l.tipo, l.descripcion])])], [['Otros bienes España'], [['SUB-NN-2026-1', '2027-01-11T17:00:00.000Z', 'activa', [[1, 'pertenencia', 'Reloj & anillo'], [2, 'vehiculo', 'Vehículo marca KIA, modelo RIO']]]]]);
  const falla = (h) => { try { return leerCorreo(h, lugares).lista.length; } catch { return 'error'; } };
  igual('correos: sin resultados vale; con otro formato, avisa', [falla(html(0, '')), falla(html(3, 'nada')), falla('<p>Hola</p>'), textoDeCorreo('a&oacute;&#241;&lt;b&gt;')], [0, 'error', 'error', 'aóñ<b>']);
  igual('correos: qué alertas faltan para toda España', [faltanBusquedas(['Vehiculos Espana', 'Inmuebles Lleida', 'Otros bienes Barcelona']), faltanBusquedas(['Vehículos España', 'Inmuebles España']), faltanBusquedas(['Vehículos España', 'Inmuebles España', 'Otros bienes España'])], [['Inmuebles', 'Otros bienes'], ['Otros bienes'], []]);
  // El programa de Google, con un correo y una web simulados.
  const mandados = [], props = {}, relojes = [], ahora = Date.now(), mensaje = (id, h, de) => ({ getId: () => id, getDate: () => new Date(ahora - h * 3_600_000), getFrom: () => de, getBody: () => 'Suscripción de yo.mismo@correo.es Mi búsqueda' });
  const mios = [mensaje('b', 5, 'Portal <no-responder@boe.es>'), mensaje('a', 30, 'no-responder@boe.es'), mensaje('x', 4, 'boe.es <malo@otro.com>')];
  const google = new Function('GmailApp', 'UrlFetchApp', 'PropertiesService', 'ScriptApp', 'console', `${programaDeGoogle('https://web', 'pub', 'cla')}; return { conectar, enviar };`)(
    { search: (q, i) => (i ? [] : [{ getMessages: () => mios }]) },
    { fetch: (u, o) => { const p = JSON.parse(o.payload); mandados.push([u, o.headers.apikey, p.p_clave, p.p_correos.map((c) => c.id), p.p_correos.some((c) => /@/.test(c.texto))]); return { getResponseCode: () => 200, getContentText: () => String(p.p_correos.length) }; } },
    { getScriptProperties: () => ({ getProperty: (k) => props[k] ?? null, setProperty: (k, v) => { props[k] = v; }, deleteProperty: (k) => { delete props[k]; } }) },
    { getProjectTriggers: () => [...relojes], deleteTrigger: (t) => relojes.splice(relojes.indexOf(t), 1), newTrigger: (f) => ({ timeBased: () => ({ everyHours: (h) => ({ create: () => relojes.push(`${f} ${h}`) }) }) }) }, { log() {} });
  google.conectar(); google.conectar();
  mios.length = 0; google.enviar();
  igual('correos: el programa de Google', [mandados[0], mandados.at(-1)[3], relojes], [['https://web/rest/v1/rpc/recibir_correos', 'pub', 'cla', ['a', 'b'], false], [], ['enviar 1']]);
  igual('rellenar: sin bastidor', /ZFA/.test(coches[1].lotes[0].descripcion), false);
  const [piso] = leerTexto(correo('Inmuebles Lleida', una('SUB-JA-2026-3', 'URBANA: mitad indivisa de VIVIENDA sita en Juneda, calle Pinell. LINDA: con Don Fulano')), lugares).lista;
  igual('rellenar: correo con un piso', [piso.lotes[0].cod_municipio, piso.lotes[0].detalles, piso.lotes[0].descripcion.includes('Fulano')], ['25119', { subtipo: 'vivienda', parte: '1/2' }, false]);
  const probable = (id_oficial, organismo, prov_organismo, descripcion, mas = {}) => provinciaProbable({ id_oficial, organismo }, { tipo: 'inmueble', descripcion, detalles: { prov_organismo }, ...mas }, { municipios });
  igual('rellenar: provincia probable', [
    probable('SUB-JA-2026-1', 'Juzgado de Baena', '14', 'URBANA. VIVIENDA'),
    probable('SUB-JA-2026-1', 'Juzgado de Majadahonda', '28', 'FINCA REGISTRAL N º 2063 DEL REGISTRO DE LA PROPIEDAD DE CEBREROS INSCRITA AL TOMO 459'),
    probable('SUB-JA-2026-1', 'Juzgado de Torrevieja', '03', 'inscrita en el Registro de la Propiedad Nº 2 DE TORREVIEJA al tomo 3142'),
    probable('SUB-JA-2026-1', 'Juzgado de Oasis del Sur', undefined, 'inscrita en el Registro de la Propiedad de Adeje, al Tomo 1555'),
    probable('SUB-AT-2026-1', 'Agencia Tributaria · MADRID', '28', 'SEMANA Nº 13 VIVIENDA EN ROQUETAS DE MAR ALMERÍA'),
    probable('SUB-AT-2026-1', 'Agencia Tributaria · MADRID', '28', 'VIVIENDA'),
    probable('SUB-JA-2026-1', 'Juzgado de Baena', '14', 'x', { cod_provincia: '08' }),
    probable('SUB-JA-2026-1', 'Juzgado de Madrid', '28', 'Local. CRU: 08168000900828.'),
    probable('SUB-RC-2026-1', 'Organismo Autónomo de Gestión Tributaria del Ayuntamiento de Málaga', undefined, 'TRASTERO'),
    probable('SUB-JA-2026-1', 'Juzgado de Donostia-san Sebastian', undefined, 'Vivienda'),
    probable('SUB-RC-2026-1', 'Ayuntamiento de Torrent', undefined, 'Parcela'),
  ], ['14', '05', '03', '38', '04', null, null, '08', '29', '20', null]);
  const dia = Date.parse('2026-12-23T12:00:00Z'), vieja = (publicada, mas = {}) => quizaTerminada({ id_oficial: 'SUB-JA-2026-1', publicada, ...mas }, dia);
  igual('probablemente terminadas', [vieja('2026-11-28'), vieja('2026-12-05'), vieja('2026-11-23', { fin: '2027-01-05' }), vieja('2026-11-23', { id_oficial: 'BOE-B-1' }), vieja(null)], [true, false, false, false, false]);
  const guardada = { id_oficial: 'SUB-JA-2026-3', fuente: 'boe_api', titulo: 'Subasta judicial SUB-JA-2026-3', organismo: 'Juzgado de Lleida', estado: 'activa', publicada: '2026-12-22', enlace: 'https://x', lotes: [{ numero: 1, tipo: 'sin_clasificar', detalles: { prov_organismo: '25' } }] };
  const junta = combinar(guardada, piso, municipios);
  igual('rellenar: completa la que ya estaba', [junta.titulo, junta.organismo, junta.enlace, junta.lotes[0].detalles.prov_organismo], ['Vivienda en Juneda', 'Juzgado de Lleida', 'https://x', '25']);
  igual('rellenar: una alerta no pisa lo corregido', combinar({ ...guardada, titulo: 'Mi piso', lotes: [{ numero: 1, tipo: 'inmueble', cod_provincia: '25', cod_municipio: '25120', valor_subasta: 5, detalles: { subtipo: 'local' } }] }, piso, municipios).lotes[0], { tipo: 'inmueble', descripcion: piso.lotes[0].descripcion, cod_provincia: '25', cod_municipio: '25120', valor_subasta: 5, tasacion: null, puja_minima: null, deposito: null, numero: 1, detalles: { subtipo: 'local', parte: '1/2' } });
  const f = leerTexto(FICHA + AUTORIDAD + BIEN, lugares), [s] = f.lista, [l] = s.lotes;
  igual('rellenar: ficha del portal', [f.avisos, s.id, s.organismo, s.inicio, s.fin, s.lotes.length], [[], 'SUB-JA-2026-900001', 'JUZGADO DE PRUEBA DE LLEIDA', '2026-12-22T17:00:00.000Z', '2027-01-11T17:00:00.000Z', 1]);
  igual('rellenar: importes y bien', [l.tipo, l.valor_subasta, l.tasacion, l.puja_minima, l.deposito, l.cod_municipio, l.detalles.direccion, l.detalles.cargas, l.detalles.posesion, l.detalles.visitable, l.descripcion], ['inmueble', 120500.5, 130000, undefined, 6025.03, '25120', 'CALLE MAYOR 3', 1000, undefined, 'No', 'PISO SEGUNDO.']);
  igual('rellenar: solo una pestaña', combinar({ ...guardada, titulo: 'Mi piso' }, leerTexto(FICHA, lugares).lista[0], municipios).lotes[0].deposito, 6025.03);
  const menu = 'Identificador\tSUB-JA-2026-900001\nLote 1\nLote 2\nLote 3\n';
  igual('rellenar: menú de lotes sin saber cuál', [leerTexto(`${menu}Valor subasta\t5,00 €`, lugares).avisos.length, leerTexto(`${menu}Lote 2\nValor subasta\t5,00 €`, lugares).lista[0].lotes.map((x) => [x.numero, x.valor_subasta])], [1, [[2, 5]]]);
  igual('rellenar: texto que no es', leerTexto('hola, esto no es una subasta', lugares), { lista: [], avisos: [] });
  const real = (x, prov) => { const l = loteDeTexto(x, { pista: 'inmueble', prov, municipios }); return [l.detalles.subtipo, l.cod_municipio, l.detalles.superficie]; };
  igual('rellenar: rarezas de anuncios reales', [real('FR:1_CASA adosada situada en Alió. El solar mide veinte metros cuadrados', '43'), real('URBANA.-VIVENDA UNIFAMILIAR sobre un solar', '08'), real("Plaça d'aparcament al terme de Vila-seca, carrer X", '43'), real('finca registral 1 del RP 2 de Rubí.', '08'), real('PISO sito en Lleida. Tiene una superficie útil de ochenta y siete metros, cuarenta y ocho decímetros cuadrados y construida de noventa y nueve metros, sesenta y tres decímetros cuadrados', '25'), real('VIVIENDA con una superficie construida total de ciento cuarenta metros sesenta y seis ,decímetros cuadrados', '08')],
    [['vivienda', municipioDe('en Alió', '43', municipios), undefined], ['vivienda', null, undefined], ['garaje', municipioDe('en Vila-seca', '43', municipios), undefined], [undefined, null, undefined], ['vivienda', '25120', 99.63], ['vivienda', null, 140.66]]);
  // Fallos encontrados al repasar.
  const alertas = (...xs) => leerTexto(correo(...xs), lugares).lista;
  const mezcla = alertas('Vehiculos', una('SUB-AT-2026-1', 'x').replace(/\[Fecha[^\]]*\]\n/, '').replace(/Descripción:.*\n/, ''), una('SUB-AT-2026-2', 'MOTOCICLETA HONDA CBR'));
  igual('rellenar: una alerta sin fecha no coge la de la siguiente', mezcla.map((x) => [x.id, x.fin, x.lotes[0].detalles.marca ?? null]), [['SUB-AT-2026-1', null, null], ['SUB-AT-2026-2', '2027-01-11T17:00:00.000Z', 'Honda']]);
  const dos = leerTexto(`${FICHA}${AUTORIDAD}${BIEN}\n${(FICHA + BIEN).replaceAll('900001', '900002').replace('120.500,50', '7,00')}`, lugares).lista;
  igual('rellenar: dos fichas pegadas, cada una con lo suyo', dos.map((x) => [x.id, x.lotes.length, x.lotes[0].valor_subasta]), [['SUB-JA-2026-900001', 1, 120500.5], ['SUB-JA-2026-900002', 1, 7]]);
  igual('rellenar: con varios lotes, los importes generales no son del 1', leerTexto(FICHA.replace('Sin lotes', '3'), lugares).lista[0].lotes, []);
  igual('rellenar: «Lote 2» escrito encima del menú', (({ avisos, lista: [x] }) => [avisos, x.lotes.map((y) => [y.numero, y.valor_subasta])])(leerTexto(`Lote 2\n${menu}Valor subasta\t5,00 €`, lugares)), [[], [[2, 5]]]);
  const flojo = combinar(guardada, alertas('Inmuebles Lleida', una('SUB-JA-2026-3', 'URBANA. Finca registral 7'))[0], municipios), ficha3 = leerTexto((FICHA + BIEN).replaceAll('900001', '3'), lugares).lista[0];
  igual('rellenar: el título puesto solo se mejora; el escrito a mano, no', [flojo.titulo, combinar(flojo, ficha3, municipios).titulo, combinar({ ...flojo, titulo: 'Mi piso' }, ficha3, municipios).titulo], ['Inmueble', 'Vivienda en Lleida', 'Mi piso']);
  igual('rellenar: garaje para vehículo y coche en una nave', ['Plaza de garaje para vehículo', 'Turismo SEAT depositado en una nave'].map((x) => loteDeTexto(x, { municipios }).tipo), ['inmueble', 'vehiculo']);
  igual('rellenar: la que sale en dos alertas junta lo que saben', (([x, ...mas]) => [mas.length, x.lotes[0].detalles.marca])(alertas('Vehiculos', una('SUB-AT-2026-1', 'TURISMO SEAT LEON'), una('SUB-AT-2026-1', 'Ver detalle en contenido subasta'))), [0, 'Seat']);
  const bien2 = (cargas) => `${BIEN}${BIEN.replace('Bien 1', 'Bien 2').replace('1.000,00 €', cargas)}`, cargasDe = (x) => { const d = leerTexto(FICHA + x, lugares).lista[0].lotes[0].detalles; return [d.cargas ?? null, d.cargas_minimo ?? null]; };
  igual('rellenar: cargas de todos los bienes', [cargasDe(bien2('500,00 €')), cargasDe(bien2('No consta')), cargasDe(BIEN.replace('1.000,00 €', 'No consta'))], [[1500, false], [1000, true], [null, null]]);
  igual('rellenar: el lote 3 sigue siendo el 3', combinar(null, leerTexto('Identificador\tSUB-JA-2026-900001\nLote 3\nValor subasta\t5,00 €', lugares).lista[0], municipios).lotes.map((x) => x.numero), [3]);
  igual('rellenar: parte que se vende', ['100,00 % del pleno dominio de la vivienda', '50,00 % del pleno dominio de la vivienda', '33,33 % del pleno dominio de la vivienda'].map((x) => loteDeTexto(x, { municipios }).detalles.parte ?? null), [null, '1/2', '33,33 %']);
  igual('rellenar: el estado de la alerta se guarda', combinar(null, alertas('Vehiculos', una('SUB-AT-2026-1', 'TURISMO SEAT LEON').replace('Celebrándose', 'Suspendida'))[0], municipios).estado, 'suspendida');
  const resultados = `Portal de Subastas
Resultados 1 a 4 de 4

SUBASTA SUB-JA-2026-900010
JUZGADO 1ª INSTANCIA 2 - LLEIDA

Expediente: 1/13

Estado: Celebrándose - [Conclusión prevista: 23/12/2026 a las 18:00:00]

Urbana. MITAD INDIVISA DE vivienda, sita en el término de Juneda, calle Inventada, número 3.

Más... (Referencia SUB-JA-2026-900010)
SUBASTA SUB-AT-2026-900011
UNIDAD DE SUBASTAS - AGENCIA TRIBUTARIA

Estado: Próxima apertura

TURISMO SEAT LEON 0000KCC

Más... (Referencia SUB-AT-2026-900011)
SUBASTA SUB-JV-2026-900012
SECCION CIVIL - LLEIDA

Estado: Celebrándose - [Conclusión prevista: 04/01/2027 a las 18:00:00]

Finca 1 RP 2

Más... (Referencia SUB-JV-2026-900012)
SUBASTA SUB-JA-2026-900013
Estado: Celebrándose - [Conclusión prevista: 05/01/2027 a las 18:00:00]
Collar de oro
Más... (Referencia SUB-JA-2026-900013)

subir
Acerca del Portal`;
  const rs = leerTexto(resultados, lugares).lista;
  igual('rellenar: resultados del portal', rs.map((x) => [x.id, x.estado, x.organismo, x.fin, x.lotes[0].tipo]), [['SUB-JA-2026-900010', 'activa', 'Juzgado de Lleida', '2026-12-23T17:00:00.000Z', 'inmueble'], ['SUB-AT-2026-900011', 'activa', null, null, 'vehiculo'], ['SUB-JV-2026-900012', 'activa', 'Juzgado de Lleida', '2027-01-04T17:00:00.000Z', 'inmueble'], ['SUB-JA-2026-900013', 'activa', null, '2027-01-05T17:00:00.000Z', 'sin_clasificar']]);
  igual('rellenar: el portal dice que ha terminado', leerTexto(resultados.replace(/Celebrándose - \[Conclusión prevista: 23.*\]/, 'Concluida en Portal de Subastas').replace('Próxima apertura', 'Finalizada por Autoridad Gestora'), lugares).lista.map((x) => x.estado), ['finalizada', 'finalizada', 'activa', 'activa']);
  igual('rellenar: provincia solo si el texto la confirma', [rs[0].lotes[0].cod_municipio, rs[0].lotes[0].detalles.parte, rs[2].lotes[0].cod_provincia ?? null, rs[2].lotes[0].detalles.prov_organismo], ['25119', '1/2', null, '25']);
  igual('rellenar: lo elegido en el portal ayuda', [leerTexto(resultados, lugares, { pista: 'pertenencia' }).lista[3].lotes[0].tipo, leerTexto(resultados, lugares, { prov: '25' }).lista[2].lotes[0].cod_provincia], ['pertenencia', '25']);
  igual('rellenar: alerta de toda España', alertas('Inmuebles Espana', una('SUB-AT-2026-1', 'PISO. CL GIRONA 1. 43202 REUS (TARRAGONA)'), una('SUB-AT-2026-2', 'SOLAR. CL X. 43202 REUS'), una('SUB-JA-2026-3', 'Finca registral 7')).map((x) => [x.lotes[0].cod_provincia ?? null, x.lotes[0].cod_municipio ?? null]), [['43', '43123'], ['43', '43123'], [null, null]]);
  igual('rellenar: lotes con números largos', alertas('Inmuebles Espana', una('SUB-GA-2026-1', 'Subasta con varios lotes. Lote 9398: PARCELA IP.1-1 Lote 9399: PARCELA IP.1-2'))[0].lotes.map((x) => [x.numero, x.tipo]), [[9398, 'inmueble'], [9399, 'inmueble']]);
  igual('rellenar: los lotes de una alerta conservan su número', alertas('Vehiculos', una('SUB-JV-2026-2', 'Subasta con varios lotes. Lote 2: TURISMO SEAT LEON Lote 5: FURGONETA FORD TRANSIT'))[0].lotes.map((x) => [x.numero, x.detalles.marca]), [[2, 'Seat'], [5, 'Ford']]);
  igual('rellenar: descripción vacía', loteDeTexto('Ver detalle en contenido subasta').descripcion, null);
}
