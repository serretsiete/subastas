// Lee los ultimos dias de la API del BOE y guarda las subastas nuevas. Lo ejecuta GitHub Actions.
import { anunciosDeSubasta, analizar } from './analizar.mjs';
import { anotar, esperar, lugares, pedir, supabase } from './comun.mjs';

const dias = Number(process.env.DIAS || 7);
let leidas = 0, nuevas = 0;
const errores = [];

for (let d = 0; d < dias; d++) {
  const fecha = new Date(Date.now() - d * 86_400_000).toISOString().slice(0, 10);
  let anuncios;
  try {
    const r = await pedir(`https://www.boe.es/datosabiertos/api/boe/sumario/${fecha.replaceAll('-', '')}`, { headers: { Accept: 'application/json' } });
    if (r.status === 404) continue; // domingos y dias sin BOE
    if (!r.ok) throw new Error(`API del BOE: ${r.status}`);
    anuncios = anunciosDeSubasta(await r.json());
  } catch (e) {
    errores.push(`${fecha}: ${e.message}`);
    continue;
  }
  for (const a of anuncios) {
    leidas++;
    try {
      await esperar(400);
      const r = await pedir(`https://www.boe.es/diario_boe/txt.php?id=${a.id}`);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const subasta = analizar({ ...a, fecha, html: await r.text() }, lugares);
      if (subasta && await supabase('rpc/importar_subasta', { p: subasta })) nuevas++;
    } catch (e) {
      errores.push(`${a.id}: ${e.message}`);
    }
  }
}

await anotar('boe_api', leidas, nuevas, errores);
