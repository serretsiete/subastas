// Lee los ultimos dias de la API del BOE y guarda las subastas nuevas. Lo ejecuta GitHub Actions.
import { readFile } from 'node:fs/promises';
import { anunciosDeSubasta, analizar } from './analizar.mjs';

const url = process.env.SUPABASE_URL?.replace(/\/+$/, '');
const clave = process.env.SUPABASE_CLAVE_SECRETA;
const dias = Number(process.env.DIAS || 7);
if (!url || !clave) {
  console.error('Faltan los secretos SUPABASE_URL y SUPABASE_CLAVE_SECRETA.');
  process.exit(1);
}

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

async function pedir(direccion, opciones = {}, intentos = 3) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(direccion, { ...opciones, signal: AbortSignal.timeout(30_000) });
      if (r.status < 500 || i === intentos) return r;
    } catch (e) {
      if (i === intentos) throw e;
    }
    await esperar(2000 * i);
  }
}

async function supabase(ruta, cuerpo) {
  const headers = { apikey: clave, 'Content-Type': 'application/json' };
  if (clave.startsWith('eyJ')) headers.Authorization = `Bearer ${clave}`; // claves antiguas
  const r = await pedir(`${url}/rest/v1/${ruta}`, { method: 'POST', headers, body: JSON.stringify(cuerpo) });
  const texto = await r.text();
  if (!r.ok) throw new Error(`Supabase ${r.status}: ${texto.slice(0, 300)}`);
  return texto ? JSON.parse(texto) : null;
}

const json = async (ruta) => JSON.parse(await readFile(new URL(ruta, import.meta.url), 'utf8'));
const lugares = { provincias: await json('../web/datos/provincias.json'), municipios: await json('../web/datos/municipios.json') };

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

console.log(`Anuncios: ${leidas}. Nuevas: ${nuevas}. Errores: ${errores.length}.`);
errores.forEach((e) => console.error(e));
await supabase('ejecuciones', { fuente: 'boe_api', leidas, nuevas, errores: errores.join('\n').slice(0, 2000) || null });
if (errores.length) process.exitCode = 1;
