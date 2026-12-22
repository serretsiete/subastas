// Inmuebles de bancos. Sus portales no dejan copiar los anuncios: aqui solo se preparan
// los enlaces y se reconocen los que se guardan a mano. Sin pantalla, para poder probarlo.
import { sinAcentos } from './calculos.js?v=14';

export const CLASES_BANCO = { vivienda: 'Viviendas', garaje: 'Garajes', local: 'Locales y naves', terreno: 'Terrenos' };
export const PROVINCIAS_BANCO = ['25', '08', '17', '43'];
const EN_IDEALISTA = { vivienda: 'viviendas', garaje: 'garajes', local: 'locales', terreno: 'terrenos' };
const ruta = (t) => sinAcentos(t).replace(/·/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Los que se guardan a mano desde la pestaña Bancos. */
export const deBanco = (s) => /^BANCO-/.test(s.id_oficial ?? '');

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
