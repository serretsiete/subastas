-- Panel de control: pedir desde la web que se lea una fuente, o todas.
-- Pegar entero en SQL Editor y pulsar Run. Solo se ejecuta una vez.
-- El permiso de GitHub NO va aqui: se guarda cifrado en Vault con el nombre github_lecturas.
begin;

create extension if not exists http with schema extensions;

-- La ultima vez que se pidio cada fuente.
create table public.peticiones (
  fuente   text primary key,
  momento  timestamptz not null default now()
);
alter table public.peticiones enable row level security;
create policy propietario_lee on public.peticiones for select to authenticated
  using ((select public.es_propietario()));
revoke all on public.peticiones from anon, authenticated;
grant select on public.peticiones to authenticated;

create function public.sincronizacion_lista() returns boolean
language sql stable security definer set search_path = '' as $$
  select public.es_propietario() and exists (select 1 from vault.secrets where name = 'github_lecturas');
$$;

-- Devuelve: pedida, en_marcha, sin_conectar, sin_permiso o fallo.
create function public.sincronizar(p_fuente text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  todas constant text[] := array['boe_api', 'seg_social', 'cido', 'placsp', 'placsp_autonomicas', 'decomisos', 'aduanas'];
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

revoke execute on function public.sincronizacion_lista(), public.sincronizar(text) from public, anon, authenticated;
grant execute on function public.sincronizacion_lista(), public.sincronizar(text) to authenticated;

commit;
