// El programa que se pega en Google Apps Script: manda a la base de datos los correos de alerta del BOE.
/** Las busquedas que hacen falta para que llegue todo lo que se subasta en el portal, en toda España. */
const NECESARIAS = [['Inmuebles', /inmueble/], ['Vehículos', /vehiculo/], ['Otros bienes', /otros|muebles\b(?<!inmuebles)/]];
/** Las que aun no han llegado para toda España, por el nombre que les has puesto. */
export function faltanBusquedas(busquedas) {
  const xs = (busquedas ?? []).map((b) => b.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()).filter((b) => /espana/.test(b));
  return NECESARIAS.filter(([, r]) => !xs.some((b) => r.test(b))).map(([n]) => n);
}

export const programaDeGoogle = (url, publica, clave) => `// Manda a tu web de subastas los correos de alerta del Portal de Subastas del BOE.
// Solo lee los correos de no-responder@boe.es. No envía, cambia ni borra ninguno.
// La clave es solo tuya: no compartas este texto.
const DESTINO = '${url}/rest/v1/rpc/recibir_correos';
const PUBLICA = '${publica}';
const CLAVE = '${clave}';

// Ejecuta esta función una vez. Después se repite sola cada 12 horas.
function conectar() {
  ScriptApp.getProjectTriggers().forEach((t) => ScriptApp.deleteTrigger(t));
  PropertiesService.getScriptProperties().deleteProperty('hasta');
  const n = enviar();
  ScriptApp.newTrigger('enviar').timeBased().everyHours(12).create();
  console.log('Conectado. Correos nuevos: ' + n + '.');
}

function enviar() {
  const guardado = PropertiesService.getScriptProperties();
  const desde = Number(guardado.getProperty('hasta')) || Date.now() - 30 * 86400000;
  const correos = [];
  for (let i = 0; ; i += 50) {
    const hilos = GmailApp.search('from:no-responder@boe.es subject:"SUBASTAS BOE" after:' + Math.floor(desde / 1000 - 3600), i, 50);
    hilos.forEach((h) => h.getMessages().forEach((m) => {
      if (m.getDate().getTime() < desde || !/@boe\\.es>?$/.test(m.getFrom().trim())) return;
      // Sin tu dirección de correo.
      correos.push({ id: m.getId(), recibido: m.getDate().toISOString(), texto: m.getBody().replace(/[\\w.+-]+@[\\w-]+(\\.[\\w-]+)+/g, '') });
    }));
    if (hilos.length < 50) break;
  }
  correos.sort((a, b) => (a.recibido < b.recibido ? -1 : 1));
  let nuevos = 0;
  // Aunque no haya correos se avisa de que sigue en marcha.
  for (let i = 0; i === 0 || i < correos.length; i += 10) {
    const r = UrlFetchApp.fetch(DESTINO, {
      method: 'post', contentType: 'application/json', headers: { apikey: PUBLICA }, muteHttpExceptions: true,
      payload: JSON.stringify({ p_clave: CLAVE, p_correos: correos.slice(i, i + 10) }),
    });
    if (r.getResponseCode() !== 200) throw new Error('La web no ha aceptado los correos: ' + r.getContentText().slice(0, 200));
    nuevos += Number(r.getContentText());
  }
  if (correos.length) guardado.setProperty('hasta', String(new Date(correos[correos.length - 1].recibido).getTime()));
  return nuevos;
}
`;
