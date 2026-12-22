// Se abren en el navegador con probar.ps1: http://localhost:8123/pruebas/
// La base de datos es un Postgres real (PGlite) que corre dentro de la pagina.
import { PGlite } from 'https://cdn.jsdelivr.net/npm/@electric-sql/pglite@0.6.4/dist/index.js';
import { anunciosDeSubasta, analizar, fechaMadrid } from '../lectores/analizar.mjs';

const salida = document.getElementById('r');
let fallos = 0, total = 0;
const igual = (nombre, real, esperado) => {
  total++;
  const bien = JSON.stringify(real) === JSON.stringify(esperado);
  if (!bien) fallos++;
  salida.textContent += `${bien ? 'OK   ' : 'FALLO'} ${nombre}${bien ? '' : `\n      real:     ${JSON.stringify(real)}\n      esperado: ${JSON.stringify(esperado)}`}\n`;
};
const falla = async (nombre, fn) => {
  let error = null;
  try { await fn(); } catch (e) { error = e; }
  igual(nombre, !!error, true);
};
const texto = (u) => fetch(u).then((r) => r.text());

async function lector() {
  const lugares = { provincias: await (await fetch('../web/datos/provincias.json')).json(), municipios: await (await fetch('../web/datos/municipios.json')).json() };
  const leer = async (id, titulo, departamento = 'MINISTERIO') => analizar({ id, titulo, departamento, fecha: '2026-12-21', html: await texto(`${id}.html`) }, lugares);

  const aeat = await leer('BOE-B-2026-41677', 'U.R. SUBASTAS CATALUÑA');
  igual('AEAT: identificador, organismo y tipo', [aeat.id_oficial, aeat.organismo, aeat.lotes[0].tipo], ['SUB-AT-2026-26R0886001411', 'Agencia Tributaria · CATALUÑA', 'sin_clasificar']);

  const bcn = await leer('BOE-B-2026-41859', 'Resolución de la Tesorería General de la Seguridad Social por la que se anuncia primera subasta pública para la enajenación de inmuebles de su propiedad en la provincia de Barcelona, localidad Barcelona.');
  igual('Barcelona: precios y depósitos por lote', bcn.lotes.map((l) => [l.tipo, l.cod_municipio, l.valor_subasta, l.deposito]), [['inmueble', '08019', 400832, 20041.6], ['inmueble', '08019', 908412, 45420.6]]);
  igual('Barcelona: plazo y acto en hora de Madrid', [bcn.fin, bcn.celebracion], ['2027-02-05T13:00:00.000Z', '2027-02-18T09:30:00.000Z']);
  igual('Barcelona: referencia catastral', bcn.lotes[1].detalles.referencia_catastral, '3053910DF3835C0001UZ');
  igual('Superficie: total sí, parcial no', bcn.lotes.map((l) => l.detalles.superficie ?? null), [null, 1110.7]);
  igual('No se guarda el nombre de quien firma', /Firmante/.test(JSON.stringify(bcn)), false);

  const bilbao = 'Resolución de la Tesorería General de la Seguridad Social de Bizkaia por la que se anuncia la segunda Subasta Pública para la enajenación de un inmueble de su propiedad en Bilbao (Bizkaia).';
  igual('Inmueble fuera de Cataluña: se ignora', await leer('BOE-B-2026-41860', bilbao), null);
  const html = (c) => `<div id="textoxslt"><p class="parrafo">${c}</p><!-- #textoxslt -->`;
  const furgo = analizar({ id: 'X', titulo: 'Anuncio de subasta de vehículos en Bilbao (Bizkaia)', departamento: 'D', fecha: '2026-12-21', html: html('Furgoneta. Tipo de salida: 2.100,50 euros.') }, lugares);
  igual('Vehículo fuera de Cataluña: se guarda', [furgo.lotes[0].tipo, furgo.lotes[0].cod_municipio, furgo.lotes[0].valor_subasta], ['vehiculo', '48020', 2100.5]);
  igual('Hora de verano', fechaMadrid(2027, 7, 1, 14, 0), '2027-07-01T12:00:00.000Z');
  igual('Sumario: objeto único y sección correcta', anunciosDeSubasta({ data: { sumario: { diario: { seccion: [
    { codigo: '3', departamento: { nombre: 'T', item: { identificador: 'A', titulo: 'Subastas de Letras del Tesoro' } } },
    { codigo: '5B', departamento: { nombre: 'H', epigrafe: { item: { identificador: 'B', titulo: 'U.R. SUBASTAS MURCIA' } } } }] } } } }).map((a) => a.id), ['B']);
}

async function base() {
  const db = new PGlite();
  // Lo minimo que Supabase ya trae de serie.
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create table auth.users (id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated, service_role;
    insert into auth.users values ('00000000-0000-0000-0000-000000000001', 'yo@x.es'), ('00000000-0000-0000-0000-000000000002', 'otro@x.es');`);
  await db.exec(await texto('../supabase/01_esquema.sql'));
  await db.exec(await texto('../supabase/04_fotos.sql'));
  await db.exec(`insert into public.usuarios_permitidos values ('00000000-0000-0000-0000-000000000001')`);
  const como = (rol, uid = '') => db.exec(`reset role; set test.uid = '${uid}'; set role ${rol};`);
  const uno = async (q, p) => Object.values((await db.query(q, p)).rows[0] ?? {})[0];
  const en = (d) => new Date(Date.now() + d * 86_400_000).toISOString();
  const alta = (id, extra = {}) => ({ id_oficial: id, fuente: 'boe_api', titulo: id, lotes: [{ tipo: 'inmueble' }, { tipo: 'vehiculo' }], ...extra });
  const importar = (p) => uno('select public.importar_subasta($1)', [p]);

  await como('service_role');
  igual('Importar una nueva', await importar(alta('vieja', { fin: en(-31) })), true);
  igual('Importar repetida no duplica', await importar(alta('vieja')), false);
  await importar(alta('reciente', { fin: en(-10) }));
  await importar(alta('futura', { fin: en(5) }));
  await importar(alta('acto posterior', { fin: en(-31), celebracion: en(-5) }));
  await importar(alta('suspendida', { fin: en(-60), estado: 'suspendida' }));
  await importar(alta('cancelada', { fin: en(-60), estado: 'cancelada' }));
  await importar(alta('sin fecha antigua', { publicada: en(-100).slice(0, 10) }));
  await importar(alta('sin fecha favorita', { publicada: en(-100).slice(0, 10) }));
  await falla('Sin lotes se rechaza entera', () => importar(alta('rota', { lotes: [] })));
  await falla('Dato inválido se rechaza entero', () => importar(alta('rota', { lotes: [{ tipo: 'nave' }] })));
  await db.exec(`insert into public.ejecuciones (fuente) values ('boe_api')`);

  const YO = '00000000-0000-0000-0000-000000000001', OTRO = '00000000-0000-0000-0000-000000000002';
  await como('authenticated', YO);
  igual('El propietario ve las 8', +(await uno('select count(*) from public.subastas')), 8);
  await db.exec(`insert into public.seguimiento (subasta_id, favorita, nota) select id, true, 'x' from public.subastas where id_oficial in ('vieja', 'sin fecha favorita')`);
  const idFutura = await uno(`select id from public.subastas where id_oficial = 'futura'`);
  await db.query('select public.guardar_subasta($1, $2)', [alta('futura', { titulo: 'Cambiada', fin: en(5), lotes: [{ tipo: 'vehiculo', valor_subasta: 100 }] }), idFutura]);
  igual('Editar cambia título y lotes', (await db.query('select titulo, (select count(*)::int from public.lotes where subasta_id = s.id) n from public.subastas s where id = $1', [idFutura])).rows[0], { titulo: 'Cambiada', n: 1 });
  igual('El propietario ve las cargas', +(await uno('select count(*) from public.ejecuciones')), 1);
  await db.exec(`insert into public.fotos (subasta_id, datos) select id, 'data:image/jpeg;base64,AAAA' from public.subastas where id_oficial in ('vieja', 'futura')`);
  await falla('Una foto que no es imagen se rechaza', () => db.exec(`insert into public.fotos (subasta_id, datos) select id, 'https://x.es/a.jpg' from public.subastas limit 1`));
  await falla('La web no puede ejecutar la limpieza', () => db.query('select public.mantenimiento()'));

  await como('authenticated', OTRO);
  igual('Otro usuario no ve nada', +(await uno('select count(*) from public.subastas')), 0);
  igual('Otro usuario no ve las fotos', +(await uno('select count(*) from public.fotos')), 0);
  await falla('Otro usuario no puede guardar', () => db.query('select public.guardar_subasta($1)', [alta('intruso')]));
  await falla('Otro usuario no puede darse acceso', () => db.exec(`insert into public.usuarios_permitidos values ('${OTRO}')`));
  await como('anon');
  await falla('Sin login no se puede leer', () => db.query('select * from public.subastas'));

  await db.exec('reset role');
  igual('La limpieza borra 2', await uno('select public.mantenimiento()'), 2);
  igual('Quedan las que tocan', (await db.query('select id_oficial from public.subastas order by 1')).rows.map((r) => r.id_oficial).sort(), ['acto posterior', 'cancelada', 'futura', 'reciente', 'sin fecha favorita', 'suspendida']);
  igual('No quedan lotes ni notas sueltos', [+(await uno('select count(*) from public.lotes')), +(await uno('select count(*) from public.seguimiento'))], [11, 1]);
  igual('Las fotos se borran con su subasta', +(await uno('select count(*) from public.fotos')), 1);
  igual('La reciente pasa a finalizada', await uno(`select estado from public.subastas where id_oficial = 'reciente'`), 'finalizada');
}

for (const [nombre, fn] of [['Lector del BOE', lector], ['Base de datos', base]]) {
  salida.textContent += `\n${nombre}\n`;
  try { await fn(); } catch (e) { fallos++; salida.textContent += `ERROR ${e.message}\n${e.stack}\n`; }
}
salida.textContent += `\nFIN: ${total - fallos} de ${total} correctas, ${fallos} fallos.`;
