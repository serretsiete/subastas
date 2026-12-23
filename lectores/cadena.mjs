// Algunas webs oficiales no envian su certificado intermedio. Los navegadores lo bajan de la autoridad que lo
// emitio; aqui se hace igual. Solo se acepta si lo firma una autoridad raiz reconocida: nada se deja sin comprobar.
import { X509Certificate } from 'node:crypto';
import tls from 'node:tls';

/** Certificado que presenta el servidor. Esta conexion solo sirve para leerlo: no se le manda ni se le pide nada. */
const presentado = (host, port) => new Promise((si, no) => {
  const s = tls.connect({ host, port, servername: host, rejectUnauthorized: false, timeout: 20_000 }, () => { const c = s.getPeerX509Certificate(); s.destroy(); c ? si(c) : no(new Error('sin certificado')); });
  s.on('error', no);
  s.on('timeout', () => s.destroy(new Error('no contesta')));
});

const firma = (padre, hijo) => hijo.checkIssued(padre) && hijo.verify(padre.publicKey);
const vigente = (c, ahora = Date.now()) => Date.parse(c.validFrom) <= ahora && ahora <= Date.parse(c.validTo);

/** El intermedio que falta (PEM), ya comprobado. Lanza un error si no se puede asegurar. */
export async function intermedio(host, { port = 443, raices = tls.rootCertificates } = {}) {
  const hoja = await presentado(host, port), url = hoja.infoAccess?.match(/CA Issuers - URI:"?(http[^\s"]+)/)?.[1];
  if (!url) throw new Error('el certificado no dice quién lo emite');
  const r = await fetch(url, { signal: AbortSignal.timeout(20_000) });
  if (!r.ok) throw new Error(`HTTP ${r.status} al pedir el certificado intermedio`);
  const c = new X509Certificate(Buffer.from(await r.arrayBuffer()));
  if (!c.ca || !vigente(c) || !firma(c, hoja)) throw new Error('el certificado intermedio no corresponde');
  if (!raices.some((p) => { const raiz = new X509Certificate(p); return vigente(raiz) && firma(raiz, c); })) throw new Error('el certificado intermedio no lo firma una autoridad reconocida');
  return c.toString();
}

/** Lo añade a los que usa este programa. El nombre y las fechas de la web se siguen comprobando en cada conexion. */
export async function completarCadena(host) {
  tls.setDefaultCACertificates([...tls.getCACertificates('default'), await intermedio(host)]);
}
