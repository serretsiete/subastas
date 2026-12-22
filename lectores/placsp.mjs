// Ventas de vehiculos de ayuntamientos y otros organismos de toda España. Usa solo los
// archivos de datos abiertos que Hacienda publica para reutilizar, nunca las paginas de
// la plataforma. Lo ejecuta GitHub Actions.
import { analizarPlacsp, idDe, leerArchivo } from './analizar_placsp.mjs';
import { anotar, esperar, lugares, pedir, supabase, ultimaLectura } from './comun.mjs';

const BASE = 'https://contrataciondelsectorpublico.gob.es/sindicacion/';
const DIAS_PRIMERA_VEZ = 40;
const LIMITE = 14 * 60_000; // por archivo raiz
const FUENTES = [
  { nombre: 'placsp', ruta: 'sindicacion_643/licitacionesPerfilesContratanteCompleto3.atom', agregada: false },
  { nombre: 'placsp_autonomicas', ruta: 'sindicacion_1044/PlataformasAgregadasSinMenores.atom', agregada: true },
];

for (const { nombre, ruta, agregada } of FUENTES) {
  const errores = [], vistas = new Set(), subastas = [], anuladas = new Set(), inicio = Date.now();
  let leidas = 0, nuevas = 0, hasta = null;
  try {
    // Se lee de lo mas nuevo a lo mas viejo, hasta donde se llego la ultima vez.
    const desde = (await ultimaLectura(nombre)) ?? Date.now() - DIAS_PRIMERA_VEZ * 86_400_000;
    for (let url = BASE + ruta; url;) {
      const r = await pedir(url, {}, 4);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const a = leerArchivo(await r.text());
      hasta ??= a.nueva;
      a.anuladas.forEach((n) => anuladas.add(n));
      for (const e of a.entradas) {
        leidas++;
        const id = e.match(/<id>([^<]+)/)?.[1];
        if (vistas.has(id)) continue; // ya se ha visto una version mas nueva
        vistas.add(id);
        if (/StatusCode[^>]*>ANUL</.test(e)) anuladas.add(id.match(/(\d+)$/)?.[1]);
        const s = analizarPlacsp(e, lugares, { agregada });
        if (s) subastas.push(s);
      }
      if (a.vieja != null && a.vieja <= desde) break;
      if (Date.now() - inicio > LIMITE) { console.log(`Tiempo agotado en ${new Date(a.vieja).toISOString()}.`); break; }
      const s = a.siguiente && new URL(a.siguiente);
      url = s && s.pathname.startsWith('/sindicacion/') ? BASE + s.pathname.slice('/sindicacion/'.length) : null;
      await esperar(300);
    }
  } catch (e) {
    errores.push(e.message);
    hasta = null; // la proxima vez se vuelve a empezar desde el mismo punto
  }
  for (const s of subastas) {
    if (anuladas.has(s.id_oficial.match(/(\d+)$/)[1])) continue;
    try { if (await supabase('rpc/importar_subasta', { p: s })) nuevas++; } catch (e) { errores.push(`${s.id_oficial}: ${e.message}`); }
  }
  try {
    if (anuladas.size) console.log(`Anuladas: ${await supabase('rpc/cancelar_subastas', { p_ids: [...anuladas].map((n) => idDe(n, agregada)) })}.`);
  } catch (e) { errores.push(e.message); }
  console.log(`Ventas de vehículos abiertas: ${subastas.length}. Minutos: ${Math.round((Date.now() - inicio) / 6000) / 10}.`);
  await anotar(nombre, leidas, nuevas, errores, hasta && new Date(hasta).toISOString());
}
