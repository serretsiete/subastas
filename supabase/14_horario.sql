-- La lectura diaria, a su hora: la base de datos se la pide a GitHub dos veces al dia (horas UTC).
-- Pegar en SQL Editor y pulsar Run.
select cron.schedule('lectura-diaria', '23 5,17 * * *', $$select public.lanzar_lectura('todas')$$);
