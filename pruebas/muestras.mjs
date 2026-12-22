// Paginas inventadas con el mismo formato que la web de la Seguridad Social.
const campo = (k, v) => `<dt><strong>${k}:</strong></dt>\n<dd>${v}</dd>`;
const ficha = ({ titulo, tasacion, cargas = 'Sin Cargas', datos = '', lote = '1. Este bien constituye la totalidad del lote', tipo, expediente, finca = '' }) => `<div><h3 class="datos">${titulo}</h3>
  <dl class="notas">${campo('Importe de Tasaci&oacute;n', ` ${tasacion} &euro;`)}${campo('Cargas', cargas)}${datos}</dl>
  <dl class="datos">${campo('Fecha', '20/01/2027 09:30')}${campo('Lugar', 'CL ARAG&Oacute;N 273&nbsp;BARCELONA')}${campo('Lote', `N&uacute;mero ${lote}`)}${campo('Tipo de enajenaci&oacute;n', `${tipo} &euro;`)}</dl>
  ${finca}<dl class="datos">${campo('Expediente', expediente)}</dl></div>`;
const fila = (id, titulo) => `<tr><td><a href="/subastas/SubaSeControladorInter?opcion=13&amp;EMB_ID=${id}&amp;opcion2=1&amp;tipoOperacion=0">${titulo}</a></td>
  <td><a href="/subastas/SubaSeControladorInter?opcion=14&amp;EMB_ID=${id}">Lote: 1</a></td></tr>`;

export const lista = `<p class="totales">Mostrando resultados: <strong>1-2</strong> de un total de 21</p><table>${fila(4, 'CL COSCO ( ANTIGUA)')}${fila(8, 'CL MAYOR ( LLOSSES, LES)')}</table>`;
export const vacia = '<p class="totales">Mostrando resultados: 0-0 de un total de 0</p>';

export const coche = ficha({
  titulo: 'PEUGEOT 207 (2375GDD)', tasacion: '1.200,50', tipo: '1.200,50', expediente: '28 01 26 000001',
  datos: campo('Descripci&oacute;n Detallada', 'DEUDORA: PERSONA INVENTADA, EJEMPLO SEGUNDA SUBASTA. TURISMO DIESEL. 422,180 KM. TIENE LLAVE PERO NO DOCUMENTACION.')
    + campo('Marca', 'PEUGEOT') + campo('Modelo', '207&nbsp;') + campo('Matr&iacute;cula', '2375GDD') + campo('Bastidor', 'VF3INVENTADO'),
});
export const piso = ficha({
  titulo: 'CL ANDRADE ( BARCELONA)', tasacion: '81.020,05', tipo: '81.020,05', cargas: '25.520,63 &euro;', expediente: '08 01 26 000002', finca: campo('Finca', '1'),
  datos: campo('Descripci&oacute;n General del Bien', 'FINCA 1 - VIVIENDA-50 % DE LA NUDA PROPIEDAD')
    + campo('Descripci&oacute;n Detallada', 'REF. CATASTRAL: 1316501FS1411N0028DR VIVIENDA DE LA CASA NUMERO 80. SUPERFICIE UTIL 62M2.')
    + campo('Localizaci&oacute;n', 'CL ANDRADE 82 5 2 (08020) BARCELONA'),
});
export const fuera = ficha({
  titulo: 'CL COSCO ( ANTIGUA)', tasacion: '1.000,00', tipo: '1.000,00', expediente: '08 01 26 000003', finca: campo('Finca', '2'),
  datos: campo('Localizaci&oacute;n', 'CL COSCO 5 (35610) ANTIGUA'),
});
const enLote = { lote: '1. Composici&oacute;n del lote.', tipo: '300,00', expediente: '08 01 26 000004' };
export const silla = ficha({ titulo: 'SILLA SKAY', tasacion: '10,00', ...enLote });
export const mesa = ficha({ titulo: 'MESA 70*70', tasacion: '290,00', ...enLote });

// ---------------------------------------------------------------- Plataforma de Contratacion (inventado, mismo formato)
const lotePlacsp = (nombre, precio) => `<cac:ProcurementProjectLot><cbc:ID>1</cbc:ID><cac:ProcurementProject><cbc:Name>${nombre}</cbc:Name><cac:BudgetAmount><cbc:TotalAmount currencyID="EUR">${precio}</cbc:TotalAmount><cbc:TaxExclusiveAmount currencyID="EUR">${precio}</cbc:TaxExclusiveAmount></cac:BudgetAmount></cac:ProcurementProject></cac:ProcurementProjectLot>`;
export const entradaPlacsp = ({ id = 1, titulo, estado = 'PUB', tipo = 50, fin = '2027-01-15', lotes = '', organo = 'Alcaldía del Ayuntamiento de Los Realejos', cp = '38410', ciudad = 'Los Realejos', zona = 'ES70' }) => `<entry><id>https://contrataciondelestado.es/sindicacion/licitacionesPerfilContratante/${id}</id>
  <link href="https://contrataciondelestado.es/wps/poc?uri=deeplink:detalle_licitacion&amp;idEvl=abc%3D"/><title>${titulo}</title><updated>2026-12-14T14:48:27.899+01:00</updated>
  <cac-place-ext:ContractFolderStatus><cbc:ContractFolderID>2026/597</cbc:ContractFolderID><cbc-place-ext:ContractFolderStatusCode languageID="es">${estado}</cbc-place-ext:ContractFolderStatusCode>
  <cac-place-ext:LocatedContractingParty><cac:Party><cac:PartyName><cbc:Name>${organo}</cbc:Name></cac:PartyName><cac:PostalAddress><cbc:CityName>${ciudad}</cbc:CityName><cbc:PostalZone>${cp}</cbc:PostalZone></cac:PostalAddress></cac:Party></cac-place-ext:LocatedContractingParty>
  <cac:ProcurementProject><cbc:Name>${titulo}</cbc:Name><cbc:TypeCode listURI="x">${tipo}</cbc:TypeCode><cac:BudgetAmount><cbc:TaxExclusiveAmount currencyID="EUR">7850</cbc:TaxExclusiveAmount></cac:BudgetAmount><cac:RealizedLocation><cbc:CountrySubentityCode>${zona}</cbc:CountrySubentityCode></cac:RealizedLocation></cac:ProcurementProject>${lotes}
  <cac:TenderingProcess><cac:TenderSubmissionDeadlinePeriod><cbc:EndDate>${fin}</cbc:EndDate><cbc:EndTime>14:00:00</cbc:EndTime></cac:TenderSubmissionDeadlinePeriod></cac:TenderingProcess></cac-place-ext:ContractFolderStatus></entry>`;
export const lotesPlacsp = lotePlacsp('Furgoneta mixta RENAULT EXPRESS 1.4., con matrícula TF-2035-AU y con número &#xD; de bastidor VF1INVENTADO0001', 820) + lotePlacsp('Vehículo 4X4 NISSAN PATROL GR (bomberos), con matrícula 6236GSJ y 120.500 km', 1040);
export const archivoPlacsp = `<?xml version="1.0"?><feed xmlns="x"><link href="https://contrataciondelestado.es/sindicacion/s/a_1.atom" rel="next"/><at:deleted-entry ref="https://contrataciondelestado.es/sindicacion/licitacionesPerfilContratante/99" when="x"/>${entradaPlacsp({ titulo: 'Obras' })}</feed>`;

export const decomisos = `<h2>Otro</h2><div id="contenido"><h2>Subasta p&uacute;blica electr&oacute;nica 7/2026 (Veh&iacute;culos)</h2>
  <p><span>Evento 5</span></p><p>Del 27 de diciembre al 10 de enero</p><p>SEGOVIA-<a href="https://www.escrapalia.com/es/evento/vehiculo-ubicado-en-segovia-202611231044427600" target="_blank">https://x</a></p>
  <p><span>Evento 4 (finalizado)</span></p><p>Del 19 de octubre al 5 de noviembre</p><p>CEUTA - <a href="https://www.escrapalia.com/es/evento/vehiculos-ubicados-en-ceuta-202610141406270259">https://x</a></p></div>`;
export const barcos = `<div id="contenido"><h2>Subasta p&uacute;blica electr&oacute;nica 1/2026 (Embarcaciones)</h2><p>Encargo abierto a partir del 12 de marzo en el que se ir&aacute;n integrando.</p>
  <ul><li><span>Embarcaci&oacute;n pesquera &ldquo;El Vilerda&rdquo;.</span></li></ul><ul><li><p><a href="https://www.escrapalia.com/es/evento/embarcacion-vilerda">https://x</a></p></li><li>El inicio de la subasta tendr&aacute; lugar el 30 de noviembre y finalizar&aacute; el 23 de diciembre de 2026.</li></ul></div>`;
export const aduana = `<nav>veh&iacute;culos</nav><p>Esta Dependencia acuerda celebrar el 18 de marzo de 2027, a las 10:00 horas, en Calle Falsa, 11, 29002 M&Aacute;LAGA, la venta de veh&iacute;culos.</p>
  <a href="/static_files/x/Foto_lotes_1_25.pdf">a</a><a href="/static_files/x/ANEXO_I.pdf">b</a><a href="/static_files/x/ANEXO_II.pdf">c</a>`;
