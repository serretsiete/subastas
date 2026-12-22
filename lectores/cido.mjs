// Ventas y subastas de ayuntamientos y organismos catalanes, de los datos abiertos
// CIDO de la Diputacio de Barcelona (CC BY). Lo ejecuta GitHub Actions.
import { analizarCido } from './analizar_cido.mjs';
import { anotar, esperar, guardarTodas, lugares, pedir } from './comun.mjs';

const errores = [], subastas = new Map();
let leidas = 0;
for (const materia of [270, 271]) { // bienes inmuebles y bienes muebles
  try {
    const r = await pedir(`https://api.diba.cat/dadesobertes/cido/v1/contractacions?filter[materies.id]=${materia}&filter[idEstat]=2,3&page[limit]=500&sort=-maxDataPublicacioDocument`);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const { data } = await r.json();
    if (!Array.isArray(data)) throw new Error('la respuesta no trae la lista');
    leidas += data.length;
    for (const x of data) {
      const s = analizarCido(x, lugares);
      if (s) subastas.set(s.id_oficial, s);
    }
  } catch (e) { errores.push(`Materia ${materia}: ${e.message}`); }
  await esperar(500);
}
const nuevas = await guardarTodas('cido', [...subastas.values()], errores);
await anotar('cido', leidas, nuevas, errores);
