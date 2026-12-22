-- Ejecuta el borrado cada noche (02:15 UTC). Pegar en SQL Editor despues de 01_esquema.sql.
create extension if not exists pg_cron;

select cron.schedule('limpieza-diaria', '15 2 * * *', 'select public.mantenimiento()');
