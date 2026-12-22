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
