// Acceso a los datos: Supabase si esta configurado, o ejemplos guardados en el navegador.
import { SUPABASE_URL, SUPABASE_CLAVE_PUBLICA } from './config.js';
import { ejemplos } from './ejemplos.js';

// Con ?prueba en la direccion se abre la demostracion, sin tocar los datos reales.
export const MODO_PRUEBA = !SUPABASE_URL || !SUPABASE_CLAVE_PUBLICA || new URLSearchParams(location.search).has('prueba');

function conSupabase() {
  let sb;
  const ok = ({ data, error }) => {
    if (error) throw new Error(error.message);
    return data;
  };
  return {
    async iniciar(alCambiar) {
      const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0/+esm');
      sb = createClient(SUPABASE_URL, SUPABASE_CLAVE_PUBLICA);
      sb.auth.onAuthStateChange((evento) => { if (evento === 'SIGNED_OUT') alCambiar(); });
      return !!(await sb.auth.getSession()).data.session;
    },
    async entrar(email, password) { ok(await sb.auth.signInWithPassword({ email, password })); },
    async salir() { await sb.auth.signOut(); },
    async permitido() { return ok(await sb.rpc('es_propietario')); },
    async listar() {
      const todo = [];
      for (let desde = 0; ; desde += 1000) {
        const parte = ok(await sb.from('subastas').select('*, lotes(*), seguimiento(*)')
          .eq('descartada', false).order('id').range(desde, desde + 999));
        todo.push(...parte);
        if (parte.length < 1000) return todo;
      }
    },
    /** Identificadores de las descartadas: siguen guardadas, pero no salen en la lista. */
    async descartadas() {
      const todo = [];
      for (let desde = 0; ; desde += 1000) {
        const parte = ok(await sb.from('subastas').select('id_oficial').eq('descartada', true).order('id').range(desde, desde + 999));
        todo.push(...parte.map((s) => s.id_oficial));
        if (parte.length < 1000) return todo;
      }
    },
    async guardar(p, id) { return ok(await sb.rpc('guardar_subasta', { p, p_id: id ?? null })); },
    async seguir(subasta_id, cambios) { ok(await sb.from('seguimiento').upsert({ subasta_id, ...cambios })); },
    async descartar(id, descartada = true) { ok(await sb.from('subastas').update({ descartada }).eq('id', id)); },
    async fotos() {
      const todo = [];
      for (let desde = 0; ; desde += 100) {
        const parte = ok(await sb.from('fotos').select('id, subasta_id, datos').order('id').range(desde, desde + 99));
        todo.push(...parte);
        if (parte.length < 100) return todo;
      }
    },
    async anadirFoto(subasta_id, datos) { return ok(await sb.from('fotos').insert({ subasta_id, datos }).select('id, subasta_id, datos').single()); },
    async quitarFoto(id) { ok(await sb.from('fotos').delete().eq('id', id)); },
    async ajuste(nombre) { return ok(await sb.from('ajustes').select('valor').eq('nombre', nombre).maybeSingle())?.valor ?? ''; },
    async guardarAjuste(nombre, valor) { ok(await (valor ? sb.from('ajustes').upsert({ nombre, valor }) : sb.from('ajustes').delete().eq('nombre', nombre))); },
    async ejecuciones() { return ok(await sb.from('ejecuciones').select('*').order('momento', { ascending: false }).limit(200)); },
    /** Las mas recientes de toda España y todas las de la provincia. */
    async adjudicaciones(tipo, prov) {
      const base = () => sb.from('adjudicaciones').select('*').eq('tipo', tipo).order('fecha', { ascending: false }).limit(1000);
      const partes = await Promise.all([base(), ...(prov ? [base().eq('cod_provincia', prov)] : [])]);
      return [...new Map(partes.flatMap(ok).map((x) => [x.id, { ...x, salida: Number(x.salida), importe: x.importe == null ? null : Number(x.importe) }])).values()];
    },
    /** Provincia y organismo de cada venta ya resuelta. */
    async ventasPasadas() {
      const todo = [];
      for (let desde = 0; ; desde += 1000) {
        const parte = ok(await sb.from('adjudicaciones').select('cod_provincia, organismo').not('cod_provincia', 'is', null).order('id').range(desde, desde + 999));
        todo.push(...parte);
        if (parte.length < 1000) return todo;
      }
    },
    async peticiones() { return ok(await sb.from('peticiones').select('*')); },
    async sincronizacionLista() { return ok(await sb.rpc('sincronizacion_lista')); },
    async estadoCorreos() { return ok(await sb.rpc('estado_correos')); },
    /** Clave nueva para el programa de Google; la anterior deja de valer. */
    async conectarCorreos() { return ok(await sb.rpc('conectar_correos')); },
    async sincronizar(p_fuente) { return ok(await sb.rpc('sincronizar', { p_fuente })); },
  };
}

function conEjemplos() {
  const CLAVE = 'subastas-prueba-v1';
  let filas, fotos = [], ultima = 0, ajuste = '', pedidas = []; // las fotos de prueba no se guardan
  const hace = (h) => new Date(Date.now() - h * 3_600_000).toISOString();
  const cargas = [['boe_api', 3, 41, 12], ['seg_social', 3, 230, 4], ['cido', 3, 58, 0], ['placsp', 3, 1200, 2], ['placsp_autonomicas', 27, 800, 1], ['decomisos', 3, 9, 0, 'Lote 3: HTTP 500'], ['aduanas', 3, 0, 0, 'HTTP 503 en la página de Aduanas'], ['patrimonio_estado', 3, 13, 5], ['base_tarragona', 3, 0, 0], ['defensa', 3, 1, 0], ['boletines', 3, 540, 5, 'Soria: fetch failed']]
    .map(([fuente, h, leidas, nuevas, errores = null]) => ({ fuente, momento: hace(h), leidas, nuevas, errores }));
  const guardarTodo = () => localStorage.setItem(CLAVE, JSON.stringify(filas));
  const buscar = (id) => filas.find((s) => s.id === id);
  return {
    async iniciar() {
      filas = JSON.parse(localStorage.getItem(CLAVE) ?? 'null') ?? ejemplos();
      return true;
    },
    async entrar() {},
    async salir() { localStorage.removeItem(CLAVE); filas = ejemplos(); },
    async permitido() { return true; },
    async listar() { return structuredClone(filas.filter((s) => !s.descartada)); },
    async descartadas() { return filas.filter((s) => s.descartada).map((s) => s.id_oficial); },
    async guardar(p, id) {
      const lotes = p.lotes.map((l, i) => ({ ...l, numero: l.numero ?? i + 1 }));
      if (id) Object.assign(buscar(id), p, { lotes });
      else filas.push({ ...p, lotes, id: (id = Math.max(0, ...filas.map((s) => s.id)) + 1), creada: new Date().toISOString(), seguimiento: null });
      guardarTodo();
      return id;
    },
    async seguir(id, cambios) { const s = buscar(id); s.seguimiento = { ...s.seguimiento, ...cambios }; guardarTodo(); },
    async descartar(id, descartada = true) { buscar(id).descartada = descartada; guardarTodo(); },
    async fotos() { return [...fotos]; },
    async anadirFoto(subasta_id, datos) { const f = { id: ++ultima, subasta_id, datos }; fotos.push(f); return f; },
    async quitarFoto(id) { fotos = fotos.filter((f) => f.id !== id); },
    async ajuste() { return ajuste; },
    async guardarAjuste(nombre, valor) { ajuste = valor; },
    async ejecuciones() { return [...cargas]; },
    async adjudicaciones(tipo) {
      const xs = { inmueble: [['Parcela industrial', 60000, 60100, 1], ['Vivienda en la calle Mayor', 105000, 150000, 3], ['Piso segundo, calle Nueva 10', 62385, 77495, 15], ['Vivienda unifamiliar', 48000, 51000, 2], ['Casa en la plaza', 39000, 39100, 1], ['Piso primero', 71000, 88000, 6], ['Vivienda en ruina', 15000, null, 0], ['Plaza de garaje', 11810, 12400, 4]], vehiculo: [['Vehículo Renault Kangoo', 600, 1250, 7], ['Turismo Ford Focus', 900, 1500, 5]] }[tipo] ?? [];
      return xs.map(([descripcion, salida, importe, ofertas], i) => ({ id: `demo-${i}`, estado: importe ? 'vendida' : 'desierta', tipo, descripcion, organismo: 'Ayuntamiento de ejemplo', cod_provincia: '25', cod_municipio: null, superficie: null, salida, importe, ofertas, fecha: hace(24 * 20 * (i + 1)).slice(0, 10) }));
    },
    async ventasPasadas() { return [{ cod_provincia: '33', organismo: 'Ayuntamiento de ejemplo' }]; },
    async peticiones() { return [...pedidas]; },
    async sincronizacionLista() { return true; },
    async estadoCorreos() { return null; },
    async conectarCorreos() { return 'clave-de-prueba'; },
    async sincronizar(cual) {
      const suyas = cargas.filter((c, i) => (cual === 'todas' || c.fuente === cual) && cargas.findIndex((x) => x.fuente === c.fuente) === i);
      const momento = hace(0);
      pedidas = [...pedidas.filter((p) => !suyas.some((c) => c.fuente === p.fuente)), ...suyas.map(({ fuente }) => ({ fuente, momento }))];
      setTimeout(() => { for (const { fuente, leidas } of suyas) cargas.unshift({ fuente, momento: hace(0), leidas: leidas || 7, nuevas: 1, errores: null }); }, 3000);
      return 'pedida';
    },
  };
}

export const datos = MODO_PRUEBA ? conEjemplos() : conSupabase();
