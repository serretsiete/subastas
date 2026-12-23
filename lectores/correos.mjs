// Guarda las subastas de los correos de alerta que manda el programa de Google (ver supabase/13_correos.sql).
// Lo ejecuta GitHub Actions. No entra en el portal: solo lee los correos que has recibido.
import { combinar } from '../web/js/rellenar.js';
import { leerCorreo } from './analizar_correos.mjs';
import { anotar, consultar, lugares, supabase } from './comun.mjs';

const [conexion] = await consultar('conexion_correos?select=creada,ultimo');
if (!conexion?.ultimo) console.log('Los correos de alerta aún no están conectados.');
else {
  const errores = [], hechos = [], busquedas = new Set(), vistas = new Set();
  let nuevas = 0;
  if (Date.now() - Date.parse(conexion.ultimo) > 26 * 3_600_000) errores.push(`Google no manda los correos desde el ${conexion.ultimo.slice(0, 10)}. Vuelve a conectarlos.`);
  // De uno en uno: pueden ser grandes.
  for (const { id } of await consultar('correos_alerta?select=id&leido=is.null&order=recibido')) {
    try {
      const [{ texto }] = await consultar(`correos_alerta?select=texto&id=eq.${encodeURIComponent(id)}`);
      const { lista, busquedas: suyas } = leerCorreo(texto, lugares);
      const previas = new Map();
      for (let i = 0; i < lista.length; i += 40) {
        const ids = lista.slice(i, i + 40).map((x) => x.id).join(',');
        for (const s of await consultar(`subastas?select=*,lotes(*)&id_oficial=in.(${ids})`)) previas.set(s.id_oficial, s);
      }
      let fallos = 0;
      for (const x of lista) {
        const previa = previas.get(x.id);
        vistas.add(x.id);
        if (previa?.descartada) continue;
        try {
          await supabase('rpc/guardar_subasta', { p: combinar(previa, x, lugares.municipios), p_id: previa?.id ?? null });
          if (!previa) nuevas++;
        } catch (e) { fallos++; errores.push(`${x.id}: ${e.message}`); }
      }
      if (!fallos) { hechos.push(id); suyas.forEach((b) => busquedas.add(b)); }
    } catch (e) { errores.push(`Correo ${id}: ${e.message}`); }
  }
  if (hechos.length) await supabase('rpc/apuntar_correos', { p_ids: hechos, p_busquedas: [...busquedas] });
  console.log(`Correos leídos: ${hechos.length}.`);
  await anotar('boe_alertas', vistas.size, nuevas, errores);
}
