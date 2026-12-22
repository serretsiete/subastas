import { datos, MODO_PRUEBA } from './datos.js';

const DIA = 86_400_000;
const app = document.getElementById('app');
const TIPOS = { inmueble: 'Inmueble', vehiculo: 'Vehículo', pertenencia: 'Pertenencia', sin_clasificar: 'Por clasificar' };
const FUENTES = { boe_api: 'Anuncios del BOE', boe_alertas: 'Alertas del Portal de Subastas', aeat: 'Agencia Tributaria', seg_social: 'Seguridad Social', atc: 'Agència Tributària de Catalunya', manual: 'Alta manual' };
const SECCIONES = {
  inicio: { nombre: 'Inicio' },
  inmuebles: { nombre: 'Inmuebles', tipo: 'inmueble', ambito: 'Cataluña' },
  vehiculos: { nombre: 'Vehículos', tipo: 'vehiculo', ambito: 'Toda España' },
  pertenencias: { nombre: 'Pertenencias', tipo: 'pertenencia', ambito: 'Cataluña' },
  clasificar: { nombre: 'Por clasificar', tipo: 'sin_clasificar', ambito: 'El anuncio no dice qué se subasta. Ábrelo en el portal y completa la ficha, o descártalo.' },
  favoritas: { nombre: 'Favoritas' },
  fuentes: { nombre: 'Fuentes' },
};

let subastas = [];
let provincias = [];
let municipios = new Map();
const filtros = {}; // por seccion

// ---------------------------------------------------------------- Utilidades
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const urlSegura = (u) => (/^https?:\/\//i.test(u ?? '') ? esc(u) : null);
const eur = (n) => (n == null ? null : new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', minimumFractionDigits: Number.isInteger(Number(n)) ? 0 : 2, maximumFractionDigits: 2, useGrouping: 'always' }).format(n));
const zona = { timeZone: 'Europe/Madrid' };
const fecha = (f) => (f ? new Intl.DateTimeFormat('es-ES', { ...zona, day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(f)) : null);
const sinAcentos = (s) => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
const provincia = (cod) => provincias.find((p) => p.cod === cod);
const nombreLugar = (l) => {
  const p = provincia(l.cod_provincia)?.nombre;
  const m = municipios.get(l.cod_municipio);
  return m && p && m !== p ? `${m}, ${p}` : m ?? p ?? 'Ubicación por revisar';
};

function avisar(texto, error = false) {
  const a = document.getElementById('aviso');
  a.textContent = texto;
  a.className = error ? 'visible error' : 'visible';
  clearTimeout(avisar.t);
  avisar.t = setTimeout(() => (a.className = ''), error ? 7000 : 3000);
}

const intentar = async (fn) => {
  try { return await fn(); } catch (e) { console.error(e); avisar(`No se ha podido completar: ${e.message}`, true); }
};

const cierre = (s) => Math.max(...[s.fin, s.celebracion].filter(Boolean).map((f) => +new Date(f)), -Infinity);

function estado(s) {
  if (s.estado !== 'activa') return s.estado;
  const c = cierre(s);
  if (c === -Infinity) return 'sin fecha';
  if (c < Date.now()) return 'finalizada';
  if (s.fin && new Date(s.fin) < Date.now()) return 'plazo cerrado';
  if (s.inicio && new Date(s.inicio) > Date.now()) return 'próxima';
  return 'abierta';
}

function plazo(s) {
  const e = estado(s);
  if (e === 'sin fecha') return { texto: 'Fecha por confirmar', clase: '' };
  if (e === 'próxima') return { texto: `Abre ${fecha(s.inicio)}`, clase: '' };
  if (e === 'plazo cerrado') return { texto: `Plazo cerrado · acto ${fecha(s.celebracion)}`, clase: 'apagado' };
  if (e !== 'abierta') return { texto: e[0].toUpperCase() + e.slice(1), clase: 'apagado' };
  const ms = new Date(s.fin ?? s.celebracion) - Date.now();
  const d = Math.floor(ms / DIA), h = Math.floor((ms % DIA) / 3_600_000), m = Math.floor((ms % 3_600_000) / 60_000);
  return { texto: d ? `Quedan ${d} d ${h} h` : h ? `Quedan ${h} h ${m} min` : `Quedan ${m} min`, clase: ms < 2 * DIA ? 'urgente' : '' };
}

function diasParaBorrar(s) {
  if (estado(s) !== 'finalizada') return null;
  return Math.max(0, Math.ceil((cierre(s) + 30 * DIA - Date.now()) / DIA));
}

// ---------------------------------------------------------------- Marco
function marco(seccion, contenido) {
  const pendientes = subastas.filter((s) => s.lotes.some((l) => l.tipo === 'sin_clasificar') && estado(s) !== 'finalizada').length;
  app.innerHTML = `
    ${MODO_PRUEBA ? '<p class="prueba">Modo de prueba: los anuncios marcados como EJEMPLO son inventados. Lo que cambies se guarda solo en este navegador.</p>' : ''}
    <header>
      <a class="marca" href="#/inicio">Subastas</a>
      <nav aria-label="Secciones">${Object.entries(SECCIONES).map(([k, s]) => `<a href="#/${k}" ${k === seccion ? 'aria-current="page"' : ''}>${s.nombre}${k === 'clasificar' && pendientes ? ` <span class="num">${pendientes}</span>` : ''}</a>`).join('')}</nav>
      <div class="acciones"><a class="boton" href="#/nueva">Añadir subasta</a><button class="enlace" data-accion="salir">${MODO_PRUEBA ? 'Reiniciar prueba' : 'Salir'}</button></div>
    </header>
    <main>${contenido}</main>`;
}

function tarjeta(s, tipo) {
  const lotes = tipo ? s.lotes.filter((l) => l.tipo === tipo) : s.lotes;
  const l = lotes[0] ?? s.lotes[0];
  const p = plazo(s);
  const precios = lotes.map((x) => x.valor_subasta).filter((x) => x != null);
  const d = l.detalles ?? {};
  const datosClave = [d.superficie && `${d.superficie.toLocaleString('es-ES')} m²`, d.anio, d.kilometros && `${d.kilometros.toLocaleString('es-ES')} km`, d.combustible].filter(Boolean);
  return `<li class="tarjeta">
    <button class="estrella" data-accion="favorita" data-id="${s.id}" aria-pressed="${!!s.seguimiento?.favorita}" aria-label="Favorita: ${esc(s.titulo)}">${s.seguimiento?.favorita ? '★' : '☆'}</button>
    <a href="#/subasta/${s.id}">
      <span class="tipo">${TIPOS[l.tipo]}${lotes.length > 1 ? ` · ${lotes.length} lotes` : ''}</span>
      <strong>${esc(s.titulo)}</strong>
      <span class="lugar">${l.tipo === 'sin_clasificar' ? esc(s.organismo) : esc(nombreLugar(l))}</span>
      ${datosClave.length ? `<span class="claves">${esc(datosClave.join(' · '))}</span>` : ''}
      <span class="pie"><span class="precio">${precios.length ? (precios.length > 1 ? 'Desde ' : '') + eur(Math.min(...precios)) : 'Sin precio'}</span><span class="plazo ${p.clase}">${p.texto}</span></span>
    </a></li>`;
}

const rejilla = (lista, tipo, vacio) => (lista.length ? `<ul class="rejilla">${lista.map((s) => tarjeta(s, tipo)).join('')}</ul>` : `<p class="vacio">${vacio}</p>`);
const porCierre = (a, b) => (cierre(a) === -Infinity ? Infinity : cierre(a)) - (cierre(b) === -Infinity ? Infinity : cierre(b)) || b.id - a.id;

// ---------------------------------------------------------------- Pantallas
function inicio() {
  const vivas = subastas.filter((s) => !['finalizada', 'cancelada'].includes(estado(s)));
  const pronto = vivas.filter((s) => estado(s) === 'abierta' && new Date(s.fin ?? s.celebracion) - Date.now() < 2 * DIA).sort(porCierre);
  const nuevas = vivas.filter((s) => Date.now() - new Date(s.creada) < DIA).sort((a, b) => b.id - a.id);
  const cuenta = (t) => vivas.filter((s) => s.lotes.some((l) => l.tipo === t)).length;
  marco('inicio', `
    <h1>${plural(vivas.length, 'subasta en curso', 'subastas en curso')}</h1>
    <ul class="resumen">${['inmuebles', 'vehiculos', 'pertenencias', 'clasificar'].map((k) => `<li><a href="#/${k}"><b>${cuenta(SECCIONES[k].tipo)}</b> ${SECCIONES[k].nombre}</a></li>`).join('')}</ul>
    <h2>Terminan en 48 horas</h2>${rejilla(pronto, null, 'Ninguna termina en las próximas 48 horas.')}
    <h2>Nuevas en las últimas 24 horas</h2>${rejilla(nuevas.slice(0, 12), null, 'No han entrado subastas nuevas.')}`);
}

const FILTRO_VACIO = { q: '', ccaa: '', prov: '', estado: 'en_curso', max: '', orden: 'cierre' };

function filtrar(tipo, f) {
  const q = sinAcentos(f.q);
  const max = f.max === '' ? null : Number(f.max);
  const r = subastas.filter((s) => {
    const e = estado(s);
    const terminada = ['finalizada', 'cancelada'].includes(e);
    if (f.estado === 'en_curso' && terminada) return false;
    if (f.estado === 'terminadas' && !terminada) return false;
    const comun = sinAcentos([s.titulo, s.organismo, s.id_oficial].join(' '));
    return s.lotes.some((l) => l.tipo === tipo
      && (!f.prov || l.cod_provincia === f.prov)
      && (!f.ccaa || provincia(l.cod_provincia)?.ccaa === f.ccaa)
      && (max == null || (l.valor_subasta != null && Number(l.valor_subasta) <= max))
      && (!q || q.split(/\s+/).every((w) => (comun + ' ' + sinAcentos([l.descripcion, nombreLugar(l), ...Object.values(l.detalles ?? {})].join(' '))).includes(w))));
  });
  const precio = (s) => Math.min(...s.lotes.filter((l) => l.tipo === tipo).map((l) => Number(l.valor_subasta ?? Infinity)));
  return r.sort(f.orden === 'precio' ? (a, b) => precio(a) - precio(b) || porCierre(a, b) : f.orden === 'nuevas' ? (a, b) => new Date(b.creada) - new Date(a.creada) : porCierre);
}

function listado(clave) {
  const { nombre, tipo, ambito } = SECCIONES[clave];
  const f = (filtros[clave] ??= { ...FILTRO_VACIO });
  const op = (valor, texto, actual) => `<option value="${esc(valor)}" ${valor === actual ? 'selected' : ''}>${esc(texto)}</option>`;
  const provs = provincias.filter((p) => (tipo === 'vehiculo' ? !f.ccaa || p.ccaa === f.ccaa : p.ccaa === 'Cataluña'));
  const conLugar = tipo !== 'sin_clasificar';
  marco(clave, `
    <h1>${nombre}</h1><p class="ambito">${ambito}</p>
    <form class="filtros" data-form="filtros" data-seccion="${clave}">
      <label class="ancho">Buscar<input type="search" name="q" value="${esc(f.q)}" placeholder="${tipo === 'vehiculo' ? 'Marca, modelo, ciudad…' : 'Palabra, municipio, organismo…'}"></label>
      ${tipo === 'vehiculo' ? `<label>Comunidad<select name="ccaa">${op('', 'Todas', f.ccaa)}${[...new Set(provincias.map((p) => p.ccaa))].sort((a, b) => a.localeCompare(b, 'es')).map((c) => op(c, c, f.ccaa)).join('')}</select></label>` : ''}
      ${conLugar ? `<label>Provincia<select name="prov">${op('', 'Todas', f.prov)}${provs.map((p) => op(p.cod, p.nombre, f.prov)).join('')}</select></label>
      <label>Valor máximo (€)<input type="number" name="max" min="0" step="any" value="${esc(f.max)}"></label>` : ''}
      <label>Estado<select name="estado">${op('en_curso', 'En curso', f.estado)}${op('terminadas', 'Terminadas', f.estado)}${op('todas', 'Todas', f.estado)}</select></label>
      <label>Ordenar<select name="orden">${op('cierre', 'Terminan antes', f.orden)}${op('nuevas', 'Más recientes', f.orden)}${conLugar ? op('precio', 'Más baratas', f.orden) : ''}</select></label>
      <button type="button" class="enlace" data-accion="limpiar" data-seccion="${clave}">Quitar filtros</button>
    </form>
    <div id="resultados"></div>`);
  pintarResultados(clave);
}

function pintarResultados(clave) {
  const { tipo } = SECCIONES[clave];
  const r = filtrar(tipo, filtros[clave]);
  document.getElementById('resultados').innerHTML = `<p class="cuenta" role="status">${plural(r.length, 'resultado', 'resultados')}</p>${rejilla(r, tipo, 'No hay subastas con estos filtros.')}`;
}

function favoritas() {
  marco('favoritas', `<h1>Favoritas</h1>${rejilla(subastas.filter((s) => s.seguimiento?.favorita).sort(porCierre), null, 'Pulsa la estrella de una subasta para guardarla aquí.')}`);
}

const fila = (k, v) => (v == null || v === '' ? '' : `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`);

function ficha(id) {
  const s = subastas.find((x) => x.id === id);
  if (!s) return marco('', '<h1>Subasta no encontrada</h1><p>Puede que ya se haya borrado. <a href="#/inicio">Volver al inicio</a></p>');
  const p = plazo(s), g = s.seguimiento ?? {}, b = diasParaBorrar(s);
  const enlace = urlSegura(s.enlace), boe = urlSegura(s.enlace_boe);
  marco('', `
    <a class="volver" href="#/inicio" data-accion="volver">← Volver</a>
    <div class="cabecera"><h1>${esc(s.titulo)}</h1><p class="plazo grande ${p.clase}">${p.texto}</p></div>
    ${b != null ? `<p class="nota-borrado">Se borra ${b === 0 ? 'esta noche' : `en ${plural(b, 'día', 'días')}`}, con sus notas.</p>` : ''}
    <div class="botonera">
      ${enlace ? `<a class="boton" href="${enlace}" target="_blank" rel="noopener noreferrer">Ver anuncio oficial</a>` : ''}
      ${boe && boe !== enlace ? `<a class="boton suave" href="${boe}" target="_blank" rel="noopener noreferrer">Publicación en el BOE</a>` : ''}
      <button class="boton suave" data-accion="favorita" data-id="${s.id}" aria-pressed="${!!g.favorita}">${g.favorita ? '★ En favoritas' : '☆ Favorita'}</button>
      <a class="boton suave" href="#/editar/${s.id}">Completar o corregir</a>
      <button class="boton suave" data-accion="descartar" data-id="${s.id}">Descartar</button>
    </div>
    <dl class="datos">
      ${fila('Organismo', s.organismo)}${fila('Identificador', s.id_oficial)}${fila('Apertura', fecha(s.inicio))}
      ${fila('Fin para pujar u ofertar', fecha(s.fin))}${fila('Acto de subasta', fecha(s.celebracion))}${fila('Fuente', FUENTES[s.fuente])}
    </dl>
    ${[...s.lotes].sort((a, c) => a.numero - c.numero).map((l) => {
      const d = l.detalles ?? {};
      return `<section class="lote"><h2>${s.lotes.length > 1 ? `Lote ${l.numero} · ` : ''}${TIPOS[l.tipo]}</h2>
      ${l.descripcion ? `<p>${esc(l.descripcion)}</p>` : ''}
      <dl class="datos">
        ${fila('Valor de subasta', eur(l.valor_subasta))}${fila('Tasación', eur(l.tasacion))}${fila('Puja mínima', eur(l.puja_minima))}${fila('Depósito', eur(l.deposito))}
        ${l.tipo === 'sin_clasificar' ? '' : fila('Ubicación', nombreLugar(l))}${fila('Superficie', d.superficie && `${Number(d.superficie).toLocaleString('es-ES')} m²`)}${fila('Referencia catastral', d.referencia_catastral)}
        ${fila('Marca', d.marca)}${fila('Modelo', d.modelo)}${fila('Año', d.anio)}${fila('Kilómetros', d.kilometros && Number(d.kilometros).toLocaleString('es-ES'))}${fila('Combustible', d.combustible)}
      </dl></section>`;
    }).join('')}
    <section class="lote"><h2>Mis notas</h2>
      <form data-form="notas" data-id="${s.id}" class="campos">
        <label>Mi puja máxima (€)<input type="number" name="puja_maxima" min="0" step="0.01" value="${esc(g.puja_maxima)}"></label>
        <label class="ancho">Notas<textarea name="nota" rows="3">${esc(g.nota)}</textarea></label>
        <button class="boton">Guardar notas</button>
      </form></section>
    <p class="legal">Datos orientativos. Antes de pujar, comprueba siempre las cargas, las condiciones y los importes en el anuncio oficial.</p>`);
}

// Fecha y hora de un <input> interpretada siempre como hora de Madrid.
const aCampo = (f) => (f ? new Intl.DateTimeFormat('sv-SE', { ...zona, dateStyle: 'short', timeStyle: 'short' }).format(new Date(f)).replace(' ', 'T') : '');
function deCampo(v) {
  if (!v) return null;
  const utc = Date.parse(`${v}Z`);
  return new Date(2 * utc - Date.parse(`${aCampo(utc)}Z`)).toISOString();
}

function campoLote(l = {}, i) {
  const d = l.detalles ?? {};
  const tipo = l.tipo ?? 'inmueble';
  const campo = (n, t, v, extra = 'type="text"') => `<label>${t}<input name="${n}" value="${esc(v)}" ${extra}></label>`;
  const num = 'type="number" min="0" step="0.01"';
  return `<fieldset class="lote-form" data-tipo="${tipo}" data-detalles="${esc(JSON.stringify(d))}"><legend>Lote ${i + 1}</legend><div class="campos">
    <label>Tipo<select name="tipo">${Object.entries(TIPOS).map(([k, t]) => `<option value="${k}" ${k === tipo ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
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
    for (const k of Object.values(propios).flat()) delete detalles[k];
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

async function recargar() {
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
    const y = scrollY;
    pintar();
    scrollTo(0, y);
    document.querySelector(`[data-accion="favorita"][data-id="${s.id}"]`)?.focus();
  },
  async descartar(b) {
    if (!confirm('¿Descartar esta subasta? Dejará de aparecer en la web.')) return;
    await datos.descartar(+b.dataset.id);
    await recargar();
    avisar('Subasta descartada.');
    location.hash = '#/inicio';
  },
  async salir() {
    await datos.salir();
    if (MODO_PRUEBA) { await recargar(); pintar(); } else { dentro = false; subastas = []; login(); }
  },
  limpiar(b) { filtros[b.dataset.seccion] = { ...FILTRO_VACIO }; pintar(); },
  volver(_, e) { if (history.length > 1) { e.preventDefault(); history.back(); } },
  'otro-lote'() { const c = document.getElementById('lotes'); c.insertAdjacentHTML('beforeend', campoLote({}, c.children.length)); },
  'quitar-lote'(b) {
    b.closest('fieldset').remove();
    document.querySelectorAll('#lotes legend').forEach((l, i) => (l.textContent = `Lote ${i + 1}`));
  },
  exportar() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(subastas, null, 2)], { type: 'application/json' }));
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
    } else if (f.dataset.form === 'subasta') await guardarFormulario(f);
  });
  if (boton) boton.disabled = false;
});

document.addEventListener('input', (e) => {
  const f = e.target.closest('[data-form="filtros"]');
  if (f) {
    const clave = f.dataset.seccion;
    Object.assign(filtros[clave], Object.fromEntries(new FormData(f)));
    if (e.target.name === 'ccaa') { filtros[clave].prov = ''; pintar(); document.querySelector('[name="ccaa"]').focus(); } else pintarResultados(clave);
  }
  const lote = e.target.closest('.lote-form');
  if (lote && e.target.name === 'tipo') lote.dataset.tipo = e.target.value;
  if (lote && e.target.name === 'cod_provincia') lote.querySelector('[name="cod_municipio"]').innerHTML = opcionesMunicipio(e.target.value);
});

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
