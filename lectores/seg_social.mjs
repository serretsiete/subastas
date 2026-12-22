// Bienes embargados que subasta la Seguridad Social (w6.seg-social.es). Lo ejecuta GitHub Actions.
import { agrupar, leerFicha, leerLista } from './analizar_seg_social.mjs';
import { anotar, esperar, guardarTodas, lugares, pedir } from './comun.mjs';

const BASE = 'https://w6.seg-social.es/subastas/SubaSeControladorInter';
const BUSQUEDAS = [
  { tipo: 'vehiculo', codigos: ['0211'] },
  { tipo: 'vehiculo', subtipo: 'barco', codigos: ['0212'] },
  { tipo: 'inmueble', codigos: ['0101', '0102'] },
  { tipo: 'pertenencia', codigos: ['0215'] },
];

let galletas = new Map();
async function pagina(consulta, cuerpo) {
  await esperar(350);
  const r = await pedir(BASE + consulta, {
    method: cuerpo ? 'POST' : 'GET', body: cuerpo,
    headers: { Cookie: [...galletas].map(([k, v]) => `${k}=${v}`).join('; ') },
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  for (const c of r.headers.getSetCookie()) {
    const [, k, v] = c.match(/^([^=]+)=([^;]*)/) ?? [];
    if (k) galletas.set(k, v);
  }
  return new TextDecoder('windows-1252').decode(await r.arrayBuffer());
}

/** Cada busqueda vive en su propia sesion. Devuelve la primera pagina de resultados. */
async function buscar(b) {
  galletas = new Map();
  const formulario = await pagina('?opcion=6&avanzada=1');
  const provincias = [...new Set([...formulario.matchAll(/name="provincia" value="(\d+)"/g)].map((m) => m[1]))];
  if (!provincias.length) throw new Error('el formulario ha cambiado');
  return pagina('', new URLSearchParams([['opcion', '7'], ...b.codigos.map((c) => ['EMB_TIPOBIEN', c]), ...provincias.map((p) => ['provincia', p]),
    ...['TASACION', 'CARGAS', 'FSUBASTA', 'LICITACION'].flatMap((c) => [[`CAMPO_${c}_DESDE`, ''], [`CAMPO_${c}_HASTA`, '']])]));
}

/** Tras muchas consultas la web deja de contestar bien a la misma sesion: se abre otra y se repite. */
async function ficha(id, b) {
  const consulta = `?opcion=13&EMB_ID=${id}&opcion2=1&tipoOperacion=0`;
  try { return leerFicha(await pagina(consulta)); } catch {
    await esperar(3000);
    await buscar(b);
    return leerFicha(await pagina(consulta));
  }
}

const errores = [], bienes = [];
let leidas = 0, fallidas = 0;
for (const b of BUSQUEDAS) {
  try {
    for (let n = 1, vistos = 0, total = 1; vistos < total; n++) {
      const lista = leerLista(n === 1 ? await buscar(b) : await pagina(`?pagina=${n}&opcion=7`));
      if (lista.total === 0) break;
      if (!lista.filas.length) throw new Error(`la página ${n} viene vacía`);
      total = lista.total;
      vistos += lista.filas.length;
      for (const f of lista.filas) {
        leidas++;
        try {
          bienes.push({ ...(await ficha(f.id, b)), id: f.id, tipo: b.tipo, subtipo: b.subtipo });
        } catch (e) {
          errores.push(`${b.tipo} ${f.id}: ${e.message}`);
          if (++fallidas > 5) throw new Error('fallan demasiadas fichas');
        }
      }
    }
  } catch (e) {
    errores.push(`${b.tipo} ${b.codigos}: ${e.message}`);
  }
}

const nuevas = await guardarTodas('seg_social', agrupar(bienes, lugares), errores);
await anotar('seg_social', leidas, nuevas, errores);
