// Numeros y riesgos antes de pujar. Sin pantalla, para poder probarlo aparte.
const n = (x) => Number(x) || 0;

export const FASES = { estudiando: 'Estudiándola', lista: 'Lista para pujar', pujada: 'He pujado', ganada: 'Ganada', perdida: 'No la gané' };
export const FASES_BANCO = { estudiando: 'Estudiándolo', lista: 'Listo para ofertar', pujada: 'Oferta hecha', ganada: 'Comprado', perdida: 'No salió' };

// Escala del impuesto de transmisiones de Cataluña para inmuebles, desde el 27/06/2025 (Agencia Tributaria de Catalunya).
const ESCALA = [[600_000, 0.10], [900_000, 0.11], [1_500_000, 0.12], [Infinity, 0.13]];

/** Impuesto de la compra. Con `tipo` (en %) manda ese; si no, el general de Cataluña. */
export function impuesto(base, inmueble, tipo = null) {
  if (tipo != null && tipo !== '') return base * n(tipo) / 100;
  if (!inmueble) return base * 0.05;
  let total = 0, desde = 0;
  for (const [hasta, pct] of ESCALA) {
    if (base <= desde) break;
    total += (Math.min(base, hasta) - desde) * pct;
    desde = hasta;
  }
  return total;
}

/** Todo lo que cuesta comprar por ese precio: { partes, total }. */
export function coste(precio, p, inmueble) {
  // En inmuebles se tributa por el valor de referencia si es mayor que lo pagado.
  const base = Math.max(n(precio) + n(p.cargas), inmueble ? n(p.vr) : 0);
  const partes = { precio: n(precio), impuesto: impuesto(base, inmueble, p.itp), cargas: n(p.cargas), reforma: n(p.reforma), desocupar: n(p.desocupar), otros: n(p.otros) };
  return { partes, total: Object.values(partes).reduce((a, b) => a + b, 0) };
}

/** Lo maximo que se puede pagar para que, al valor `venta`, quede el margen pedido. null si falta el valor. */
export function pujaMaxima(p, inmueble) {
  const venta = n(p.venta);
  if (!venta) return null;
  const tope = venta / (1 + n(p.margen) / 100);
  if (coste(0, p, inmueble).total >= tope) return 0;
  let a = 0, b = venta;
  for (let i = 0; i < 60; i++) { const m = (a + b) / 2; if (coste(m, p, inmueble).total <= tope) a = m; else b = m; }
  return Math.floor(a / 10 + 1e-6) * 10;
}

/** Subastas judiciales de inmuebles: que pasa segun cuanto se ofrece (articulo 670 de la LEC). */
export function tramosJudiciales(s, l) {
  const v = Number(l.valor_subasta);
  if (!/^SUB-JA/.test(s.id_oficial ?? '') || l.tipo !== 'inmueble' || !v) return null;
  return [
    [70, v * 0.7, 'Se aprueba directamente.'],
    [50, v * 0.5, 'Se aprueba si en 10 días el deudor no trae a alguien que la mejore. Si es su vivienda habitual, las reglas son más estrictas.'],
    [40, v * 0.4, 'Solo se aprueba si cubre toda la deuda. Si no la cubre, o si ofreces menos, lo decide el juzgado.'],
  ];
}

const COMUNES = { condiciones: ['Condiciones leídas', 'Lee el anuncio entero: plazos para pagar, cómo se entrega y qué pasa si te echas atrás.'], dinero: ['Dinero preparado', 'El depósito para participar y el resto a tiempo. En las judiciales de inmuebles son 20 días desde el cierre.'] };
const RIESGOS = {
  inmueble: {
    cargas: ['Cargas', 'Pide la nota simple en el Registro. Las hipotecas y embargos anteriores los asumes tú.'],
    ocupacion: ['Quién vive dentro', 'Mira si está vacío, con inquilino o con ocupantes. Sacarlos cuesta tiempo y dinero.'],
    completa: ['Propiedad completa', 'Comprueba que no se vende solo una parte, el usufructo o la nuda propiedad.'],
    estado: ['Estado', 'Visítalo o, al menos, mira el edificio y pregunta a los vecinos.'],
    comunidad: ['Deuda con la comunidad', 'Pregunta al administrador: respondes de lo que se deba de este año y los tres anteriores.'],
    ibi: ['IBI pendiente', 'Pregunta en el ayuntamiento si hay recibos sin pagar.'],
    ...COMUNES,
  },
  vehiculo: {
    informe: ['Informe de la DGT', 'Con la matrícula ves embargos, precintos, ITV y si está de baja.'],
    estado: ['Estado', 'Pide verlo. Muchos llevan meses parados y no se pueden arrancar antes de comprar.'],
    llaves: ['Llaves', 'Sin llaves, cuenta con cerrajero o grúa.'],
    documentacion: ['Documentación', 'Permiso de circulación y ficha técnica para poder ponerlo a tu nombre.'],
    recogida: ['Recogida', 'Dónde está, cuántos días tienes para retirarlo y qué cuesta la grúa.'],
    ...COMUNES,
  },
  pertenencia: {
    estado: ['Estado', 'Pide verlo o más fotos. Se vende como está, sin garantía.'],
    recogida: ['Recogida', 'Dónde está, cuántos días tienes y qué cuesta traerlo.'],
    ...COMUNES,
  },
};

/** Lo que hay que mirar: [{ k, titulo, nota, estado, segunAnuncio }]. Lo que ya dice el anuncio viene marcado. */
export function riesgos(l, marcados = {}, banco = false) {
  const d = l.detalles ?? {};
  const si = (v) => (v === 'Sí' ? 'bien' : v === 'No' ? 'mal' : '');
  const sabido = l.tipo === 'inmueble' ? { cargas: d.cargas === 0 ? 'bien' : n(d.cargas) > 0 ? 'mal' : '', completa: d.parte || d.derecho ? 'mal' : '' }
    : l.tipo === 'vehiculo' ? { llaves: si(d.llaves), documentacion: si(d.documentacion) } : {};
  const lista = { ...(RIESGOS[l.tipo] ?? COMUNES) };
  if (banco) {
    lista.cesion = ['Venta normal o cesión de remate', 'En la cesión de remate el piso aún no es del banco: no suele poder visitarse ni hipotecarse como uno normal.'];
    lista.dinero = ['Dinero preparado', 'Habla con tu banco antes de reservar y cuenta con impuestos, notaría y registro.'];
    lista.condiciones = ['Oferta por escrito', 'Pide por escrito el precio, lo que incluye y qué pasa con la reserva si no se firma.'];
  }
  return Object.entries(lista).map(([k, [titulo, nota]]) => {
    const estado = marcados[k] ?? sabido[k] ?? '';
    return { k, titulo, nota, estado, segunAnuncio: marcados[k] == null && !!sabido[k] };
  });
}

/** Archivo de calendario con dos avisos: un dia antes y dos horas antes. Con `fin`, la ultima media hora; si solo hay acto, su primera hora. */
export function calendario({ id, titulo, fin, celebracion, enlace }, ahora = new Date()) {
  const [desde, hasta, que] = fin ? [new Date(fin) - 1_800_000, fin, 'Termina'] : [celebracion, +new Date(celebracion) + 3_600_000, 'Acto de subasta'];
  const f = (x) => new Date(x).toISOString().replace(/[-:]|\.\d{3}/g, '');
  const t = (x) => String(x ?? '').replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');
  const aviso = (cuando) => ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${t(titulo)}`, `TRIGGER:-${cuando}`, 'END:VALARM'];
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Subastas//ES', 'BEGIN:VEVENT', `UID:subasta-${id}@subastas`, `DTSTAMP:${f(ahora)}`,
    `DTSTART:${f(desde)}`, `DTEND:${f(hasta)}`, `SUMMARY:${t(`${que}: ${titulo}`)}`, `DESCRIPTION:${t(enlace)}`,
    ...aviso('P1D'), ...aviso('PT2H'), 'END:VEVENT', 'END:VCALENDAR', '']
    // El formato pide cortar las lineas a 75 bytes; con 35 letras caben aunque todas lleven acento.
    .map((x) => x.replace(/(.{35})(?=.)/gu, '$1\r\n ')).join('\r\n');
}

/** Tabla para Excel en español. Un texto que parezca formula se neutraliza. */
export function tablaExcel(filas) {
  const celda = (v) => {
    if (typeof v === 'number') return String(v).replace('.', ',');
    const x = String(v ?? '');
    return `"${(/^[=+\-@\t\r]/.test(x) ? `'${x}` : x).replace(/"/g, '""')}"`;
  };
  return `\uFEFF${filas.map((f) => f.map(celda).join(';')).join('\r\n')}`;
}

const mediana = (xs) => { const o = [...xs].sort((a, b) => a - b), m = o.length >> 1; return o.length ? (o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2) : null; };
/**
 * Ventas ya adjudicadas que se parecen: las del municipio, y si hay pocas, las de la provincia o las de toda España.
 * `clase` y `lugar` ya vienen resueltos; `minimo` son las vendidas que hacen falta para dar una cifra.
 */
export function parecidas(todas, { clase, provincia, municipio }, minimo = 5) {
  const suyas = todas.filter((x) => x.clase === clase);
  const zonas = [['municipio', (x) => municipio && x.cod_municipio === municipio], ['provincia', (x) => provincia && x.cod_provincia === provincia], ['espana', () => true]];
  for (const [ambito, dentro] of zonas) {
    const xs = suyas.filter(dentro), vendidas = xs.filter((x) => x.estado === 'vendida');
    if (vendidas.length < minimo && ambito !== 'espana') continue;
    if (!vendidas.length) return null;
    return {
      ambito, vendidas: vendidas.length, desiertas: xs.length - vendidas.length, suficiente: vendidas.length >= minimo,
      subida: Math.round(mediana(vendidas.map((x) => x.importe / x.salida - 1)) * 1000) / 10,
      ofertas: mediana(vendidas.map((x) => x.ofertas).filter((n) => n > 0)),
      ejemplos: [...vendidas].sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 6),
    };
  }
  return null;
}
