// Inmuebles de bancos. Sus portales no dejan copiar los anuncios: aqui solo se preparan
// los enlaces y se reconocen los que se guardan a mano. Sin pantalla, para poder probarlo.
import { sinAcentos } from './calculos.js?v=17';

export const CLASES_BANCO = { vivienda: 'Viviendas', garaje: 'Garajes', local: 'Locales y naves', terreno: 'Terrenos' };
export const PROVINCIAS_BANCO = ['25', '08', '17', '43'];
const EN_IDEALISTA = { vivienda: 'viviendas', garaje: 'garajes', local: 'locales', terreno: 'terrenos' };
const ruta = (t) => sinAcentos(t).replace(/·/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Los que se guardan a mano desde la pestaña Bancos. */
export const deBanco = (s) => /^BANCO-/.test(s.id_oficial ?? '');

const diaDe = (f) => new Date(f).toISOString().slice(0, 10);
export const DIAS_REVISION = 14;
/** Precios apuntados, del mas antiguo al mas nuevo: [{ fecha, valor }]. */
export const preciosDe = (s) => {
  const l = s.lotes[0], xs = l.detalles?.precios ?? [];
  return xs.length || l.valor_subasta == null ? xs : [{ fecha: diaDe(s.creada), valor: Number(l.valor_subasta) }];
};
/** Lista de precios con el nuevo al final. Corregirlo el mismo dia no cuenta como cambio. */
export function conPrecio(previos, valor, hoy = diaDe(Date.now())) {
  const xs = previos.filter((x) => x.fecha !== hoy);
  return valor == null || xs.at(-1)?.valor === valor ? xs : [...xs, { fecha: hoy, valor }];
}
/** Ultimo cambio de precio: { euros, por, fecha }; negativo si bajo. Null si no ha cambiado. */
export function ultimoCambio(s) {
  const xs = preciosDe(s), a = xs.at(-2), b = xs.at(-1);
  return a && a.valor > 0 ? { euros: b.valor - a.valor, por: Math.round((b.valor / a.valor - 1) * 1000) / 10, fecha: b.fecha } : null;
}
/** Dia en que se miro el precio por ultima vez. */
export const revisadoEl = (s) => s.lotes[0].detalles?.revisado ?? preciosDe(s).at(-1)?.fecha ?? diaDe(s.creada);
export const porRevisar = (s, ahora = Date.now()) => !s.lotes[0].detalles?.vendido && ahora - Date.parse(revisadoEl(s)) > DIAS_REVISION * 86_400_000;

/** Idealista junta los de todos los bancos y tiene un filtro que deja solo esos. */
export function enIdealista({ clase, max, m2 }, municipio, provincia) {
  const lugar = municipio ? `${ruta(municipio)}-${ruta(provincia)}` : `${ruta(provincia)}-provincia`;
  const con = [max && `precio-hasta_${Math.round(max)}`, m2 && clase !== 'garaje' && `metros-cuadrados-mas-de_${Math.round(m2)}`, 'de-bancos'].filter(Boolean).join(',');
  return `https://www.idealista.com/venta-${EN_IDEALISTA[clase] ?? 'viviendas'}/${lugar}/con-${con}/?ordenado-por=precios-asc`;
}

/**
 * Portales oficiales: [nombre, de quien vende, enlace, abre ya la provincia].
 * Solvia y Anticipa piden en su aviso legal que solo se enlace a su portada.
 */
export function portales({ clase }, provincia) {
  const p = ruta(provincia), casa = clase === 'vivienda';
  return [
    ['Altamira', 'doValue. Inmuebles de varios bancos y fondos', casa ? `https://www.altamirainmuebles.com/venta-viviendas/${p}/` : 'https://www.altamirainmuebles.com/', casa],
    ['Escogecasa', 'Abanca', casa ? `https://www.escogecasa.es/comprar/piso/${p}/` : 'https://www.escogecasa.es/', casa],
    ['BuildingCenter', 'CaixaBank', 'https://www.buildingcenter.es/'],
    ['Diglo', 'Banco Santander', 'https://digloservicer.com/'],
    ['Aliseda', 'Inmuebles de origen bancario', `https://www.alisedainmobiliaria.com/comprar-${{ garaje: 'garajes', local: 'locales', terreno: 'terrenos' }[clase] ?? 'viviendas'}`],
    ['Solvia', 'Grupo Intrum. Inmuebles de bancos y fondos', 'https://www.solvia.es/'],
    ['Servihabitat', 'Inmuebles de bancos y fondos', 'https://www.servihabitat.com/'],
    ['Hipoges', 'Inmuebles de bancos y fondos', 'https://realestate.hipoges.com/es'],
    ['Anticipa', 'Inmuebles de origen bancario', 'https://www.anticipa.com/'],
    ['Sareb', 'El «banco malo»', 'https://www.sareb.es/'],
  ];
}

/** Nombre del portal a partir del enlace que se pega. */
export function portalDe(enlace) {
  let host;
  try { host = new URL(enlace).hostname; } catch { return null; }
  const conocidos = { altamirainmuebles: 'Altamira', escogecasa: 'Escogecasa (Abanca)', buildingcenter: 'BuildingCenter (CaixaBank)', digloservicer: 'Diglo (Santander)', alisedainmobiliaria: 'Aliseda', solvia: 'Solvia', servihabitat: 'Servihabitat', hipoges: 'Hipoges', anticipa: 'Anticipa', sareb: 'Sareb', idealista: 'Idealista', fotocasa: 'Fotocasa', faciliteacasa: 'Facilitea Casa' };
  return Object.entries(conocidos).find(([k]) => host.split('.').includes(k))?.[1] ?? host.replace(/^www\./, '');
}
