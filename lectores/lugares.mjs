// Busqueda de municipios en textos con mayusculas, sin acentos o mal partidos.
export const letras = (s) => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z]/g, '');

/** Formas en que se escribe: "Llosses, Les" y "Les Llosses"; cada idioma por separado. */
const formas = (nombre) => nombre.split('/').flatMap((n) => {
  const [base, art] = n.split(', ');
  return art ? [letras(base + art), letras(art + base), letras(base)] : [letras(base)];
});

let indice, origen;
function preparar(municipios) {
  if (origen !== municipios) {
    origen = municipios;
    indice = municipios.flatMap(([cod, nombre]) => formas(nombre).map((f) => ({ cod, f })));
  }
  return indice;
}

export function municipioExacto(texto, municipios, provincias) {
  const t = letras(texto);
  return preparar(municipios).find((m) => m.f === t && provincias.includes(m.cod.slice(0, 2)))?.cod ?? null;
}

/** El municipio de nombre mas largo que aparece justo detras de una de las palabras clave. */
export function municipioTras(texto, claves, municipios, provincia) {
  for (const m of String(texto ?? '').matchAll(claves)) {
    const desde = m.index + m[0].length, t = letras(texto.slice(desde, desde + 60));
    let mejor = null;
    for (const x of preparar(municipios)) {
      if (x.cod.startsWith(provincia) && x.f.length > 3 && t.startsWith(x.f) && x.f.length > (mejor?.f.length ?? 0)) mejor = x;
    }
    if (mejor) return mejor.cod;
  }
  return null;
}
