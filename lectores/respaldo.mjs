// La lectura diaria la pide la base de datos a su hora (supabase/14_horario.sql). La de GitHub, que a veces
// sale con horas de retraso, queda de respaldo: si ya se ha leido hace poco, no se repite.
import { consultar } from './comun.mjs';

const [ultima] = await consultar('ejecuciones?select=momento&fuente=eq.boe_api&order=momento.desc&limit=1');
if (ultima && Date.now() - Date.parse(ultima.momento) < 6 * 3_600_000) console.log('FUENTE=ninguna');
