// Distancias, precio de salida y deposito. Sin pantalla, para poder probarlo aparte.
export const ORIGEN = { nombre: 'Benavent de Segrià', cod: '25053' };
const CAPITALES = Object.fromEntries('01059,02003,03014,04013,05019,06015,07040,08019,09059,10037,11012,12040,13034,14021,15030,16078,17079,18087,19130,20069,21041,22125,23050,24089,25120,26089,27028,28079,29067,30030,31201,32054,33044,34120,35016,36038,37274,38038,39075,40194,41091,42173,43148,44216,45168,46250,47186,48020,49275,50297,51001,52001'.split(',').map((c) => [c.slice(0, 2), c]));

let coordenadas = {};
const medidas = new Map();
export function usarCoordenadas(c) { coordenadas = c; medidas.clear(); }

function medir(cod) {
  const a = coordenadas[ORIGEN.cod], b = coordenadas[cod];
  if (!a || !b) return null;
  const rad = Math.PI / 180;
  const h = Math.sin(((b[0] - a[0]) * rad) / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(((b[1] - a[1]) * rad) / 2) ** 2;
  return Math.round(12742 * Math.asin(Math.sqrt(h)));
}

/** Provincia publicada o, si no la hay, la probable (la pone `provinciaProbable` al cargar, y no se guarda). */
export const provDe = (l) => l.cod_provincia ?? l.prov_probable ?? null;

/** Un anuncio del portal sin fecha, publicado hace 25 dias o mas: el plazo de pujas es de 20 dias naturales desde que se abre. */
export const quizaTerminada = (s, ahora = Date.now()) => delPortal(s) && !s.fin && !s.celebracion && !!s.publicada && ahora - Date.parse(s.publicada) >= 25 * 86_400_000;

/** Km en linea recta. Si solo se sabe la provincia se mide hasta su capital (aprox). */
export function distancia(l) {
  const aprox = !coordenadas[l.cod_municipio];
  const cod = aprox ? CAPITALES[provDe(l)] : l.cod_municipio;
  if (!cod) return null;
  if (!medidas.has(cod)) medidas.set(cod, medir(cod));
  const km = medidas.get(cod);
  return km == null ? null : { km, aprox };
}

/** Punto del mapa de un lote: { cod, lat, lon, aprox }. Sin municipio, la capital de provincia. */
export function situacion(l) {
  const aprox = !coordenadas[l.cod_municipio];
  const cod = aprox ? CAPITALES[provDe(l)] : l.cod_municipio, c = coordenadas[cod];
  return c ? { cod, lat: c[0], lon: c[1], aprox } : null;
}

/** Avisos sobre las lecturas: fuentes paradas mas de 48 h o con dos fallos seguidos. */
/** Los boletines son muchas webs en una fuente: que falle alguna no es que falle la fuente. */
const aMedias = (e) => e.fuente === 'boletines' && e.leidas > 0;
/** Boletines que no contestaron en la ultima lectura: [[provincia, motivo]]. */
export const boletinesCaidos = (errores) => (errores ?? '').split('\n').map((x) => x.match(/^(?!BOP-)([^:]+): (.+)$/)).filter(Boolean)
  .map(([, n, m]) => [n, /403/.test(m) ? 'Rechazó la conexión en la última lectura.' : /faltan días/.test(m) ? 'Se lee, pero pueden faltar anuncios de los días que estuvo sin leerse.' : /formato/.test(m) ? 'Su página ha cambiado y hay que revisarla.' : 'No contestó en la última lectura. Se reintenta en cada una.']);

/** Boletines que no se han podido leer ni una vez en dos dias. Cada lectura repasa los tres anteriores: un fallo suelto no pierde nada. */
export function boletinesSinLeer(ejecuciones, ahora = Date.now()) {
  const [ultima, ...antes] = ejecuciones.filter((e) => e.fuente === 'boletines').sort((a, b) => new Date(b.momento) - new Date(a.momento));
  const buenas = antes.filter((e) => e.leidas > 0 && ahora - new Date(e.momento) < 172_800_000).map((e) => new Set(boletinesCaidos(e.errores).map(([n]) => n)));
  return boletinesCaidos(ultima?.errores).filter(([n]) => !buenas.some((malos) => !malos.has(n)));
}

export const LOCAL = /ayuntamiento|ajuntament|concello|diputacio|cabildo|mancomunidad|\budala\b|entidad local|consell/;
/**
 * Como llegan las subastas de un organismo cuya web no se puede leer: { color, texto, detalle }.
 * `alertas`: null si los correos no estan conectados; `completas` si cubren toda España.
 * `pasadas`: ventas de ayuntamientos ya resueltas que llegaron de cada provincia, { cod: cuantas }.
 * `sana(fuente)` dice si esa fuente esta al dia y `nombre(fuente)` como se llama.
 */
export function caminoDe(via, subastas, sana, nombre, alertas = null, pasadas = {}) {
  if (via?.entero) return sana(via.por) ? { color: 'verde', texto: 'Llega', detalle: `Sus anuncios llegan por «${nombre(via.por)}».` } : { color: 'naranja', texto: 'Llega, con retraso', detalle: `Sus anuncios llegan por «${nombre(via.por)}», que hoy no está al día.` };
  const suyas = subastas.filter((s) => {
    const quien = sinAcentos(s.organismo);
    if (via?.es) return via.es.test(quien);
    return via?.provs && ['placsp', 'placsp_autonomicas', 'boletines', 'boe_api'].includes(s.fuente) && LOCAL.test(quien) && (s.lotes ?? []).some((l) => via.provs.includes(l.cod_provincia ?? l.detalles?.prov_organismo));
  });
  const solas = suyas.filter((s) => s.fuente !== 'boe_alertas' && s.fuente !== 'manual'), cuantas = (xs) => (xs.length === 1 ? 'hay 1 guardada' : `hay ${xs.length} guardadas`);
  const antes = (via?.provs ?? []).reduce((n, p) => n + (pasadas[p] ?? 0), 0);
  if (via?.provs && !solas.length && antes) return { color: 'naranja', texto: 'Llega en parte', detalle: `Las ventas que sus ayuntamientos publican en otros sitios sí llegan: ahora no hay ninguna abierta, pero en el último año ${antes === 1 ? 'llegó 1' : `llegaron ${antes}`}. Las que solo salgan en este boletín, no.` };
  if (via?.provs && via.boe && !solas.length) return { color: 'naranja', texto: 'Llega en parte', detalle: 'Las subastas que los organismos de aquí anuncian en el BOE sí llegan; ahora no hay ninguna guardada. Las que solo salgan en este boletín, no.' };
  if (via?.provs) return solas.length ? { color: 'naranja', texto: 'Llega en parte', detalle: `Las ventas que sus ayuntamientos publican en otros sitios sí llegan: ${cuantas(solas)}. Las que solo salgan en este boletín, no.` } : { color: 'rojo', texto: 'No llega', detalle: '' };
  if (via?.boe || via?.boletin) {
    const detalle = via.boletin ? `Publica sus subastas en el ${via.boletin}, que se lee cada día${suyas.length ? `: ${cuantas(suyas)}` : '. Ahora no hay ninguna guardada'}. El precio y el plazo están en el anuncio.`
      : `Anuncia sus subastas en el BOE, que se lee cada día${suyas.length ? `: ${cuantas(suyas)}` : '. Ahora no hay ninguna guardada'}. El anuncio trae el enlace, pero no dice qué se vende: eso lo completan las alertas del correo.`;
    return sana(via.boletin ? 'boletines' : 'boe_api') ? { color: 'verde', texto: 'Llega', detalle } : { color: 'naranja', texto: 'Llega, con retraso', detalle };
  }
  if (via?.portal && alertas) {
    if (!sana('boe_alertas')) return { color: 'naranja', texto: 'Llega, con retraso', detalle: 'Subasta en el portal del BOE. Llega con las alertas del correo, que hoy no están al día.' };
    return alertas.completas ? { color: 'verde', texto: 'Llega', detalle: `Subasta en el portal del BOE y llega con las alertas del correo${suyas.length ? `: ${cuantas(suyas)}` : ''}.` }
      : { color: 'naranja', texto: 'Llega en parte', detalle: `Subasta en el portal del BOE: llega lo que cubren tus alertas del correo${suyas.length ? `; ${cuantas(suyas)}` : ''}.` };
  }
  if (via?.portal) return { color: 'naranja', texto: 'Con las alertas', detalle: `Subasta en el portal del BOE: llega cuando pegas las alertas del correo${suyas.length ? `; ${cuantas(suyas)}` : ''}.` };
  if (via?.por) return { color: 'naranja', texto: 'Llega en parte', detalle: `Llega lo que se publica en «${nombre(via.por)}».` };
  if (solas.length) { const f = solas[0].fuente; return sana(f) ? { color: 'verde', texto: 'Llega', detalle: `Sus ventas llegan por «${nombre(f) ?? "otra vía"}»: ${cuantas(solas)}.` } : { color: 'naranja', texto: 'Llega, con retraso', detalle: `Sus ventas llegan por «${nombre(f) ?? "otra vía"}», que hoy no está al día.` }; }
  if (suyas.length) return { color: 'naranja', texto: 'Con las alertas', detalle: `Llega con las alertas del correo: ${cuantas(suyas)}.` };
  if (via?.parte) return { color: 'naranja', texto: 'Llega en parte', detalle: via.parte };
  return { color: 'rojo', texto: 'No llega', detalle: '' };
}

/** Las que se leyeron y ya no: su ultimo fallo no es un aviso. */
const RETIRADAS = ['bizkaia', 'caceres'];
export function problemasDeFuentes(ejecuciones, ahora = Date.now()) {
  const porFuente = new Map();
  for (const e of ejecuciones.filter((x) => !RETIRADAS.includes(x.fuente)).sort((a, b) => new Date(b.momento) - new Date(a.momento))) porFuente.set(e.fuente, [...(porFuente.get(e.fuente) ?? []), e]);
  return [...porFuente].flatMap(([fuente, [a, b]]) => {
    const dias = Math.floor((ahora - new Date(a.momento)) / 86_400_000);
    return dias >= 2 ? [{ fuente, dias }] : a.errores && b?.errores && !aMedias(a) ? [{ fuente, dias: 0 }] : [];
  });
}

/** Semaforo de una fuente para el panel: { color, texto }. `pedida`: cuando se pidio leerla, si se pidio. */
export function semaforo(ejecuciones, fuente, pedida = null, ahora = Date.now()) {
  const [a, b] = ejecuciones.filter((e) => e.fuente === fuente).sort((x, y) => new Date(y.momento) - new Date(x.momento));
  const horas = (f) => (ahora - new Date(f)) / 3_600_000;
  if (pedida && !(a && new Date(a.momento) > new Date(pedida))) return horas(pedida) < 1 ? { color: 'naranja', texto: 'Sincronizando', espera: true } : { color: 'rojo', texto: 'Se pidió y no ha respondido' };
  if (!a) return { color: 'naranja', texto: 'Sin leer todavía' };
  if (horas(a.momento) >= 48) return { color: 'rojo', texto: `Parada, ${Math.floor(horas(a.momento) / 24)} días sin leerse` };
  if (a.errores) return !a.leidas || (b?.errores && !aMedias(a)) ? { color: 'rojo', texto: 'No funciona' } : { color: 'naranja', texto: 'Leída a medias' };
  return horas(a.momento) > 20 ? { color: 'naranja', texto: 'Pendiente de leer' } : { color: 'verde', texto: 'Al día' };
}

const centimos =(n) => Math.round(n * 100) / 100;
const delPortal = (s) => /^SUB-/.test(s.id_oficial ?? '');

/** Donde empieza la puja: { valor, nota } o null si no se publica. */
export function salida(s, l) {
  if (l.puja_minima != null) return { valor: Number(l.puja_minima), nota: 'Puja mínima del anuncio.' };
  if (l.valor_subasta == null) return null;
  const tipo = Number(l.valor_subasta);
  // Reglamento de recaudacion de la Seguridad Social (RD 1415/2004), articulos 117 y 120.
  if (s.fuente === 'seg_social') return { valor: centimos(tipo * 0.75), nota: 'En el acto se puja de viva voz por encima del 75 % del tipo de subasta. En sobre cerrado, antes del acto, se puede ofrecer menos, aunque puede que no se adjudique.' };
  // En el portal del BOE el valor de subasta no es un minimo para pujar.
  if (delPortal(s)) return null;
  return { valor: tipo, nota: 'Tipo de licitación del anuncio.' };
}

/** Deposito para participar: { valor, nota, calculado } o null si no se publica. */
export function deposito(s, l) {
  if (l.deposito != null) return { valor: Number(l.deposito), nota: 'Depósito del anuncio.' };
  if (l.valor_subasta == null) return null;
  const tipo = Number(l.valor_subasta);
  if (s.fuente === 'seg_social') return { valor: centimos(tipo * 0.25), calculado: true, nota: `Es el 25 % del tipo de subasta, con cheque conformado y sobre cerrado antes del acto. Si lo pones en el mismo acto es el 30 %: ${centimos(tipo * 0.3).toLocaleString('es-ES', { useGrouping: 'always' })} €.` };
  // Judiciales: articulos 647 y 669 de la Ley de Enjuiciamiento Civil, desde el 3 de abril de 2025.
  if (/^SUB-JA/.test(s.id_oficial)) {
    if (l.tipo === 'sin_clasificar') return null; // sin saber si es un inmueble no se sabe el porcentaje
    const pct = l.tipo === 'inmueble' ? 20 : 10;
    return { valor: centimos(Math.max(1000, tipo * pct / 100)), calculado: true, nota: `Calculado: el ${pct} % del valor de subasta, con un mínimo de 1.000 €. El juzgado puede cambiarlo y los procedimientos antiguos pedían el 5 %. Confírmalo en el anuncio.` };
  }
  if (delPortal(s)) return { valor: centimos(tipo * 0.05), calculado: true, nota: 'Calculado con el 5 % habitual en el Portal de Subastas. Confírmalo en el anuncio.' };
  return null;
}

export const FILTRO_VACIO = { q: '', clase: '', dist: '', ccaa: '', prov: '', muni: '', min: '', max: '', dep: '', sup: '', supmax: '', m2: '', marca: '', mod: '', anio: '', aniomax: '', kmmin: '', km: '', comb: '', plazo: '', estado: 'en_curso', entera: '', llaves: '', docs: '', libre: '', dato: '', foto: '', fav: '', unidad: '', orden: 'cerca' };
export const sinAcentos = (s) => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
export const precioDe = (s, l) => salida(s, l)?.valor ?? (l.valor_subasta == null ? null : Number(l.valor_subasta));

/**
 * true: cumple todo; false: hay un dato publicado que no cumple;
 * null: lo publicado cumple, pero falta algun dato de los que se filtran.
 */
export function cumple(s, l, f, ccaaDe) {
  const d = l.detalles ?? {};
  let falta = false;
  const mirar = (puesto, dato, ok) => {
    if (puesto === '' || puesto == null) return true;
    if (dato == null || dato === '') return (falta = true);
    return ok(dato);
  };
  const desde = (x, k) => mirar(f[k], x, (v) => Number(v) >= Number(f[k]));
  const hasta = (x, k) => mirar(f[k], x, (v) => Number(v) <= Number(f[k]));
  const igual = (x, k) => mirar(f[k], x, (v) => sinAcentos(v) === sinAcentos(f[k]));
  const precio = precioDe(s, l);
  const bien = desde(precio, 'min') && hasta(precio, 'max') && hasta(deposito(s, l)?.valor, 'dep')
    && hasta(distancia(l)?.km, 'dist') && igual(ccaaDe(provDe(l)), 'ccaa') && igual(provDe(l), 'prov')
    // Con la provincia publicada y otra distinta, el municipio ya no puede ser.
    && (!f.muni || !l.cod_provincia || l.cod_provincia === f.muni.slice(0, 2)) && igual(l.cod_municipio, 'muni')
    && desde(d.superficie, 'sup') && hasta(d.superficie, 'supmax') && hasta(precio && d.superficie ? precio / d.superficie : null, 'm2')
    && desde(d.anio, 'anio') && hasta(d.anio, 'aniomax') && desde(d.kilometros, 'kmmin') && hasta(d.kilometros, 'km')
    && igual(d.marca, 'marca') && igual(d.combustible, 'comb')
    && mirar(f.mod, d.modelo, (v) => sinAcentos(v).includes(sinAcentos(f.mod).trim()))
    && mirar(f.llaves, d.llaves, (v) => v === 'Sí') && mirar(f.docs, d.documentacion, (v) => v === 'Sí')
    && mirar(f.libre, d.cargas, (v) => Number(v) === 0)
    && (!f.entera || !(d.parte || d.derecho));
  return bien ? (falta ? null : true) : false;
}
