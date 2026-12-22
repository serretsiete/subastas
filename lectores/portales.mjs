// Patrimonio del Estado, Hacienda Foral de Bizkaia, Diputacion de Caceres, BASE Tarragona y Defensa.
// Lo ejecuta GitHub Actions.
import { BASE_TARRAGONA, DEFENSA, fichaBizkaia, leerAvisosEstado, leerBase, leerCaceres, leerDefensa, leerFichaBizkaia, leerFichaEstado, leerListaBizkaia, listaBizkaia } from './analizar_portales.mjs';
import { anotar, esperar, guardarTodas, lugares, pedida, pedir } from './comun.mjs';

async function bajar(url) {
  await esperar(500);
  const r = await pedir(url);
  if (!r.ok) throw new Error(`HTTP ${r.status} en ${url}`);
  return r;
}

/** Lee cada elemento por separado: si uno falla, los demas se guardan igual. */
async function cadaUna(lista, errores, fn) {
  const salida = [];
  for (const x of lista) {
    try { const s = await fn(x); if (s) salida.push(s); } catch (e) { errores.push(`${x.titulo ?? x.link ?? x.url}: ${e.message}`); }
  }
  return salida;
}

const AVISOS = [['RssSubastas.aspx?hiloId=12', false], ['RssVentasDirectas.aspx?hiloId=15', true]];
const FUENTES = {
  async patrimonio_estado(errores) {
    const abiertas = [];
    let leidas = 0;
    for (const [ruta, directa] of AVISOS) {
      const r = leerAvisosEstado(await (await bajar(`https://www.hacienda.gob.es/_layouts/15/${ruta}`)).text(), directa);
      leidas += r.leidas;
      abiertas.push(...r.abiertas);
    }
    return { leidas, subastas: await cadaUna(abiertas, errores, async (x) => leerFichaEstado(await (await bajar(x.url)).text(), x, lugares)) };
  },
  async bizkaia(errores) {
    const lista = leerListaBizkaia(await (await bajar(listaBizkaia)).text());
    return { leidas: lista.length, subastas: await cadaUna(lista, errores, async (x) => leerFichaBizkaia(await (await bajar(fichaBizkaia(x.id))).text(), x, lugares)) };
  },
  async caceres(errores) {
    const lista = await (await bajar('https://oargt.dip-caceres.es/wp-json/wp/v2/posts?categories=12&per_page=50&_fields=date,link,content')).json();
    return { leidas: lista.length, subastas: await cadaUna(lista, errores, (x) => leerCaceres(x, lugares)) };
  },
  async base_tarragona() {
    return leerBase(await (await bajar(BASE_TARRAGONA)).text(), lugares);
  },
  async defensa() {
    return { leidas: 1, subastas: leerDefensa(await (await bajar(DEFENSA)).text()) };
  },
};

for (const [nombre, leer] of Object.entries(FUENTES)) {
  if (!pedida(nombre)) continue;
  const errores = [];
  let r = { leidas: 0, subastas: [] };
  try { r = await leer(errores); } catch (e) { errores.push(e.message); }
  await anotar(nombre, r.leidas, await guardarTodas(nombre, r.subastas, errores), errores);
}
