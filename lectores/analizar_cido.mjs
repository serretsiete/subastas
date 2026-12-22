// Convierte un anuncio de CIDO en subasta. Sin red, para poder probarlo aparte.
import { fechaMadrid, interesa, PROVINCIAS_CATALUNYA } from './analizar.mjs';
import { municipioExacto } from './lugares.mjs';

const VENTA = /subhast|alienaci|\bvenda\b/i;
const NO_VENTA = /arrendament|lloguer|adquisici|\bservei|subministrament|aprofitament|\bfusta\b|\bparad(a|es)\b|llicènci|concessi|dret de superfície/i;
const CLASES = [['garaje', /aparcament|garatge/i], ['vivienda', /habitatge|\bpis(os)?\b|\bcasa\b/i], ['local', /\blocals?\b|oficin/i], ['nave', /\bnaus?\b/i], ['terreno', /parcel·?l|solar|terreny|finca|\bsòl\b/i]];

export function analizarCido({ id, attributes: a }, { municipios }, ahora = Date.now()) {
  const titulo = String(a.titol ?? '').replace(/\s+/g, ' ').trim();
  if (!VENTA.test(titulo) || NO_VENTA.test(titulo)) return null;
  // Muchos "pendientes de plazo" llevan meses parados y nunca se cierran.
  if (!a.dataFinalitzacio && ahora - Date.parse(a.maxDataPublicacioDocument) > 120 * 86_400_000) return null;

  const tipo = /vehicle|turisme|furgon|motocicl|camió\b|embarcaci/i.test(titulo) ? 'vehiculo'
    : /bé moble|béns mobles|mobiliari|maquin/i.test(titulo) ? 'pertenencia' : 'inmueble';
  const detalles = {};
  if (tipo === 'inmueble') {
    // Gana la palabra que sale antes: "parcel·la per a habitatge" es un terreno.
    const [clase] = CLASES.map(([k, r]) => [k, titulo.search(r)]).filter(([, n]) => n >= 0).sort((x, y) => x[1] - y[1])[0] ?? [];
    if (clase) detalles.subtipo = clase;
    if (/meitat indivisa/i.test(titulo)) detalles.parte = '1/2';
  }
  const pueblo = String(a.institucioDesenvolupat ?? '').match(/^Ajuntament (?:dels? |de |d['’])(.+?)(?: - .*)?$/i)?.[1];
  const cod = pueblo ? municipioExacto(pueblo, municipios, PROVINCIAS_CATALUNYA) : null;
  const lote = {
    tipo, descripcion: titulo, cod_provincia: cod?.slice(0, 2) ?? null, cod_municipio: cod,
    valor_subasta: Number(a.importIvaExclos) > 0 ? Number(a.importIvaExclos) : null, detalles,
  };
  if (!interesa(lote)) return null;
  const [h = 23, min = 59] = (a.horaFinalitzacio || '').match(/\d+/g)?.map(Number) ?? [];
  const f = a.dataFinalitzacio?.split('-').map(Number);
  return {
    id_oficial: `CIDO-${id}`, fuente: 'cido', organismo: a.institucioDesenvolupat, titulo: titulo.slice(0, 300),
    publicada: a.maxDataPublicacioDocument || null, fin: f ? fechaMadrid(f[0], f[1], f[2], h, min) : null,
    enlace: a.urlCido, lotes: [lote],
  };
}
