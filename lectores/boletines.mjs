// Boletines provinciales: ventas de ayuntamientos pequeños que no salen en otro sitio. Lo ejecuta GitHub Actions.
import { execFileSync } from 'node:child_process';
import { setDefaultAutoSelectFamilyAttemptTimeout } from 'node:net';
import { analizarBoletin, BOLETINES, fechaDe, fechaLarga } from './analizar_boletines.mjs';
import { completarCadena } from './cadena.mjs';
import { anotar, esperar, lugares, pedir, supabase, ultimaLectura } from './comun.mjs';

const DIA = 86_400_000, inicio = Date.now();
const ultima = await ultimaLectura('boletines');
// La primera vez, un mes; despues, desde la ultima lectura con margen.
const dias = process.env.DESDE_CERO === 'true' || !ultima ? 30 : Math.min(30, Math.ceil((inicio - ultima) / DIA) + 3);
const errores = [], vistas = new Map();
let leidas = 0, nuevas = 0;

setDefaultAutoSelectFamilyAttemptTimeout(5000); // algunas webs tardan en aceptar la conexion

/** Texto de un PDF. La herramienta no ve las claves del lector. */
const textoDePdf = (bytes) => execFileSync('pdftotext', ['-layout', '-', '-'], { input: Buffer.from(bytes), env: { PATH: process.env.PATH }, maxBuffer: 50_000_000, timeout: 60_000 }).toString('utf8');

async function bajar(direccion, pausa = 1000) {
  await esperar(pausa);
  const [url, opciones] = [direccion].flat();
  const r = await pedir(url, { ...opciones, headers: { 'User-Agent': 'Mozilla/5.0 (compatible; lector-subastas/1.0)', Accept: 'text/html,application/json;q=0.9,*/*;q=0.8', ...opciones?.headers } }, 4);
  if (r.status === 404) return null; // ese dia no hubo boletin
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const bytes = await r.arrayBuffer();
  if (new TextDecoder('latin1').decode(bytes.slice(0, 5)) === '%PDF-') return textoDePdf(bytes);
  const juego = r.headers.get('content-type')?.match(/charset=["']?([\w-]+)/i)?.[1];
  try { return new TextDecoder(juego || 'utf-8', { fatal: true }).decode(bytes); } catch { return new TextDecoder('windows-1252').decode(bytes); }
}

/** Paginas de sumario por leer: [{ url, fecha }]. */
async function* sumarios(b) {
  if (b.ultimo) {
    const t = await bajar(b.ultimo);
    if (t) yield { t, fecha: fechaDe(t) };
  } else if (b.paginas) {
    // Cada anuncio trae su fecha.
    for (const url of b.paginas) { const t = await bajar(url); if (t) yield { t, fecha: null }; }
  } else if (b.dia) {
    let fallos = 0;
    for (let i = 0; i <= dias; i++) {
      const f = new Date(inicio - i * DIA);
      if (f.getUTCDay() % 6 === 0) continue; // sabado y domingo no salen
      let t, url = null;
      try {
        t = await bajar(b.dia({ a: f.getUTCFullYear(), m: f.getUTCMonth() + 1, d: f.getUTCDate() }));
        if (t && b.sumario) { url = b.sumario(t); t = url && await bajar(url); }
      } catch (e) {
        // Un dia suelto que falla no corta los demas; si falla el primero, la web no contesta.
        if (i === 0 || ++fallos > 2) throw e;
        continue;
      }
      if (t) yield { t, url, fecha: b.fecha?.(t) ?? f.toISOString().slice(0, 10) };
    }
  } else {
    const indice = await bajar(b.indice, b.pausa);
    const numeros = b.numeros(indice ?? '', Math.ceil(dias * 5 / 7) + 1).filter((n) => !n.fecha || Date.parse(n.fecha) >= inicio - (dias + 1) * DIA);
    if (!numeros.length) throw new Error('no se ve la lista de boletines');
    for (const n of numeros) {
      let t = await bajar(n.url, b.pausa);
      if (t && b.seccion) { const s = b.seccion(t); t = s ? await bajar(s, b.pausa) : null; }
      if (t) yield { t, fecha: n.fecha ?? fechaPublicada(t) };
    }
  }
}
/** Los numeros atrasados llevan su fecha en el titulo. */
const fechaPublicada = (t) => fechaLarga(t.match(/BOLET[IÍ]N N[ºo°]\s*\d+\s*-[^<]*/i)?.[0]) ?? fechaDe(t);

// Cada boletin es un servidor distinto: se leen a la vez, y cada uno despacio.
await Promise.all(Object.entries(BOLETINES).filter(([, b]) => !b.cerrado).map(async ([nombre, b]) => {
  let suyas = 0, ventas = 0, muestra = '', primera = null;
  try {
    if (b.cadena) await completarCadena(b.cadena); // su web no envia un certificado intermedio
    for await (const { t, fecha, url } of sumarios(b)) {
      const anuncios = b.leer(t, url);
      if (!anuncios.length && b.pdf) muestra = t.slice(0, 2500);
      suyas += anuncios.length;
      const iguales = new Map();
      for (const x of anuncios) {
        const suya = x.fecha ?? fecha;
        if (suya && (!primera || suya < primera)) primera = suya;
        if (!suya || Date.parse(suya) < inicio - (dias + 1) * DIA) continue;
        const s = analizarBoletin(x, nombre, suya, lugares);
        // Un pueblo puede anunciar dos ventas el mismo día con idéntico título.
        if (s) { const n = (iguales.get(s.id_oficial) ?? 0) + 1; iguales.set(s.id_oficial, n); if (n > 1) s.id_oficial += `-${n}`; }
        // Si un anuncio se repite, vale la fecha mas reciente, que se lee antes.
        if (s && !vistas.has(s.id_oficial)) { vistas.set(s.id_oficial, s); ventas++; }
      }
    }
    if (!suyas && muestra) console.log(`--- ${nombre}\n${muestra}\n---`);
    if (!suyas) throw new Error('el sumario no tiene el formato esperado');
    // Su pagina solo trae los ultimos anuncios: si no llega hasta la lectura anterior, hay dias sin ver.
    if (b.soloUltimos && ultima && primera > new Date(ultima).toISOString().slice(0, 10)) errores.push(`${nombre}: faltan días, su página solo llega hasta el ${primera}`);
  } catch (e) { errores.push(`${nombre}: ${e.message}${e.cause ? ` (${e.cause.code ?? e.cause.message})` : ''}`); }
  leidas += suyas;
  console.log(`${nombre}: ${suyas} anuncios, ${ventas} ventas.`);
}));

for (const s of vistas.values()) {
  console.log(`- ${s.lotes[0].detalles.boletin} · ${s.titulo.slice(0, 110)}`);
  try { if (await supabase('rpc/importar_subasta', { p: s })) nuevas++; } catch (e) { errores.push(`${s.id_oficial}: ${e.message}`); }
}
// Que un boletin falle no impide seguir desde aqui con los demas: hay tres dias de margen.
await anotar('boletines', leidas, nuevas, errores, errores.length < 12 ? new Date(inicio).toISOString() : null);
