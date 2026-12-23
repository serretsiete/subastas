// Ventas de bienes de ayuntamientos y otros organismos de toda España. Usa solo los
// archivos de datos abiertos que Hacienda publica para reutilizar, nunca las paginas de
// la plataforma. Lo ejecuta GitHub Actions.
import { execFileSync } from 'node:child_process';
import { createWriteStream } from 'node:fs';
import { mkdtemp, rm, stat } from 'node:fs/promises';
import { setDefaultAutoSelectFamilyAttemptTimeout } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { idDe, leerArchivo, mesesPorLeer, reunir, seguirCanal } from './analizar_placsp.mjs';
import { anotar, consultar, esperar, lugares, pedida, supabase, ultimaLectura } from './comun.mjs';

setDefaultAutoSelectFamilyAttemptTimeout(5000); // su servidor a veces tarda en aceptar la conexion
const BASE = 'https://contrataciondelsectorpublico.gob.es/sindicacion/';
const SOLA = /^placsp/.test(process.env.FUENTE ?? ''); // si se lee solo esta fuente, hay mas tiempo
const FUENTES = [
  { nombre: 'placsp_autonomicas', ruta: 'sindicacion_1044/PlataformasAgregadasSinMenores_', agregada: true },
  { nombre: 'placsp', ruta: 'sindicacion_643/licitacionesPerfilesContratanteCompleto3_', agregada: false },
];

/** Baja un paquete mensual y comprueba que esta entero. Falso si ese mes aun no existe. */
async function bajar(url, carpeta) {
  const zip = join(carpeta, 'mes.zip'), tope = Date.now() + (SOLA && process.env.HISTORIA !== 'true' ? 65 : 40) * 60_000;
  const tamano = async () => (await stat(zip).catch(() => null))?.size ?? 0;
  for (let i = 1; ; i++) {
    const antes = await tamano();
    try {
      // Los paquetes grandes tardan y a veces se cortan: se sigue por donde se quedo, si el servidor lo admite.
      const r = await fetch(url, { headers: antes ? { Range: `bytes=${antes}-` } : {}, signal: AbortSignal.timeout(Math.max(60_000, tope - Date.now())) });
      if (r.status === 404) return false;
      if (!r.ok && r.status !== 416) throw new Error(`HTTP ${r.status}`); // 416: ya estaba entero
      if (r.ok) {
        const seguido = r.status === 206, total = Number(r.headers.get('content-length') ?? 0) + (seguido ? antes : 0);
        console.log(`${seguido ? 'Continúa' : 'Descarga'} ${url.split('/').at(-1)}: ${Math.round(total / 1e6)} MB`);
        await pipeline(Readable.fromWeb(r.body), parada(), createWriteStream(zip, { flags: seguido ? 'a' : 'w' }));
      }
    } catch (e) {
      const mb = Math.round((await tamano()) / 1e6);
      const causa = `${e.message}${e.cause ? ` (${e.cause.code ?? e.cause.message})` : ''}`;
      console.log(`Intento ${i} cortado con ${mb} MB: ${causa}`);
      if (i === 8 || Date.now() > tope - 60_000) throw Object.assign(new Error(`${causa}, ${mb} MB bajados`), { sinConexion: !mb && e.message === 'fetch failed' });
      await esperar(10_000);
      continue;
    }
    try { execFileSync('unzip', ['-tqq', zip]); return true; } catch (e) {
      await rm(zip, { force: true }); // estropeado: no vale continuarlo
      if (i >= 2) throw e;
    }
  }
}

/** Corta la descarga si pasa un minuto sin llegar nada, para reintentar en vez de esperar al limite. */
function parada() {
  let reloj;
  const t = new Transform({
    transform(trozo, _, listo) { armar(); listo(null, trozo); },
    flush(listo) { clearTimeout(reloj); listo(); },
    destroy(e, listo) { clearTimeout(reloj); listo(e); },
  });
  const armar = () => { clearTimeout(reloj); reloj = setTimeout(() => t.destroy(new Error('un minuto sin recibir datos')), 60_000); };
  armar();
  return t;
}

/** Suma a `r` los archivos del paquete de un mes. Falso si ese mes no existe. */
async function sumarMes(ruta, mes, r) {
  const carpeta = await mkdtemp(join(tmpdir(), 'subastas-'));
  try {
    if (!(await bajar(`${BASE}${ruta}${mes}.zip`, carpeta))) return false;
    let algo = false;
    // Se saca un archivo cada vez: un mes entero descomprimido puede llenar el disco.
    const zip = join(carpeta, 'mes.zip');
    for (const f of execFileSync('unzip', ['-Z1', zip], { maxBuffer: 50_000_000 }).toString('utf8').split('\n')) {
      if (f.endsWith('.atom')) { r.sumar(leerArchivo(execFileSync('unzip', ['-p', zip, f], { maxBuffer: 1_000_000_000 }).toString('utf8'))); algo = true; }
    }
    const { rss } = process.memoryUsage();
    console.log(`Memoria: ${Math.round(rss / 1e6)} MB. Archivo del mes: ${Math.round((await stat(zip)).size / 1e6)} MB.`);
    return algo;
  } finally { await rm(carpeta, { recursive: true, force: true }); }
}

/** El paquete del mes a veces lleva dias parado: lo que le falte se lee del canal en directo de los mismos datos. */
async function ponerAlDia(ruta, ultima, r, minutos = SOLA ? 45 : 35) {
  // Lo que ya trajo la ultima lectura completa no hace falta volver a pedirlo.
  const carpeta = ruta.split('/')[0], desde = Math.max(r.nueva, ultima ?? 0), inicio = Date.now();
  const { n, enlazado } = await seguirCanal(`${ruta.split('/')[1].replace(/_$/, '')}.atom`, desde, r, async (archivo) => {
    for (let i = 1; ; i++) {
      try {
        const x = await fetch(`${BASE}${carpeta}/${archivo}`, { signal: AbortSignal.timeout(300_000) });
        if (!x.ok) throw new Error(`HTTP ${x.status}`);
        const xml = await x.text();
        console.log(`${new Date().toISOString().slice(11, 19)} ${archivo}: ${Math.round(xml.length / 1e6)} MB`);
        return xml;
      } catch (e) {
        if (i === 5) throw new Error(`canal en directo: ${e.message}`);
        await esperar(10_000);
      }
    }
  }, { tope: inicio + minutos * 60_000 });
  console.log(`Canal en directo: ${n} archivos en ${Math.round((Date.now() - inicio) / 6000) / 10} min. Leído antes hasta ${new Date(desde).toISOString().slice(0, 10)}.`);
  if (!enlazado) throw new Error(`canal en directo: faltan días desde el ${new Date(desde).toISOString().slice(0, 10)}`);
}

async function guardarAdjudicadas(r) {
  const xs = r.adjudicadas();
  for (let i = 0; i < xs.length; i += 200) await supabase('rpc/guardar_adjudicaciones', { p: xs.slice(i, i + 200) });
  console.log(`Precios de adjudicación: ${xs.length}.`);
}

/** Precios de adjudicacion de los doce meses anteriores, del mas reciente al mas antiguo. Cada mes leido se
    apunta: si un mes falla o se acaba el tiempo, la siguiente vez se sigue por los que faltan. */
async function historia() {
  const d = new Date(), sinLeer = []; let tope = Date.now() + 70 * 60_000; // GitHub corta a las dos horas
  const hechos = new Set(process.env.DESDE_CERO === 'true' ? [] : (await consultar('meses_leidos?select=fuente,mes')).map((x) => `${x.fuente} ${x.mes}`));
  for (let i = 1; i <= 12; i++) {
    const mes = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - i, 1)).toISOString().slice(0, 7).replace('-', '');
    for (const { nombre, ruta, agregada } of FUENTES) {
      if (hechos.has(`${nombre} ${mes}`)) continue;
      if (Date.now() > tope) { sinLeer.push(`${nombre} ${mes}: sin tiempo`); continue; }
      try {
        const r = reunir(lugares, { agregada }), existe = await sumarMes(ruta, mes, r);
        console.log(`${nombre} ${mes}: ${existe ? 'leído' : 'no existe'}`);
        if (!existe) continue;
        await guardarAdjudicadas(r);
        await supabase('rpc/apuntar_mes', { p_fuente: nombre, p_mes: mes });
      } catch (e) {
        sinLeer.push(`${nombre} ${mes}: ${e.message}`);
        if (e.sinConexion) tope = 0; // no contesta: los demas meses, en la siguiente pasada
      }
    }
  }
  if (sinLeer.length) {
    console.log(`::warning::Historial sin leer: ${sinLeer.join(' | ')}`);
    // Quedarse sin tiempo no es un fallo: la siguiente pasada sigue por esos meses.
    if (sinLeer.some(m => !m.endsWith(': sin tiempo'))) process.exitCode = 1;
  }
}
async function leer({ nombre, ruta, agregada }) {
  const errores = [], inicio = Date.now();
  let nuevas = 0, hasta = null, r = reunir(lugares, { agregada });
  try {
    let algo = false;
    // Con DESDE_CERO se relee tambien el mes anterior, por si ha cambiado lo que se guarda.
    const ultima = process.env.DESDE_CERO === 'true' ? null : await ultimaLectura(nombre);
    // Si la ultima lectura es reciente basta con lo nuevo del canal: el paquete del mes puede tardar una hora.
    let alDia = false;
    if (ultima && Date.now() - ultima < 6 * 86_400_000) {
      try { await ponerAlDia(ruta, ultima, r, 15); alDia = algo = true; } catch (e) {
        console.log(`${e.message}. Se lee el paquete del mes.`);
        r = reunir(lugares, { agregada }); // lo leido a medias esconderia los dias que faltan
      }
    }
    // Primero el mes actual: si el anterior falla, lo reciente ya esta leido.
    for (const mes of alDia ? [] : mesesPorLeer(ultima).reverse()) {
      console.log(`${new Date().toISOString().slice(11, 19)} ${nombre} ${mes}`);
      if (await sumarMes(ruta, mes, r)) algo = true;
    }
    if (!algo) throw new Error('no se ha encontrado ningún paquete mensual');
    hasta = r.nueva;
    if (!alDia) try { await ponerAlDia(ruta, ultima, r); hasta = r.nueva; } catch (e) {
      console.log(`::warning::${nombre}: ${e.message}`);
      // Si el paquete del mes es reciente no pasa nada; si no, faltan dias y hay que decirlo.
      if (Date.now() - hasta > 4 * 86_400_000) errores.push(e.message);
    }
  } catch (e) { errores.push(e.message); }

  const subastas = r.abiertas();
  for (const s of subastas) {
    try { if (await supabase('rpc/importar_subasta', { p: s })) nuevas++; } catch (e) { errores.push(`${s.id_oficial}: ${e.message}`); }
  }
  try {
    const anuladas = [...r.anuladas].map((n) => idDe(n, agregada));
    if (anuladas.length) console.log(`Anuladas: ${await supabase('rpc/cancelar_subastas', { p_ids: anuladas })}.`);
  } catch (e) { errores.push(e.message); }
  try { await guardarAdjudicadas(r); } catch (e) { errores.push(e.message); }
  console.log(`Ventas abiertas: ${subastas.length}. Minutos: ${Math.round((Date.now() - inicio) / 6000) / 10}. Dato más reciente: ${r.nueva ? new Date(r.nueva).toISOString() : 'ninguno'}.`);
  await anotar(nombre, r.leidas, nuevas, errores, !errores.length && hasta ? new Date(hasta).toISOString() : null);
}

if (process.env.HISTORIA === 'true') await historia();
else for (const f of FUENTES) if (pedida(f.nombre)) await leer(f);
