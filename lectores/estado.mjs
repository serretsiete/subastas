// Bienes decomisados al narcotrafico y subastas de Aduanas. Lo ejecuta GitHub Actions.
import { leerAduana, leerDecomisos, paginasAduanas, paginasDecomisos } from './analizar_estado.mjs';
import { anotar, esperar, guardarTodas, lugares, pedida, pedir } from './comun.mjs';

const FUENTES = [
  { nombre: 'decomisos', indice: 'https://pnsd.sanidad.gob.es/delegacionGobiernoPNSD/fondoBienesDecomisados/proximas/home.htm', paginas: paginasDecomisos, leer: (html) => leerDecomisos(html, lugares) },
  { nombre: 'aduanas', indice: 'https://sede.agenciatributaria.gob.es/Sede/deudas-apremios-embargos-subastas/otras-subastas.html', paginas: paginasAduanas, leer: (html, p) => [leerAduana(html, p, lugares)].filter(Boolean) },
];

async function bajar(url) {
  const r = await pedir(url);
  if (!r.ok) throw new Error(`HTTP ${r.status} en ${url}`);
  return r.text();
}

for (const { nombre, indice, paginas, leer } of FUENTES) {
  if (!pedida(nombre)) continue;
  const errores = [], subastas = new Map();
  let leidas = 0;
  try {
    const lista = paginas(await bajar(indice), indice);
    if (!lista.length) throw new Error('la página de inicio no trae ninguna subasta: puede haber cambiado');
    for (const p of lista) {
      await esperar(500);
      leidas++;
      try { for (const s of leer(await bajar(p.url), p)) subastas.set(s.id_oficial, s); } catch (e) { errores.push(`${p.titulo}: ${e.message}`); }
    }
  } catch (e) { errores.push(e.message); }
  const nuevas = await guardarTodas(nombre, [...subastas.values()], errores);
  await anotar(nombre, leidas, nuevas, errores);
}
