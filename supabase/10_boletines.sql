-- Boletines provinciales como fuente nueva.
-- Pegar entero en SQL Editor y pulsar Run. Solo se ejecuta una vez.
begin;

alter table public.subastas drop constraint subastas_fuente_check;
alter table public.subastas add constraint subastas_fuente_check
  check (fuente in ('boe_api', 'boe_alertas', 'aeat', 'seg_social', 'atc', 'cido', 'placsp', 'decomisos', 'aduanas', 'patrimonio_estado', 'bizkaia', 'caceres', 'base_tarragona', 'defensa', 'boletines', 'manual'));

create or replace function public.sincronizar(p_fuente text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  todas constant text[] := array['boe_api', 'seg_social', 'cido', 'placsp', 'placsp_autonomicas', 'decomisos', 'aduanas', 'patrimonio_estado', 'bizkaia', 'caceres', 'base_tarragona', 'defensa', 'boletines'];
  v_token text;
  v_estado int;
begin
  if not public.es_propietario() then raise exception 'No permitido'; end if;
  if p_fuente is null or p_fuente <> all (todas || 'todas'::text) then raise exception 'Fuente desconocida'; end if;

  -- Pulsar dos veces seguidas no lanza dos lecturas.
  if exists (select 1 from public.peticiones where fuente = p_fuente and momento > now() - interval '2 minutes') then
    return 'en_marcha';
  end if;

  select decrypted_secret into v_token from vault.decrypted_secrets where name = 'github_lecturas';
  if v_token is null then return 'sin_conectar'; end if;

  begin
    select status into v_estado from extensions.http((
      'POST', 'https://api.github.com/repos/serretsiete/subastas/actions/workflows/leer-boe.yml/dispatches',
      array[
        extensions.http_header('Authorization', 'Bearer ' || trim(v_token)),
        extensions.http_header('Accept', 'application/vnd.github+json'),
        extensions.http_header('User-Agent', 'subastas-panel')
      ],
      'application/json',
      jsonb_build_object('ref', 'main', 'inputs', jsonb_build_object('fuente', p_fuente))::text
    )::extensions.http_request);
  exception when others then
    return 'fallo'; -- sin el detalle, que podria llevar el permiso
  end;
  if v_estado in (401, 403, 404) then return 'sin_permiso'; end if;
  if v_estado not between 200 and 299 then return 'fallo'; end if;

  insert into public.peticiones (fuente)
  select unnest(case when p_fuente = 'todas' then todas || 'todas'::text else array[p_fuente] end)
  on conflict (fuente) do update set momento = now();
  return 'pedida';
end $$;

commit;
