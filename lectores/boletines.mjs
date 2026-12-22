// Boletines provinciales: ventas de ayuntamientos pequeños que no salen en otro sitio. Lo ejecuta GitHub Actions.
import { analizarBoletin, BOLETINES, fechaDe } from './analizar_boletines.mjs';
import { anotar, esperar, lugares, pedir, supabase, ultimaLectura } from './comun.mjs';

const DIA = 86_400_000, inicio = Date.now();
const ultima = await ultimaLectura('boletines');
// La primera vez, un mes; despues, desde la ultima lectura con margen.
const dias = process.env.DESDE_CERO === 'true' || !ultima ? 30 : Math.min(30, Math.ceil((inicio - ultima) / DIA) + 3);
const errores = [], vistas = new Map();
let leidas = 0, nuevas = 0;

async function bajar(url, pausa = 1000) {
  await esperar(pausa);
  const r = await pedir(url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; lector-subastas/1.0)' } }, 2);
  if (r.status === 404) return null; // ese dia no hubo boletin
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const bytes = await r.arrayBuffer();
  const juego = r.headers.get('content-type')?.match(/charset=["']?([\w-]+)/i)?.[1];
  try { return new TextDecoder(juego || 'utf-8', { fatal: true }).decode(bytes); } catch { return new TextDecoder('windows-1252').decode(bytes); }
}

/** Paginas de sumario por leer: [{ url, fecha }]. */
async function* sumarios(b) {
  if (b.ultimo) {
    const t = await bajar(b.ultimo);
    if (t) yield { t, fecha: fechaDe(t) };
  } else if (b.dia) {
    for (let i = 0; i <= dias; i++) {
      const f = new Date(inicio - i * DIA);
      if (f.getUTCDay() % 6 === 0) continue; // sabado y domingo no salen
      const t = await bajar(b.dia({ a: f.getUTCFullYear(), m: f.getUTCMonth() + 1, d: f.getUTCDate() }));
      if (t) yield { t, fecha: f.toISOString().slice(0, 10) };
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
const fechaPublicada = (t) => {
  const m = t.match(/BOLET[IÍ]N N[ºo°]\s*\d+\s*-\s*(\d+) de (\p{L}+) de (\d{4})/iu);
  const mes = m ? 'enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split(' ').indexOf(m[2].toLowerCase()) + 1 : 0;
  return mes ? `${m[3]}-${String(mes).padStart(2, '0')}-${m[1].padStart(2, '0')}` : fechaDe(t);
};

// Cada boletin es un servidor distinto: se leen a la vez, y cada uno despacio.
await Promise.all(Object.entries(BOLETINES).map(async ([nombre, b]) => {
  let suyas = 0, ventas = 0;
  try {
    for await (const { t, fecha } of sumarios(b)) {
      const anuncios = b.leer(t);
      suyas += anuncios.length;
      const iguales = new Map();
      for (const x of anuncios) {
        const s = analizarBoletin(x, nombre, fecha, lugares);
        // Un pueblo puede anunciar dos ventas el mismo día con idéntico título.
        if (s) { const n = (iguales.get(s.id_oficial) ?? 0) + 1; iguales.set(s.id_oficial, n); if (n > 1) s.id_oficial += `-${n}`; }
        // Si un anuncio se repite, vale la fecha mas reciente, que se lee antes.
        if (s && !vistas.has(s.id_oficial)) { vistas.set(s.id_oficial, s); ventas++; }
      }
    }
    if (!suyas) throw new Error('el sumario no tiene el formato esperado');
  } catch (e) { errores.push(`${nombre}: ${e.message}`); }
  leidas += suyas;
  console.log(`${nombre}: ${suyas} anuncios, ${ventas} ventas.`);
}));

for (const s of vistas.values()) {
  console.log(`- ${s.lotes[0].detalles.boletin} · ${s.titulo.slice(0, 110)}`);
  try { if (await supabase('rpc/importar_subasta', { p: s })) nuevas++; } catch (e) { errores.push(`${s.id_oficial}: ${e.message}`); }
}
// Que un boletin falle no impide seguir desde aqui con los demas: hay tres dias de margen.
await anotar('boletines', leidas, nuevas, errores, errores.length < 6 ? new Date(inicio).toISOString() : null);
