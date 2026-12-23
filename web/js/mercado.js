// Precio de mercado orientativo y busquedas ya filtradas en los portales de anuncios.
import { sinAcentos } from './calculos.js?v=24';

let precios = null; // euros por m2 de anuncios, por municipio
let hacienda = null;
export function usarPrecios(p) { precios = p; }

const redondo = (n) => { const paso = n >= 20000 ? 1000 : n >= 2000 ? 100 : 10; return Math.round(n / paso) * paso; };

/** Fraccion que se vende: "1/2" -> 0.5. */
const fraccion = (parte) => { const m = /^(\d+)\/(\d+)$/.exec(parte ?? ''); return m && Number(m[2]) ? m[1] / m[2] : parte ? null : 1; };

/** Viviendas: m2 por el precio medio de los anuncios del municipio. */
export function estimarVivienda(l, subtipo, m2 = l.detalles?.superficie) {
  const d = l.detalles ?? {}, f = fraccion(d.parte);
  if (!precios || subtipo !== 'vivienda' || !m2 || f == null || d.derecho) return null;
  const local = precios.municipios[l.cod_municipio], eur = local ?? precios.provincias[l.cod_provincia];
  if (!eur) return null;
  return { valor: redondo(eur * m2 * f), eurM2: eur, m2: Number(m2), fraccion: f, local: !!local, fecha: precios.fecha };
}

const catastro = new Map();
/** Superficie construida, uso y año segun el Catastro. Solo con la referencia completa. */
export function fichaCatastro(ref) {
  if (ref?.length !== 20) return Promise.resolve(null);
  if (!catastro.has(ref)) {
    catastro.set(ref, (async () => {
      const r = await fetch(`https://ovc.catastro.meh.es/OVCServWeb/OVCWcfCallejero/COVCCallejero.svc/json/Consulta_DNPRC?RefCat=${encodeURIComponent(ref)}`);
      const x = (await r.json()).consulta_dnprcResult?.bico?.bi?.debi;
      return x ? { m2: Number(x.sfc) || null, uso: x.luso ?? null, anio: Number(x.ant) || null } : null;
    })().catch(() => { catastro.delete(ref); return null; }));
  }
  return catastro.get(ref);
}

// Anexo IV de la Orden HAC/1501/2025: lo que queda del precio segun los años de uso.
const USO = [100, 84, 67, 56, 47, 39, 34, 28, 24, 19, 17, 13, 10];
const RUIDO = new Set(['nuevo', 'nueva', 'serie', 'clase', 'berlina', 'coupe', 'furgon', 'turismo', 'car', 'de']);
const trozos = (t) => sinAcentos(t).replace(/\b([a-z]{1,3})[- ](\d{2,3})\b/g, '$1$2').replace(/[^a-z0-9.]+/g, ' ').split(' ').filter((x) => x && !RUIDO.has(x));

/** Turismos: tabla oficial de Hacienda, rebajada por antiguedad. null si no se reconoce el modelo. */
export function buscarCoche(tabla, l, hoy = new Date().getFullYear()) {
  const d = l.detalles ?? {}, anio = Number(d.anio);
  const filas = tabla[sinAcentos(d.marca).replace('mercedes-benz', 'mercedes')];
  const mio = trozos(d.modelo);
  if (!filas || !anio || !mio.length) return null;
  let mejor = 0, elegidas = [];
  for (const [modelo, ini, fin, bajo, alto] of filas) {
    if (anio < ini - 1 || anio > (fin || 9999) + 1) continue;
    const suyo = trozos(modelo);
    if (!suyo.includes(mio[0]) && !mio.includes(suyo[0])) continue;
    const puntos = mio.filter((x) => suyo.includes(x)).length * 2 + (suyo[0] === mio[0] ? 1 : 0);
    if (puntos > mejor) { mejor = puntos; elegidas = []; }
    if (puntos === mejor) elegidas.push([bajo, alto]);
  }
  if (!elegidas.length) return null;
  const pct = USO[Math.min(Math.max(hoy - anio, 0), 12)] / 100;
  const en = (k, q) => { const v = elegidas.map((x) => x[k]).sort((a, b) => a - b); return v[Math.floor((v.length - 1) * q)]; };
  return { bajo: redondo(en(0, 0.25) * pct), alto: redondo(en(1, 0.75) * pct) };
}

export async function estimarCoche(l) {
  hacienda ??= fetch('datos/hacienda.json').then((r) => (r.ok ? r.json() : Promise.reject(new Error('falta hacienda.json')))).catch((e) => { hacienda = null; throw e; });
  return buscarCoche(await hacienda, l);
}

const ruta = (t) => sinAcentos(t).replace(/['’·]/g, (c) => (c === '·' ? '' : '-')).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const IDEALISTA = { vivienda: 'viviendas', garaje: 'garajes', local: 'locales', nave: 'locales', trastero: 'trasteros', terreno: 'terrenos' };

/** Busquedas ya filtradas: [nombre, url]. */
export function busquedas(s, l, subtipo, municipio, provincia, m2 = l.detalles?.superficie) {
  const d = l.detalles ?? {}, q = encodeURIComponent;
  if (l.tipo === 'inmueble') {
    const que = IDEALISTA[subtipo] ?? 'viviendas';
    if (!municipio && !provincia) return [];
    const lugar = municipio ? `${ruta(municipio)}-${ruta(provincia)}` : `${ruta(provincia)}-provincia`;
    const medidas = m2 && que !== 'garajes' && que !== 'trasteros' ? `con-metros-cuadrados-mas-de_${Math.max(10, Math.floor((m2 * 0.8) / 10) * 10)},metros-cuadrados-menos-de_${Math.ceil((m2 * 1.2) / 10) * 10}/` : '';
    return [['Idealista', `https://www.idealista.com/venta-${que}/${lugar}/${medidas}`],
      ['Informe de precios de Idealista', `https://www.idealista.com/sala-de-prensa/informes-precio-vivienda/venta/cataluna/${ruta(provincia)}-provincia/`]];
  }
  if (l.tipo === 'vehiculo') {
    const modelo = trozos(d.modelo).slice(0, 2).join(' '), texto = [d.marca, modelo].filter(Boolean).join(' ') || s.titulo;
    const coche = subtipo === 'coche' || subtipo === 'furgoneta';
    const anios = d.anio ? `?MinYear=${d.anio - 1}&MaxYear=${Number(d.anio) + 1}` : '';
    return [...(coche && d.marca ? [['coches.net', `https://www.coches.net/${ruta(d.marca)}/${modelo ? `${ruta(modelo.split(' ')[0])}/` : ''}segunda-mano/${anios}`]] : []),
      ['Wallapop', `https://es.wallapop.com/search?keywords=${q(`${texto} ${d.anio ?? ''}`.trim())}`]];
  }
  const texto = (l.descripcion || s.titulo).replace(/^Lote de \d+ bienes:\s*/i, '').split(/[,.;]/)[0].slice(0, 70);
  return [...(subtipo === 'reloj' || subtipo === 'joya' ? [['Chrono24', `https://www.chrono24.es/search/index.htm?query=${q(texto)}`]] : []),
    ['Vendidos en eBay', `https://www.ebay.es/sch/i.html?_nkw=${q(texto)}&LH_Sold=1&LH_Complete=1`],
    ['Wallapop', `https://es.wallapop.com/search?keywords=${q(texto)}`]];
}
