// Lo que comparten los lectores: peticiones con reintento y guardado en Supabase.
import { readFile } from 'node:fs/promises';

const url = process.env.SUPABASE_URL?.replace(/\/+$/, '');
const clave = process.env.SUPABASE_CLAVE_SECRETA;
if (!url || !clave) {
  console.error('Faltan los secretos SUPABASE_URL y SUPABASE_CLAVE_SECRETA.');
  process.exit(1);
}

/** Desde el panel se puede pedir una sola fuente. */
export const pedida = (fuente) => ['todas', fuente].includes(process.env.FUENTE || 'todas');

export const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

export async function pedir(direccion, opciones = {}, intentos = 3) {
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

export async function supabase(ruta, cuerpo) {
  const headers = { apikey: clave, 'Content-Type': 'application/json' };
  if (clave.startsWith('eyJ')) headers.Authorization = `Bearer ${clave}`; // claves antiguas
  const r = await pedir(`${url}/rest/v1/${ruta}`, { method: 'POST', headers, body: JSON.stringify(cuerpo) });
  const texto = await r.text();
  if (!r.ok) throw new Error(`Supabase ${r.status}: ${texto.slice(0, 300)}`);
  return texto ? JSON.parse(texto) : null;
}

/** Lee filas de una tabla. */
export async function consultar(ruta) {
  const headers = { apikey: clave };
  if (clave.startsWith('eyJ')) headers.Authorization = `Bearer ${clave}`;
  const r = await pedir(`${url}/rest/v1/${ruta}`, { headers });
  if (!r.ok) throw new Error(`Supabase ${r.status}`);
  return r.json();
}

/** Momento (ms) hasta el que llego la ultima lectura sin fallos de una fuente. */
export async function ultimaLectura(fuente) {
  const [fila] = await consultar(`ejecuciones?select=hasta&fuente=eq.${fuente}&hasta=not.is.null&order=momento.desc&limit=1`);
  return fila ? Date.parse(fila.hasta) : null;
}
const json = async (ruta) => JSON.parse(await readFile(new URL(ruta, import.meta.url), 'utf8'));
export const lugares = { provincias: await json('../web/datos/provincias.json'), municipios: await json('../web/datos/municipios.json') };

/** Guarda la lista completa de una fuente y retira lo que ya no aparece en ella. */
export async function guardarTodas(fuente, subastas, errores) {
  let nuevas = 0;
  for (const s of subastas) {
    try { if (await supabase('rpc/importar_subasta', { p: s })) nuevas++; } catch (e) { errores.push(`${s.id_oficial}: ${e.message}`); }
  }
  // Con una lectura a medias no se puede saber que ha desaparecido.
  if (!errores.length && subastas.length) {
    console.log(`Retiradas: ${await supabase('rpc/retirar_ausentes', { p_fuente: fuente, p_ids: subastas.map((s) => s.id_oficial) })}.`);
  }
  return nuevas;
}

export async function anotar(fuente, leidas, nuevas, errores, hasta = null) {
  console.log(`${fuente}. Anuncios: ${leidas}. Nuevas: ${nuevas}. Errores: ${errores.length}.`);
  errores.forEach((e) => console.error(e));
  await supabase('ejecuciones', { fuente, leidas, nuevas, errores: errores.join('\n').slice(0, 2000) || null, ...(hasta ? { hasta } : {}) });
  if (errores.length) process.exitCode = 1;
}
