import { datos, MODO_PRUEBA } from './datos.js?v=2';
import { SUBTIPOS, subtipo, ilustracion, clasesDe, refCatastral, exterior, usarClaveGoogle, probarClave, situar, aerea, reducir } from './imagenes.js?v=2';

const DIA = 86_400_000;
const MAX_FOTOS = 8;
const app = document.getElementById('app');
const TIPOS = { inmueble: 'Inmueble', vehiculo: 'Vehículo', pertenencia: 'Pertenencia', sin_clasificar: 'Por clasificar' };
const FUENTES = { boe_api: 'Anuncios del BOE', boe_alertas: 'Alertas del Portal de Subastas', aeat: 'Agencia Tributaria', seg_social: 'Seguridad Social', atc: 'Agència Tributària de Catalunya', manual: 'Alta manual' };
const SECCIONES = {
  inicio: { nombre: 'Inicio' },
  inmuebles: { nombre: 'Inmuebles', tipo: 'inmueble', ambito: 'Cataluña', dibujo: 'vivienda' },
  vehiculos: { nombre: 'Vehículos', tipo: 'vehiculo', ambito: 'Toda España', dibujo: 'coche' },
  pertenencias: { nombre: 'Pertenencias', tipo: 'pertenencia', ambito: 'Cataluña', dibujo: 'joyas' },
  clasificar: { nombre: 'Por clasificar', tipo: 'sin_clasificar' },
  favoritas: { nombre: 'Favoritas' },
  fuentes: { nombre: 'Fuentes' },
};

let subastas = [];
let fotos = [];
let provincias = [];
let municipios = new Map();
const filtros = {}; // por seccion
let claveMapas = '';
let panelAbierto = matchMedia('(min-width: 961px)').matches;

// ---------------------------------------------------------------- Utilidades
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const urlSegura = (u) => (/^https?:\/\//i.test(u ?? '') ? esc(u) : null);
const eur = (n) => (n == null ? null : new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', minimumFractionDigits: Number.isInteger(Number(n)) ? 0 : 2, maximumFractionDigits: 2, useGrouping: 'always' }).format(n));
const zona = { timeZone: 'Europe/Madrid' };
const fecha = (f) => (f ? new Intl.DateTimeFormat('es-ES', { ...zona, day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(f)) : null);
const diaCorto = (f) => (f ? new Intl.DateTimeFormat('es-ES', { ...zona, day: 'numeric', month: 'short' }).format(new Date(f)) : null);
const miles = (n) => Number(n).toLocaleString('es-ES', { useGrouping: 'always' });
const sinAcentos = (s) => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
const provincia = (cod) => provincias.find((p) => p.cod === cod);
const buscarSubasta = (id) => subastas.find((s) => s.id === Number(id));
const fotosDe = (id) => fotos.filter((f) => f.subasta_id === id);
const nombreLugar = (l) => {
  const p = provincia(l.cod_provincia)?.nombre;
  const m = municipios.get(l.cod_municipio);
  return m && p && m !== p ? `${m}, ${p}` : m ?? p ?? 'Ubicación por revisar';
};

/** Aviso breve. `boton` es opcional: { texto, accion, id }. */
function avisar(texto, error = false, boton = null) {
  const a = document.getElementById('aviso');
  a.innerHTML = `<span>${esc(texto)}</span>${boton ? `<button data-accion="${boton.accion}" data-id="${boton.id}">${esc(boton.texto)}</button>` : ''}`;
  a.className = error ? 'visible error' : 'visible';
  clearTimeout(avisar.t);
  avisar.t = setTimeout(() => (a.className = ''), error || boton ? 7000 : 3000);
}

const intentar = async (fn) => {
  try { return await fn(); } catch (e) { console.error(e); avisar(`No se ha podido completar: ${e.message}`, true); }
};

const cierre = (s) => Math.max(...[s.fin, s.celebracion].filter(Boolean).map((f) => +new Date(f)), -Infinity);
const limite = (s) => (s.fin ?? s.celebracion ? +new Date(s.fin ?? s.celebracion) : null);

function estado(s) {
  if (s.estado !== 'activa') return s.estado;
  const c = cierre(s);
  if (c === -Infinity) return 'sin fecha';
  if (c < Date.now()) return 'finalizada';
  if (s.fin && new Date(s.fin) < Date.now()) return 'plazo cerrado';
  if (s.inicio && new Date(s.inicio) > Date.now()) return 'próxima';
  return 'abierta';
}
const terminada = (s) => ['finalizada', 'cancelada'].includes(estado(s));

function plazo(s) {
  const e = estado(s);
  if (e === 'sin fecha') return { texto: 'Fecha por confirmar', clase: '' };
  if (e === 'próxima') return { texto: `Abre el ${diaCorto(s.inicio)}`, clase: '' };
  if (e === 'plazo cerrado') return { texto: `Plazo cerrado, acto el ${diaCorto(s.celebracion)}`, clase: 'apagado' };
  if (e !== 'abierta') return { texto: e[0].toUpperCase() + e.slice(1), clase: 'apagado' };
  const ms = limite(s) - Date.now();
  const d = Math.floor(ms / DIA), h = Math.floor((ms % DIA) / 3_600_000), m = Math.floor((ms % 3_600_000) / 60_000);
  return { texto: d ? `Quedan ${d} d ${h} h` : h ? `Quedan ${h} h ${m} min` : `Quedan ${m} min`, clase: ms < 2 * DIA ? 'urgente' : '' };
}

function diasParaBorrar(s) {
  if (estado(s) !== 'finalizada') return null;
  return Math.max(0, Math.ceil((cierre(s) + 30 * DIA - Date.now()) / DIA));
}

const clavesDe = (l) => {
  const d = l.detalles ?? {};
  return [d.superficie && `${miles(d.superficie)} m²`, d.anio, d.kilometros && `${miles(d.kilometros)} km`, d.combustible].filter(Boolean);
};

// ---------------------------------------------------------------- Marco
function marco(seccion, contenido, clase = '') {
  const pendientes = subastas.filter((s) => s.lotes.some((l) => l.tipo === 'sin_clasificar') && !terminada(s)).length;
  app.innerHTML = `
    ${MODO_PRUEBA ? '<p class="prueba">Modo de prueba: los anuncios marcados como EJEMPLO son inventados. Lo que cambies se guarda solo en este navegador.</p>' : ''}
    <header>
      <a class="marca" href="#/inicio">Subastas</a>
      <nav aria-label="Secciones">${Object.entries(SECCIONES).map(([k, s]) => `<a href="#/${k}" ${k === seccion ? 'aria-current="page"' : ''}>${s.nombre}${k === 'clasificar' && pendientes ? ` <span class="num">${pendientes}</span>` : ''}</a>`).join('')}</nav>
      <div class="acciones"><a class="boton" href="#/nueva">Añadir subasta</a><button class="enlace" data-accion="salir">${MODO_PRUEBA ? 'Reiniciar prueba' : 'Salir'}</button></div>
    </header>
    <main class="${clase}">${contenido}</main>`;
  const nav = app.querySelector('nav'), actual = nav.querySelector('[aria-current]');
  if (actual) nav.scrollLeft = actual.offsetLeft - nav.offsetLeft - 20;
}

/** Portada de una subasta: foto propia, fachada del Catastro o ilustracion. */
function portada(s, l) {
  const elegida = s.seguimiento?.portada ?? '';
  const propias = fotosDe(s.id);
  const propia = propias.find((f) => elegida === `foto:${f.id}`) ?? (['catastro', 'google'].includes(elegida) ? null : propias[0]);
  const dibujo = ilustracion(subtipo(s, l), l.tipo);
  if (propia) return `<img src="${esc(propia.datos)}" alt="">`;
  const ref = s.lotes.map(refCatastral).find(Boolean);
  return ref ? `${dibujo}<img alt="" hidden data-exterior="${ref}" data-elegida="${esc(elegida)}" data-opcional>` : dibujo;
}
// Las fotos de exterior se piden solo cuando la tarjeta se acerca a la pantalla.
const vigia = new IntersectionObserver((entradas) => {
  for (const { target: img, isIntersecting } of entradas) {
    if (!isIntersecting) continue;
    vigia.unobserve(img);
    const hueco = img.querySelector('img[data-exterior]');
    if (hueco) ponerExterior(hueco);
  }
}, { rootMargin: '300px' });
new MutationObserver(() => {
  for (const img of document.querySelectorAll('img[data-exterior]:not([data-visto])')) { img.dataset.visto = ''; vigia.observe(img.parentElement); }
}).observe(app, { childList: true, subtree: true });

async function ponerExterior(img) {
  const xs = await exterior(img.dataset.exterior);
  const x = xs.find((y) => y.origen === img.dataset.elegida) ?? xs[0];
  if (x) { img.src = x.src; img.hidden = false; }
}

const tieneFoto = (s) => fotosDe(s.id).length > 0 || s.lotes.some(refCatastral);

function tarjeta(s, tipo) {
  const lotes = tipo ? s.lotes.filter((l) => l.tipo === tipo) : s.lotes;
  const l = lotes[0] ?? s.lotes[0];
  const p = plazo(s);
  const precios = lotes.map((x) => x.valor_subasta).filter((x) => x != null).map(Number);
  const clase = SUBTIPOS[l.tipo]?.[subtipo(s, l)]?.[0] ?? TIPOS[l.tipo];
  const claves = [clase, ...clavesDe(l), lotes.length > 1 && `${lotes.length} lotes`].filter(Boolean);
  const fav = !!s.seguimiento?.favorita;
  return `<li class="tarjeta">
    <a href="#/subasta/${s.id}">
      <span class="foto">${portada(s, l)}<span class="plazo ${p.clase}">${esc(p.texto)}</span></span>
      <span class="cuerpo">
        <span class="precio">${precios.length ? (precios.length > 1 ? '<small>Desde</small> ' : '') + eur(Math.min(...precios)) : 'Sin precio'}</span>
        <strong>${esc(s.titulo)}</strong>
        <span class="lugar">${l.tipo === 'sin_clasificar' ? esc(s.organismo) : esc(nombreLugar(l))}</span>
        <span class="claves">${claves.map((c) => `<span>${esc(c)}</span>`).join('')}</span>
      </span>
    </a>
    <button class="estrella" data-accion="favorita" data-id="${s.id}" aria-pressed="${fav}" aria-label="Favorita: ${esc(s.titulo)}">${fav ? '★' : '☆'}</button>
  </li>`;
}

const rejilla = (lista, tipo, vacio) => (lista.length ? `<ul class="rejilla">${lista.map((s) => tarjeta(s, tipo)).join('')}</ul>` : `<p class="vacio">${vacio}</p>`);
const porCierre = (a, b) => (cierre(a) === -Infinity ? 1e15 : cierre(a)) - (cierre(b) === -Infinity ? 1e15 : cierre(b)) || b.id - a.id;

// ---------------------------------------------------------------- Inicio
function inicio() {
  const vivas = subastas.filter((s) => !terminada(s));
  const conocidas = vivas.filter((s) => s.lotes.some((l) => l.tipo !== 'sin_clasificar'));
  const cuenta = (t) => vivas.filter((s) => s.lotes.some((l) => l.tipo === t)).length;
  const pronto = conocidas.filter((s) => estado(s) === 'abierta' && limite(s) - Date.now() < 7 * DIA).sort(porCierre).slice(0, 8);
  const nuevas = conocidas.filter((s) => !pronto.includes(s)).sort((a, b) => new Date(b.creada) - new Date(a.creada)).slice(0, 8);
  const pendientes = cuenta('sin_clasificar');
  marco('inicio', `
    <h1>¿Qué quieres buscar?</h1>
    <ul class="puertas">${['inmuebles', 'vehiculos', 'pertenencias'].map((k) => {
      const x = SECCIONES[k];
      return `<li><a href="#/${k}">${ilustracion(x.dibujo, x.tipo)}<span><b>${x.nombre}</b><small>${plural(cuenta(x.tipo), 'subasta', 'subastas')} en ${x.ambito === 'Cataluña' ? 'Cataluña' : 'toda España'}</small></span></a></li>`;
    }).join('')}</ul>
    ${pendientes ? `<p class="banda"><span>${plural(pendientes, 'anuncio no dice', 'anuncios no dicen')} qué se subasta. Clasifícalos para que aparezcan en su sección.</span><a class="boton suave" href="#/clasificar">Clasificar</a></p>` : ''}
    ${pronto.length ? `<h2>Terminan esta semana</h2>${rejilla(pronto)}` : ''}
    <h2>Últimas añadidas</h2>${rejilla(nuevas, null, 'Todavía no hay subastas clasificadas.')}`);
}

// ---------------------------------------------------------------- Listados y filtros
const FILTRO_VACIO = { q: '', clase: '', ccaa: '', prov: '', muni: '', min: '', max: '', sup: '', marca: '', anio: '', km: '', comb: '', plazo: '', estado: 'en_curso', foto: '', fav: '', unidad: '', orden: 'cierre' };
const PLAZOS = { 2: '48 horas', 7: '7 días', 30: '30 días' };
const ESTADOS = { en_curso: 'En curso', abiertas: 'Abiertas a pujas', proximas: 'Próximas', terminadas: 'Terminadas', todas: 'Todas' };

function pasaLote(s, l, f) {
  const d = l.detalles ?? {};
  const tope = (campo, valor, cmp) => valor === '' || (campo != null && campo !== '' && cmp(Number(campo), Number(valor)));
  const menor = (a, b) => a <= b, mayor = (a, b) => a >= b;
  return (!f.clase || subtipo(s, l) === f.clase)
    && (!f.prov || l.cod_provincia === f.prov)
    && (!f.muni || l.cod_municipio === f.muni)
    && (!f.ccaa || provincia(l.cod_provincia)?.ccaa === f.ccaa)
    && tope(l.valor_subasta, f.min, mayor) && tope(l.valor_subasta, f.max, menor)
    && tope(d.superficie, f.sup, mayor) && tope(d.anio, f.anio, mayor) && tope(d.kilometros, f.km, menor)
    && (!f.marca || sinAcentos(d.marca) === f.marca)
    && (!f.comb || sinAcentos(d.combustible) === f.comb);
}

function filtrar(tipo, f) {
  const palabras = sinAcentos(f.q).split(/\s+/).filter(Boolean);
  const r = subastas.filter((s) => {
    const e = estado(s);
    if (f.estado === 'en_curso' && terminada(s)) return false;
    if (f.estado === 'terminadas' && !terminada(s)) return false;
    if (f.estado === 'abiertas' && e !== 'abierta') return false;
    if (f.estado === 'proximas' && e !== 'próxima') return false;
    if (f.plazo && !(limite(s) > Date.now() && limite(s) - Date.now() <= Number(f.plazo) * DIA)) return false;
    if (f.fav && !s.seguimiento?.favorita) return false;
    if (f.foto && !tieneFoto(s)) return false;
    if (f.unidad && s.organismo !== f.unidad) return false;
    const comun = [s.titulo, s.organismo, s.id_oficial].join(' ');
    return s.lotes.some((l) => {
      if (l.tipo !== tipo || !pasaLote(s, l, f)) return false;
      const texto = sinAcentos([comun, l.descripcion, nombreLugar(l), SUBTIPOS[tipo]?.[subtipo(s, l)]?.[0], ...Object.values(l.detalles ?? {})].join(' '));
      return palabras.every((w) => texto.includes(w));
    });
  });
  const precio = (s) => Math.min(...s.lotes.filter((l) => l.tipo === tipo && l.valor_subasta != null).map((l) => Number(l.valor_subasta)));
  const orden = {
    cierre: porCierre,
    nuevas: (a, b) => new Date(b.creada) - new Date(a.creada) || b.id - a.id,
    barato: (a, b) => (precio(a) === precio(b) ? porCierre(a, b) : precio(a) - precio(b)),
    caro: (a, b) => (precio(a) === precio(b) ? porCierre(a, b) : !isFinite(precio(a)) ? 1 : !isFinite(precio(b)) ? -1 : precio(b) - precio(a)),
  };
  return r.sort(orden[f.orden] ?? porCierre);
}

const opcion = (valor, texto, actual) => `<option value="${esc(valor)}" ${String(valor) === String(actual) ? 'selected' : ''}>${esc(texto)}</option>`;
const opciones = (obj, actual) => Object.entries(obj).map(([v, t]) => opcion(v, t, actual)).join('');

/** Valores que existen de verdad en los datos: [clave, texto]. */
function presentes(tipo, leer) {
  const m = new Map();
  for (const s of subastas) for (const l of s.lotes) {
    if (l.tipo !== tipo) continue;
    const x = leer(l);
    if (x?.[0]) m.set(x[0], x[1]);
  }
  return [...m].sort((a, b) => a[1].localeCompare(b[1], 'es'));
}

function camposFiltro(tipo, f) {
  const lista = (nombre, titulo, todos, xs) => `<label>${titulo}<select name="${nombre}">${opcion('', todos, f[nombre])}${xs.map(([v, t]) => opcion(v, t, f[nombre])).join('')}</select></label>`;
  const num = (nombre, titulo, extra = 'step="any"') => `<label>${titulo}<input type="number" inputmode="numeric" min="0" ${extra} name="${nombre}" value="${esc(f[nombre])}"></label>`;
  const comunes = `<label>Estado<select name="estado">${opciones(ESTADOS, f.estado)}</select></label>
    <label>Terminan en<select name="plazo">${opcion('', 'Cualquier fecha', f.plazo)}${opciones(PLAZOS, f.plazo)}</select></label>`;
  if (tipo === 'sin_clasificar') {
    return lista('unidad', 'Organismo', 'Todos', [...new Set(subastas.filter((s) => s.lotes.some((l) => l.tipo === tipo)).map((s) => s.organismo).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es')).map((o) => [o, o]));
  }
  const provs = provincias.filter((p) => (tipo === 'vehiculo' ? !f.ccaa || p.ccaa === f.ccaa : p.ccaa === 'Cataluña')).map((p) => [p.cod, p.nombre]);
  const munis = presentes(tipo, (l) => (!f.prov || l.cod_provincia === f.prov) && (!f.ccaa || provincia(l.cod_provincia)?.ccaa === f.ccaa) && [l.cod_municipio, municipios.get(l.cod_municipio) ?? '']);
  const detalle = (k) => presentes(tipo, (l) => l.detalles?.[k] && [sinAcentos(l.detalles[k]), String(l.detalles[k])]);
  return `
    ${tipo === 'vehiculo' ? lista('ccaa', 'Comunidad', 'Todas', [...new Set(provincias.map((p) => p.ccaa))].sort((a, b) => a.localeCompare(b, 'es')).map((c) => [c, c])) : ''}
    ${lista('prov', 'Provincia', 'Todas', provs)}
    ${lista('muni', 'Municipio', 'Todos', munis)}
    <fieldset class="par"><legend>Valor de subasta (€)</legend>${num('min', 'Desde')}${num('max', 'Hasta')}</fieldset>
    ${tipo === 'inmueble' ? num('sup', 'Superficie mínima (m²)') : ''}
    ${tipo === 'vehiculo' ? `${lista('marca', 'Marca', 'Todas', detalle('marca'))}<fieldset class="par"><legend>Antigüedad y uso</legend>${num('anio', 'Año desde', 'max="2100"')}${num('km', 'Km hasta')}</fieldset>${lista('comb', 'Combustible', 'Todos', detalle('combustible'))}` : ''}
    ${comunes}
    <label class="marca-si"><input type="checkbox" name="foto" value="1" ${f.foto ? 'checked' : ''}>Solo con foto</label>
    <label class="marca-si"><input type="checkbox" name="fav" value="1" ${f.fav ? 'checked' : ''}>Solo favoritas</label>`;
}

/** Etiquetas de los filtros puestos, para verlos y quitarlos de un toque. */
function activos(tipo, f) {
  const t = {
    q: (v) => `“${v}”`, clase: (v) => SUBTIPOS[tipo][v][0], prov: (v) => provincia(v)?.nombre, muni: (v) => municipios.get(v), ccaa: (v) => v, unidad: (v) => v,
    min: (v) => `Desde ${eur(v)}`, max: (v) => `Hasta ${eur(v)}`, sup: (v) => `Desde ${miles(v)} m²`, marca: (v) => v[0].toUpperCase() + v.slice(1), anio: (v) => `Desde ${v}`, km: (v) => `Hasta ${miles(v)} km`,
    comb: (v) => v[0].toUpperCase() + v.slice(1), plazo: (v) => `Terminan en ${PLAZOS[v]}`, estado: (v) => ESTADOS[v], foto: () => 'Con foto', fav: () => 'Favoritas',
  };
  return Object.keys(t).filter((k) => f[k] !== FILTRO_VACIO[k]).map((k) => [k, t[k](f[k])]);
}

function listado(clave) {
  const { nombre, tipo, ambito } = SECCIONES[clave];
  const f = (filtros[clave] ??= { ...FILTRO_VACIO, orden: tipo === 'sin_clasificar' ? 'nuevas' : 'cierre' });
  const clases = SUBTIPOS[tipo];
  marco(clave, `
    <h1>${nombre}</h1>
    <p class="ambito">${ambito ?? 'Estos anuncios no dicen qué se subasta. Ábrelos en el portal oficial y elige qué son: pasarán a su sección.'}</p>
    <form class="catalogo" data-form="filtros" data-seccion="${clave}">
      ${clases ? `<fieldset class="clases"><legend class="oculto">Clase de bien</legend>
        <label><input type="radio" name="clase" value="" ${f.clase ? '' : 'checked'}><span class="todas">Todo</span></label>
        ${clasesDe(tipo).map(([k, t]) => `<label><input type="radio" name="clase" value="${k}" ${f.clase === k ? 'checked' : ''}><span>${ilustracion(k, tipo)}${t}</span></label>`).join('')}</fieldset>` : ''}
      <div class="barra">
        <label class="buscar"><span class="oculto">Buscar</span><input type="search" name="q" value="${esc(f.q)}" placeholder="${{ inmueble: 'Buscar por calle, municipio, organismo…', vehiculo: 'Buscar por marca, modelo, ciudad…' }[tipo] ?? 'Buscar…'}"></label>
        <label class="ordenar"><span class="oculto">Ordenar</span><select name="orden">${opciones(tipo === 'sin_clasificar' ? { nuevas: 'Más recientes' } : { cierre: 'Terminan antes', nuevas: 'Más recientes', barato: 'Precio: de menor a mayor', caro: 'Precio: de mayor a menor' }, f.orden)}</select></label>
        <button type="button" class="boton suave" data-accion="panel" aria-expanded="${panelAbierto}" aria-controls="panel">Filtros</button>
      </div>
      <div class="columnas">
        <div class="panel" id="panel" ${panelAbierto ? '' : 'hidden'}>${camposFiltro(tipo, f)}</div>
        <div id="resultados"></div>
      </div>
    </form>`, 'amplio');
  pintarResultados(clave);
}

function pintarResultados(clave) {
  const { tipo } = SECCIONES[clave];
  const f = filtros[clave];
  const r = filtrar(tipo, f);
  const puestos = activos(tipo, f);
  document.getElementById('resultados').innerHTML = `
    <div class="cuenta"><span role="status">${plural(r.length, 'resultado', 'resultados')}</span>
      ${puestos.map(([k, t]) => `<button type="button" class="ficha-filtro" data-accion="quitar-filtro" data-seccion="${clave}" data-campo="${k}" aria-label="Quitar filtro ${esc(t)}">${esc(t)} ×</button>`).join('')}
      ${puestos.length ? `<button type="button" class="enlace" data-accion="limpiar" data-seccion="${clave}">Quitar todos</button>` : ''}</div>
    ${tipo === 'sin_clasificar' ? pendientesHtml(r) : rejilla(r, tipo, puestos.length ? 'Ninguna subasta cumple estos filtros. Prueba a quitar alguno.' : 'Todavía no hay subastas en esta sección. Aparecerán al clasificarlas o añadirlas.')}`;
}

function pendientesHtml(lista) {
  if (!lista.length) return '<p class="vacio">No queda nada por clasificar.</p>';
  return `<ul class="pendientes">${lista.map((s) => {
    const enlace = urlSegura(s.enlace);
    return `<li><div><a href="#/subasta/${s.id}"><strong>${esc(s.titulo)}</strong></a><span>${esc(s.organismo)}${s.publicada ? `, publicada el ${diaCorto(s.publicada)}` : ''}</span></div>
      <div class="decidir">${enlace ? `<a class="boton suave" href="${enlace}" target="_blank" rel="noopener noreferrer">Ver anuncio</a>` : ''}
        ${['inmueble', 'vehiculo', 'pertenencia'].map((t) => `<button type="button" class="opcion" data-accion="clasificar" data-id="${s.id}" data-tipo="${t}">${TIPOS[t]}</button>`).join('')}
        <button type="button" class="enlace" data-accion="descartar" data-id="${s.id}">Descartar</button></div></li>`;
  }).join('')}</ul>`;
}

function favoritas() {
  const r = subastas.filter((s) => s.seguimiento?.favorita).sort(porCierre);
  marco('favoritas', `<h1>Favoritas</h1><p class="ambito">${r.length ? plural(r.length, 'subasta guardada', 'subastas guardadas') : ''}</p>${rejilla(r, null, 'Pulsa la estrella de una subasta para guardarla aquí.')}`, 'amplio');
}

// ---------------------------------------------------------------- Ficha
const fila = (k, v) => (v == null || v === '' ? '' : `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`);

const mesFoto = (f) => { const [a, m] = f.split('-'); return m ? new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric' }).format(new Date(a, m - 1, 15)) : a; };
let imagenes = []; // las de la ficha abierta: { src, pie, clave, foto, punto }

function galeria(s) {
  const l = [...s.lotes].sort((a, b) => a.numero - b.numero)[0];
  return `<section class="galeria" aria-label="Imágenes" data-id="${s.id}">
    <figure><div class="grande">${ilustracion(subtipo(s, l), l.tipo)}<img id="grande" alt="" hidden><span class="punto" hidden></span></div><figcaption id="pie"></figcaption></figure>
    <div class="miniaturas"><span id="minis"></span>
      ${fotosDe(s.id).length < MAX_FOTOS ? `<label class="subir"><input type="file" accept="image/*" multiple data-fotos="${s.id}"><span>Añadir fotos</span></label>` : ''}</div>
    <p class="ayuda"><button type="button" class="enlace" data-accion="portada" hidden>Usar como portada</button> <button type="button" class="enlace" data-accion="quitar-foto" hidden>Quitar esta foto</button> <span>También puedes pegar aquí una imagen copiada, con Ctrl+V.</span></p>
  </section>`;
}

/** Reune las fotos propias, las del exterior y la vista aerea, con la portada delante. */
async function prepararGaleria(id) {
  const caja = document.querySelector('.galeria');
  const s = buscarSubasta(id);
  const propias = fotosDe(id).map((f) => ({ src: f.datos, pie: 'Tu foto', clave: `foto:${f.id}`, foto: f.id }));
  imagenes = propias;
  pintarMiniaturas(s);
  const refs = [...new Map(s.lotes.filter(refCatastral).map((l) => [refCatastral(l).slice(0, 14), l])).values()];
  const oficiales = [], aereas = [];
  await Promise.all(refs.map(async (l, i) => {
    const ref = refCatastral(l), lote = s.lotes.length > 1 ? `Lote ${l.numero}. ` : '';
    const [fotosFuera, sitio] = await Promise.all([exterior(ref), situar(ref)]);
    oficiales[i] = fotosFuera.map((x) => ({ src: x.src, clave: x.origen, pie: `${lote}${x.nombre}${x.fecha ? `, ${mesFoto(x.fecha)}` : ', sin fecha'}. ${x.credito}` }));
    if (!sitio) return;
    const paseo = `<a href="https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${sitio.lat},${sitio.lon}" target="_blank" rel="noopener noreferrer">Pasear en Street View</a>`;
    const mapa = document.querySelector(`[data-mapa="${ref}"]`);
    // Las condiciones de Google en Europa no dejan juntar sus fotos con ningun mapa.
    if (fotosFuera.some((x) => x.origen === 'google')) { if (mapa) mapa.innerHTML = paseo; return; }
    aereas[i] = { src: aerea(sitio), punto: true, pie: `${lote}Vista aérea. PNOA CC-BY 4.0 scne.es` };
    if (mapa) mapa.innerHTML = `<a href="https://www.google.com/maps/search/?api=1&query=${sitio.lat},${sitio.lon}" target="_blank" rel="noopener noreferrer">Abrir en el mapa</a> ${paseo}${sitio.direccion ? `<span>Dirección en el Catastro: ${esc(sitio.direccion)}</span>` : ''}`;
  }));
  if (!caja.isConnected || !refs.length) return;
  imagenes = [...propias, ...oficiales.flat(), ...aereas.filter(Boolean)];
  pintarMiniaturas(s);
}

function refrescarGaleriaVacia() {
  document.getElementById('minis').innerHTML = '';
  document.getElementById('grande').hidden = true;
  document.querySelector('.punto').hidden = true;
  document.getElementById('pie').textContent = '';
}

function pintarMiniaturas(s) {
  const elegida = s.seguimiento?.portada;
  imagenes.sort((a, b) => (b.clave === elegida && !!elegida) - (a.clave === elegida && !!elegida));
  document.getElementById('minis').innerHTML = imagenes.map((x, i) => `<button type="button" data-accion="ver-imagen" data-n="${i}" aria-label="Ver imagen ${i + 1}: ${esc(x.pie)}"><img src="${esc(x.src)}" alt=""></button>`).join('');
  if (imagenes.length) mostrarImagen(0);
}

function mostrarImagen(n) {
  const x = imagenes[n], img = document.getElementById('grande');
  document.querySelectorAll('#minis button').forEach((b) => (Number(b.dataset.n) === n ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
  img.src = x.src;
  img.alt = x.pie;
  img.hidden = false;
  document.querySelector('.punto').hidden = !x.punto;
  document.getElementById('pie').textContent = x.pie;
  const portada = document.querySelector('[data-accion="portada"]'), quitar = document.querySelector('[data-accion="quitar-foto"]');
  portada.hidden = !x.clave || n === 0;
  portada.dataset.clave = x.clave ?? '';
  quitar.hidden = !x.foto;
  quitar.dataset.foto = x.foto ?? '';
}
async function subirFotos(id, archivos) {
  const nuevas = [...archivos].filter((a) => a.type.startsWith('image/')).slice(0, MAX_FOTOS - fotosDe(id).length);
  if (!nuevas.length) return avisar('Ahí no hay ninguna imagen, o ya has llegado al máximo de 8.', true);
  avisar('Guardando fotos…');
  try {
    for (const a of nuevas) fotos.push(await datos.anadirFoto(id, await reducir(a)));
    avisar(nuevas.length === 1 ? 'Foto guardada.' : `${nuevas.length} fotos guardadas.`);
  } finally {
    if (location.hash === `#/subasta/${id}`) refrescarGaleria(id);
  }
}

// Solo se cambia la galeria, para no perder lo que se este escribiendo en las notas.
function refrescarGaleria(id) {
  document.querySelector('.galeria').outerHTML = galeria(buscarSubasta(id));
  prepararGaleria(id);
}

function ficha(id) {
  const s = buscarSubasta(id);
  if (!s) return marco('', '<h1>Subasta no encontrada</h1><p>Puede que ya se haya borrado. <a href="#/inicio">Volver al inicio</a></p>');
  const p = plazo(s), g = s.seguimiento ?? {}, b = diasParaBorrar(s);
  const enlace = urlSegura(s.enlace), boe = urlSegura(s.enlace_boe);
  const lotes = [...s.lotes].sort((a, c) => a.numero - c.numero);
  const precios = lotes.map((l) => l.valor_subasta).filter((x) => x != null).map(Number);
  const deposito = lotes.length === 1 ? lotes[0].deposito : null;
  marco('', `
    <a class="volver" href="#/inicio" data-accion="volver">← Volver</a>
    <div class="ficha">
      ${galeria(s)}
      <aside class="resumen">
        <h1>${esc(s.titulo)}</h1>
        <p class="lugar">${esc([...new Set(lotes.filter((l) => l.tipo !== 'sin_clasificar').map(nombreLugar))].join(' · ') || s.organismo)}</p>
        <p class="precio">${precios.length ? `${precios.length > 1 ? '<small>Desde</small> ' : ''}${eur(Math.min(...precios))}` : 'Sin precio'}</p>
        ${precios.length ? `<p class="ambito">Valor de subasta${deposito != null ? `. Depósito para participar: ${eur(deposito)}` : ''}</p>` : ''}
        <p class="plazo-grande ${p.clase}">${esc(p.texto)}</p>
        ${b != null ? `<p class="nota-borrado">Se borra ${b === 0 ? 'esta noche' : `en ${plural(b, 'día', 'días')}`}, con sus fotos y notas.</p>` : ''}
        <div class="botonera">
          ${enlace ? `<a class="boton" href="${enlace}" target="_blank" rel="noopener noreferrer">Ver anuncio oficial</a>` : ''}
          <button class="boton suave" data-accion="favorita" data-id="${s.id}" aria-pressed="${!!g.favorita}">${g.favorita ? '★ En favoritas' : '☆ Favorita'}</button>
          <a class="boton suave" href="#/editar/${s.id}">Completar o corregir</a>
          <button class="enlace" data-accion="descartar" data-id="${s.id}">Descartar</button>
        </div>
        ${lotes.some((l) => l.tipo === 'sin_clasificar') ? `<div class="decidir"><span>¿Qué se subasta?</span>${['inmueble', 'vehiculo', 'pertenencia'].map((t) => `<button class="opcion" data-accion="clasificar" data-id="${s.id}" data-tipo="${t}">${TIPOS[t]}</button>`).join('')}</div>` : ''}
      </aside>
    </div>
    ${lotes.map((l) => {
      const d = l.detalles ?? {}, ref = refCatastral(l);
      const clase = SUBTIPOS[l.tipo]?.[subtipo(s, l)]?.[0] ?? TIPOS[l.tipo];
      const datosLote = `${fila('Valor de subasta', eur(l.valor_subasta))}${fila('Tasación', eur(l.tasacion))}${fila('Puja mínima', eur(l.puja_minima))}${fila('Depósito', eur(l.deposito))}
        ${l.tipo === 'sin_clasificar' ? '' : fila('Ubicación', nombreLugar(l))}${fila('Superficie', d.superficie && `${miles(d.superficie)} m²`)}${fila('Referencia catastral', d.referencia_catastral)}
        ${fila('Marca', d.marca)}${fila('Modelo', d.modelo)}${fila('Año', d.anio)}${fila('Kilómetros', d.kilometros && miles(d.kilometros))}${fila('Combustible', d.combustible)}`;
      return `<section class="lote"><h2>${lotes.length > 1 ? `Lote ${l.numero}: ` : ''}${clase}</h2>
        ${l.descripcion ? `<p>${esc(l.descripcion)}</p>` : ''}
        ${datosLote.trim() ? `<dl class="datos">${datosLote}</dl>` : '<p class="ambito">El anuncio del BOE no da más datos. Están en el anuncio oficial.</p>'}
        ${ref ? `<p class="mapa" data-mapa="${ref}"></p>` : ''}</section>`;
    }).join('')}
    <section class="lote"><h2>Fechas y origen</h2><dl class="datos">
      ${fila('Apertura', fecha(s.inicio))}${fila('Fin para pujar u ofertar', fecha(s.fin))}${fila('Acto de subasta', fecha(s.celebracion))}
      ${fila('Organismo', s.organismo)}${fila('Identificador', s.id_oficial)}${fila('Fuente', FUENTES[s.fuente])}</dl>
      ${boe && boe !== enlace ? `<p class="mapa"><a href="${boe}" target="_blank" rel="noopener noreferrer">Ver la publicación en el BOE</a></p>` : ''}</section>
    <section class="lote"><h2>Mis notas</h2>
      <form data-form="notas" data-id="${s.id}" class="campos">
        <label>Mi puja máxima (€)<input type="number" name="puja_maxima" min="0" step="0.01" value="${esc(g.puja_maxima)}"></label>
        <label class="ancho">Notas<textarea name="nota" rows="3">${esc(g.nota)}</textarea></label>
        <button class="boton">Guardar notas</button>
      </form></section>
    <p class="legal">Datos orientativos. Antes de pujar, comprueba siempre las cargas, las condiciones y los importes en el anuncio oficial.</p>`, 'amplio');
  prepararGaleria(id);
}

// Fecha y hora de un <input> interpretada siempre como hora de Madrid.
const aCampo = (f) => (f ? new Intl.DateTimeFormat('sv-SE', { ...zona, dateStyle: 'short', timeStyle: 'short' }).format(new Date(f)).replace(' ', 'T') : '');
function deCampo(v) {
  if (!v) return null;
  const utc = Date.parse(`${v}Z`);
  return new Date(2 * utc - Date.parse(`${aCampo(utc)}Z`)).toISOString();
}

const opcionesClase = (tipo, actual) => opcion('', 'Deducir del texto', actual) + clasesDe(tipo).map(([k, t]) => opcion(k, t, actual)).join('');

function campoLote(l = {}, i) {
  const d = l.detalles ?? {};
  const tipo = l.tipo ?? 'inmueble';
  const campo = (n, t, v, extra = 'type="text"') => `<label>${t}<input name="${n}" value="${esc(v)}" ${extra}></label>`;
  const num = 'type="number" min="0" step="0.01"';
  return `<fieldset class="lote-form" data-tipo="${tipo}" data-detalles="${esc(JSON.stringify(d))}"><legend>Lote ${i + 1}</legend><div class="campos">
    <label>Tipo<select name="tipo">${Object.entries(TIPOS).map(([k, t]) => `<option value="${k}" ${k === tipo ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
    <label class="con-clase">Clase<select name="d_subtipo">${opcionesClase(tipo, d.subtipo)}</select></label>
    <label>Provincia<select name="cod_provincia"><option value="">Sin indicar</option>${provincias.map((p) => `<option value="${p.cod}" ${p.cod === l.cod_provincia ? 'selected' : ''}>${esc(p.nombre)}</option>`).join('')}</select></label>
    <label>Municipio<select name="cod_municipio">${opcionesMunicipio(l.cod_provincia, l.cod_municipio)}</select></label>
    <label class="ancho">Descripción<textarea name="descripcion" rows="2">${esc(l.descripcion)}</textarea></label>
    ${campo('valor_subasta', 'Valor de subasta (€)', l.valor_subasta, num)}${campo('tasacion', 'Tasación (€)', l.tasacion, num)}${campo('puja_minima', 'Puja mínima (€)', l.puja_minima, num)}${campo('deposito', 'Depósito (€)', l.deposito, num)}
    <div class="solo-inmueble campos ancho">${campo('d_superficie', 'Superficie (m²)', d.superficie, num)}${campo('d_referencia_catastral', 'Referencia catastral', d.referencia_catastral)}</div>
    <div class="solo-vehiculo campos ancho">${campo('d_marca', 'Marca', d.marca)}${campo('d_modelo', 'Modelo', d.modelo)}${campo('d_anio', 'Año', d.anio, 'type="number" min="1900" max="2100"')}${campo('d_kilometros', 'Kilómetros', d.kilometros, 'type="number" min="0"')}${campo('d_combustible', 'Combustible', d.combustible)}</div>
    ${i ? '<button type="button" class="enlace" data-accion="quitar-lote">Quitar este lote</button>' : ''}
  </div></fieldset>`;
}

const opcionesMunicipio = (prov, actual) => `<option value="">Sin indicar</option>${prov ? [...municipios].filter(([c]) => c.startsWith(prov)).sort((a, b) => a[1].localeCompare(b[1], 'es')).map(([c, n]) => `<option value="${c}" ${c === actual ? 'selected' : ''}>${esc(n)}</option>`).join('') : ''}`;

function formulario(id) {
  const s = id ? subastas.find((x) => x.id === id) : { lotes: [{}], estado: 'activa' };
  if (!s) return ficha(id);
  marco('', `
    <a class="volver" href="${id ? `#/subasta/${id}` : '#/inicio'}">← ${id ? 'Volver a la ficha' : 'Volver'}</a>
    <h1>${id ? 'Completar o corregir' : 'Añadir subasta'}</h1>
    <form data-form="subasta" data-id="${id ?? ''}">
      <div class="campos">
        <label class="ancho">Título<input name="titulo" required maxlength="300" value="${esc(s.titulo)}"></label>
        <label class="ancho">Enlace al anuncio oficial<input name="enlace" type="url" pattern="https?://.+" value="${esc(s.enlace)}"></label>
        <label>Organismo<input name="organismo" value="${esc(s.organismo)}"></label>
        <label>Estado<select name="estado">${['activa', 'suspendida', 'cancelada', 'finalizada'].map((e) => `<option ${e === s.estado ? 'selected' : ''}>${e}</option>`).join('')}</select></label>
        <label>Apertura<input name="inicio" type="datetime-local" value="${aCampo(s.inicio)}"></label>
        <label>Fin para pujar<input name="fin" type="datetime-local" value="${aCampo(s.fin)}"></label>
      </div>
      <p class="ambito">Las fechas van en hora peninsular. Sin fecha de fin no se puede calcular el borrado a los 30 días.</p>
      <div id="lotes">${[...s.lotes].sort((a, b) => a.numero - b.numero).map(campoLote).join('')}</div>
      <button type="button" class="enlace" data-accion="otro-lote">Añadir otro lote</button>
      <div class="botonera"><button class="boton">Guardar subasta</button></div>
    </form>`);
}

async function guardarFormulario(form) {
  const v = Object.fromEntries(new FormData(form));
  const id = Number(form.dataset.id) || null;
  const previa = id ? subastas.find((s) => s.id === id) : null;
  const inicio = deCampo(v.inicio), fin = deCampo(v.fin);
  if (inicio && fin && inicio >= fin) return avisar('El fin tiene que ser posterior a la apertura.', true);
  const n = (x) => (x === '' ? null : Number(x));
  const lotes = [...form.querySelectorAll('.lote-form')].map((fs) => {
    const c = (nombre) => fs.querySelector(`[name="${nombre}"]`).value.trim();
    const tipo = c('tipo');
    const detalles = JSON.parse(fs.dataset.detalles);
    const propios = { inmueble: ['superficie', 'referencia_catastral'], vehiculo: ['marca', 'modelo', 'anio', 'kilometros', 'combustible'] };
    for (const k of [...Object.values(propios).flat(), 'subtipo']) delete detalles[k];
    if (c('d_subtipo')) detalles.subtipo = c('d_subtipo');
    for (const k of propios[tipo] ?? []) {
      const valor = c(`d_${k}`);
      if (valor) detalles[k] = ['superficie', 'anio', 'kilometros'].includes(k) ? Number(valor) : valor;
    }
    return { tipo, descripcion: c('descripcion') || null, cod_provincia: c('cod_provincia') || null, cod_municipio: c('cod_municipio') || null,
      valor_subasta: n(c('valor_subasta')), tasacion: n(c('tasacion')), puja_minima: n(c('puja_minima')), deposito: n(c('deposito')), detalles };
  });
  const portal = v.enlace.match(/[?&]\w+=(SUB-[A-Z]+-\d{4}-\w+)/)?.[1];
  const id_oficial = previa?.id_oficial ?? portal ?? `MANUAL-${crypto.randomUUID()}`;
  const repetida = !id && subastas.find((s) => s.id_oficial === id_oficial);
  if (repetida) { avisar('Esta subasta ya estaba guardada.'); location.hash = `#/subasta/${repetida.id}`; return; }
  const p = { id_oficial, fuente: previa?.fuente ?? 'manual', publicada: previa?.publicada ?? null, enlace_boe: previa?.enlace_boe ?? null,
    celebracion: previa?.celebracion ?? null, titulo: v.titulo.trim(), organismo: v.organismo.trim() || null, estado: v.estado, enlace: v.enlace.trim() || null, inicio, fin, lotes };
  const nuevo = await datos.guardar(p, id);
  await recargar();
  avisar('Subasta guardada.');
  location.hash = `#/subasta/${nuevo}`;
}

async function fuentes() {
  marco('fuentes', '<h1>Fuentes</h1><p class="cargando">Cargando…</p>');
  const e = await intentar(() => datos.ejecuciones());
  if (!e || location.hash !== '#/fuentes') return;
  const ultima = e[0] && Date.now() - new Date(e[0].momento);
  marco('fuentes', `<h1>Fuentes</h1>
    ${ultima > 2 * DIA ? '<p class="nota-borrado">Hace más de 48 horas que no se actualiza. Revisa la pestaña Actions de GitHub.</p>' : ''}
    ${e.length ? `<div class="tabla"><table><thead><tr><th>Fuente</th><th>Fecha</th><th>Anuncios</th><th>Nuevas</th><th>Errores</th></tr></thead><tbody>${e.map((x) => `<tr><td>${esc(FUENTES[x.fuente] ?? x.fuente)}</td><td>${fecha(x.momento)}</td><td>${x.leidas}</td><td>${x.nuevas}</td><td>${x.errores ? esc(x.errores) : 'Ninguno'}</td></tr>`).join('')}</tbody></table></div>` : '<p class="vacio">Todavía no se ha ejecutado ninguna carga automática.</p>'}
    <h2>Fotos de Google Street View</h2>
    <p class="ambito">${claveMapas ? 'Activadas. En cada inmueble se compara la fecha de la foto del Catastro con la de Google y se pone la más reciente.' : 'Sin activar: los inmuebles usan la foto del Catastro. Para comparar con Google hace falta una clave de Street View Static API.'}</p>
    <form data-form="clave" class="campos">${claveMapas ? '' : '<label>Clave de Google Maps<input name="clave" type="password" autocomplete="off" required maxlength="300"></label>'}<button class="boton suave">${claveMapas ? 'Quitar la clave' : 'Comprobar y guardar'}</button></form>
    <h2>Copia de tus datos</h2><p>Descarga todas las subastas con tus favoritas y notas. El plan gratuito de Supabase no hace copias.</p>
    <button class="boton suave" data-accion="exportar">Descargar copia</button>`);
}

function login(mensaje = '') {
  app.innerHTML = `<main class="login"><h1>Subastas</h1>${mensaje ? `<p class="nota-borrado">${esc(mensaje)}</p>` : ''}
    <form data-form="login" class="campos"><label class="ancho">Correo<input name="email" type="email" autocomplete="username" required></label>
    <label class="ancho">Contraseña<input name="password" type="password" autocomplete="current-password" required></label><button class="boton">Entrar</button></form></main>`;
}

// ---------------------------------------------------------------- Navegacion y eventos
let dentro = false;
function pintar() {
  if (!dentro) return login();
  const [, seccion = 'inicio', id] = location.hash.split('/');
  ({ inicio, favoritas, fuentes, subasta: () => ficha(+id), nueva: () => formulario(), editar: () => formulario(+id) }[seccion]
    ?? (SECCIONES[seccion]?.tipo ? () => listado(seccion) : inicio))();
}

function pintarSinSaltar() {
  const y = scrollY;
  pintar();
  scrollTo(0, y);
}

async function recargar() {
  fotos = await datos.fotos();
  const clave = await datos.ajuste('google_maps');
  if (clave !== claveMapas) usarClaveGoogle(claveMapas = clave);
  subastas = (await datos.listar()).map((s) => ({ ...s, seguimiento: Array.isArray(s.seguimiento) ? s.seguimiento[0] ?? null : s.seguimiento }));
}

async function entrarEnLaWeb() {
  if (!(await datos.permitido())) {
    dentro = false;
    await datos.salir();
    return login('Este usuario no tiene acceso. Falta ejecutar 03_dar_acceso.sql.');
  }
  await recargar();
  dentro = true;
  pintar();
}

const acciones = {
  async favorita(b) {
    const s = subastas.find((x) => x.id === +b.dataset.id);
    const favorita = !s.seguimiento?.favorita;
    await datos.seguir(s.id, { favorita });
    s.seguimiento = { ...s.seguimiento, favorita };
    if (b.classList.contains('boton')) {
      b.textContent = favorita ? '★ En favoritas' : '☆ Favorita';
      b.setAttribute('aria-pressed', favorita);
      return;
    }
    pintarSinSaltar();
    document.querySelector(`[data-accion="favorita"][data-id="${s.id}"]`)?.focus();
  },
  async descartar(b) {
    const id = Number(b.dataset.id);
    await datos.descartar(id);
    await recargar();
    if (location.hash.startsWith('#/subasta/')) location.hash = '#/inicio';
    else pintarSinSaltar();
    avisar('Subasta descartada.', false, { texto: 'Deshacer', accion: 'recuperar', id });
  },
  async recuperar(b) {
    await datos.descartar(Number(b.dataset.id), false);
    await recargar();
    pintarSinSaltar();
    avisar('Subasta recuperada.');
  },
  async clasificar(b) {
    const s = buscarSubasta(b.dataset.id);
    const { id_oficial, fuente, organismo, titulo, estado: e, publicada, inicio: i, fin, celebracion, enlace, enlace_boe } = s;
    const lotes = [...s.lotes].sort((x, y) => x.numero - y.numero).map(({ id, subasta_id, numero, ...l }) => (l.tipo === 'sin_clasificar' ? { ...l, tipo: b.dataset.tipo } : l));
    await datos.guardar({ id_oficial, fuente, organismo, titulo, estado: e, publicada, inicio: i, fin, celebracion, enlace, enlace_boe, lotes }, s.id);
    await recargar();
    pintarSinSaltar();
    avisar(`Guardada en ${{ inmueble: 'Inmuebles', vehiculo: 'Vehículos', pertenencia: 'Pertenencias' }[b.dataset.tipo]}.`, false, { texto: 'Completar datos', accion: 'completar', id: s.id });
  },
  completar(b) { location.hash = `#/editar/${b.dataset.id}`; },
  'ver-imagen'(b) { mostrarImagen(Number(b.dataset.n)); },
  async portada(b) {
    const id = Number(document.querySelector('.galeria').dataset.id);
    await datos.seguir(id, { portada: b.dataset.clave });
    await recargar();
    refrescarGaleria(id);
    avisar('Portada cambiada.');
  },
  async 'quitar-foto'(b) {
    const f = fotos.find((x) => x.id === Number(b.dataset.foto));
    if (!f) return;
    await datos.quitarFoto(f.id);
    fotos = fotos.filter((x) => x !== f);
    refrescarGaleria(f.subasta_id);
    avisar('Foto quitada.');
  },
  panel(b) {
    panelAbierto = !panelAbierto;
    document.getElementById('panel').hidden = !panelAbierto;
    b.setAttribute('aria-expanded', panelAbierto);
  },
  'quitar-filtro'(b) {
    const f = filtros[b.dataset.seccion], k = b.dataset.campo;
    f[k] = FILTRO_VACIO[k];
    if (k === 'ccaa' || k === 'prov') f.muni = '';
    pintarSinSaltar();
  },
  async salir() {
    await datos.salir();
    if (MODO_PRUEBA) { await recargar(); pintar(); } else { dentro = false; subastas = []; login(); }
  },
  limpiar(b) { const k = b.dataset.seccion; filtros[k] = { ...FILTRO_VACIO, orden: filtros[k].orden }; pintarSinSaltar(); },
  volver(_, e) { if (history.length > 1) { e.preventDefault(); history.back(); } },
  'otro-lote'() { const c = document.getElementById('lotes'); c.insertAdjacentHTML('beforeend', campoLote({}, c.children.length)); },
  'quitar-lote'(b) {
    b.closest('fieldset').remove();
    document.querySelectorAll('#lotes legend').forEach((l, i) => (l.textContent = `Lote ${i + 1}`));
  },
  exportar() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(subastas.map((s) => ({ ...s, fotos: fotosDe(s.id).map((f) => f.datos) })), null, 2)], { type: 'application/json' }));
    a.download = `subastas-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  },
};

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-accion]');
  if (b) intentar(async () => acciones[b.dataset.accion](b, e));
});

document.addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target, boton = f.querySelector('button:not([type="button"])');
  if (boton) boton.disabled = true;
  await intentar(async () => {
    if (f.dataset.form === 'login') {
      const v = new FormData(f);
      await datos.entrar(v.get('email'), v.get('password'));
      await entrarEnLaWeb();
    } else if (f.dataset.form === 'notas') {
      const v = new FormData(f), id = +f.dataset.id;
      const cambios = { nota: v.get('nota').trim() || null, puja_maxima: v.get('puja_maxima') === '' ? null : Number(v.get('puja_maxima')) };
      await datos.seguir(id, cambios);
      const s = subastas.find((x) => x.id === id);
      s.seguimiento = { ...s.seguimiento, ...cambios };
      avisar('Notas guardadas.');
    } else if (f.dataset.form === 'clave') {
      const clave = (new FormData(f).get('clave') ?? '').trim();
      const motivo = clave && await probarClave(clave);
      if (motivo) return avisar(`Google no acepta la clave: ${motivo}`, true);
      await datos.guardarAjuste('google_maps', clave);
      await recargar();
      await fuentes();
      avisar(clave ? 'Street View activado.' : 'Clave quitada.');
    } else if (f.dataset.form === 'subasta') await guardarFormulario(f);
  });
  if (boton) boton.disabled = false;
});

document.addEventListener('input', (e) => {
  const f = e.target.closest('[data-form="filtros"]');
  if (f) {
    const clave = f.dataset.seccion, campo = e.target.name;
    Object.assign(filtros[clave], { foto: '', fav: '' }, Object.fromEntries(new FormData(f)));
    if (campo === 'ccaa') filtros[clave].prov = '';
    if (campo === 'ccaa' || campo === 'prov') {
      filtros[clave].muni = '';
      pintarSinSaltar();
      document.querySelector(`[name="${campo}"]`).focus();
    } else pintarResultados(clave);
  }
  const lote = e.target.closest('.lote-form');
  if (lote && e.target.name === 'tipo') {
    lote.dataset.tipo = e.target.value;
    lote.querySelector('[name="d_subtipo"]').innerHTML = opcionesClase(e.target.value);
  }
  if (lote && e.target.name === 'cod_provincia') lote.querySelector('[name="cod_municipio"]').innerHTML = opcionesMunicipio(e.target.value);
});

document.addEventListener('change', (e) => {
  const c = e.target;
  if (c.dataset.fotos) intentar(() => subirFotos(Number(c.dataset.fotos), c.files));
});

document.addEventListener('paste', (e) => {
  const id = Number(location.hash.match(/^#\/subasta\/(\d+)/)?.[1]);
  if (!dentro || !id || !buscarSubasta(id) || !e.clipboardData.files.length) return;
  e.preventDefault();
  intentar(() => subirFotos(id, e.clipboardData.files));
});

// Una imagen oficial que no existe se quita y deja ver la ilustracion.
document.addEventListener('error', (e) => {
  const img = e.target;
  if (img.id === 'grande' || img.matches?.('#minis img')) {
    const n = imagenes.findIndex((x) => x.src === img.getAttribute('src'));
    if (n < 0) return;
    imagenes.splice(n, 1);
    const s = buscarSubasta(document.querySelector('.galeria').dataset.id);
    if (imagenes.length) return pintarMiniaturas(s);
    refrescarGaleriaVacia();
  } else if (img.dataset?.exterior && !img.dataset.repuesta) {
    img.dataset.repuesta = '1';
    exterior(img.dataset.exterior).then((xs) => { const x = xs.find((y) => y.src !== img.src); if (x) img.src = x.src; else img.remove(); });
  } else if (img.matches?.('img[data-opcional]')) img.remove();
}, true);

addEventListener('hashchange', () => { pintar(); scrollTo(0, 0); });

try {
  const [p, m] = await Promise.all(['provincias', 'municipios'].map((n) => fetch(`datos/${n}.json`).then((r) => { if (!r.ok) throw new Error(`falta ${n}.json`); return r.json(); })));
  provincias = p.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  municipios = new Map(m);
  if (await datos.iniciar(() => { dentro = false; subastas = []; login(); })) await entrarEnLaWeb();
  else login();
} catch (e) {
  console.error(e);
  app.innerHTML = `<main class="login"><h1>No se ha podido abrir la web</h1><p>${esc(e.message)}</p><button class="boton" onclick="location.reload()">Reintentar</button></main>`;
}
