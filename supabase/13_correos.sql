-- Correos de alerta del Portal de Subastas: un programa de Google Apps Script los manda aqui y el lector los guarda.
-- Pegar entero en SQL Editor y pulsar Run. Solo se ejecuta una vez.
begin;

-- Una sola conexion. De la clave solo se guarda su huella.
create table public.conexion_correos (
  unica      boolean primary key default true check (unica),
  huella     text not null,
  creada     timestamptz not null default now(),
  ultimo     timestamptz,                    -- ultima vez que Google ha llamado, traiga correos o no
  busquedas  text[] not null default '{}'    -- nombres de las busquedas que han llegado
);
create table public.correos_alerta (
  id        text primary key check (length(id) between 1 and 100),
  recibido  timestamptz not null,
  texto     text not null check (length(texto) <= 5000000),
  leido     timestamptz
);
alter table public.conexion_correos enable row level security;
alter table public.correos_alerta   enable row level security;
revoke all on public.conexion_correos, public.correos_alerta from anon, authenticated;
grant select on public.conexion_correos, public.correos_alerta to service_role;

-- Lanza una lectura en GitHub. No comprueba quien la pide: solo la llaman las funciones de abajo.
create function public.lanzar_lectura(p_fuente text) returns text
language plpgsql security definer set search_path = '' as $$
declare v_token text; v_estado int;
begin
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
  return 'pedida';
end $$;

-- Clave nueva para el programa de Google. La anterior deja de valer. Solo se ve esta vez.
create function public.conectar_correos() returns text
language plpgsql security definer set search_path = '' as $$
declare v_clave text := encode(extensions.gen_random_bytes(32), 'hex');
begin
  if not public.es_propietario() then raise exception 'No permitido'; end if;
  insert into public.conexion_correos (huella) values (encode(sha256(convert_to(v_clave, 'UTF8')), 'hex'))
  on conflict (unica) do update set huella = excluded.huella, creada = now(), ultimo = null;
  return v_clave;
end $$;

create function public.estado_correos() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.es_propietario() then raise exception 'No permitido'; end if;
  return (select jsonb_build_object('ultimo', ultimo, 'busquedas', busquedas) from public.conexion_correos);
end $$;

-- La llama Google con su clave. Devuelve cuantos correos eran nuevos.
create function public.recibir_correos(p_clave text, p_correos jsonb) returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  update public.conexion_correos set ultimo = now()
   where huella = encode(sha256(convert_to(coalesce(p_clave, ''), 'UTF8')), 'hex');
  if not found then raise exception 'Clave no válida'; end if;
  if jsonb_typeof(p_correos) is distinct from 'array' or jsonb_array_length(p_correos) > 50 then raise exception 'Lista no válida'; end if;
  insert into public.correos_alerta (id, recibido, texto)
  select c ->> 'id', (c ->> 'recibido')::timestamptz, c ->> 'texto' from jsonb_array_elements(p_correos) c
  on conflict (id) do nothing;
  get diagnostics n = row_count;
  if n > 0 then perform public.lanzar_lectura('boe_alertas'); end if; -- si falla, los lee la siguiente pasada
  return n;
end $$;

-- El lector apunta los que ya ha guardado y borra los de hace mas de un mes.
create function public.apuntar_correos(p_ids text[], p_busquedas text[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.correos_alerta set leido = now() where id = any (p_ids);
  update public.conexion_correos set busquedas = array(select distinct unnest(busquedas || p_busquedas) order by 1) where true;
  delete from public.correos_alerta where leido < now() - interval '30 days';
end $$;

create or replace function public.sincronizar(p_fuente text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  todas constant text[] := array['boe_api', 'boe_alertas', 'seg_social', 'cido', 'placsp', 'placsp_autonomicas', 'decomisos', 'aduanas', 'patrimonio_estado', 'bizkaia', 'caceres', 'base_tarragona', 'defensa', 'boletines'];
  v text;
begin
  if not public.es_propietario() then raise exception 'No permitido'; end if;
  if p_fuente is null or p_fuente <> all (todas || 'todas'::text) then raise exception 'Fuente desconocida'; end if;
  -- Pulsar dos veces seguidas no lanza dos lecturas.
  if exists (select 1 from public.peticiones where fuente = p_fuente and momento > now() - interval '2 minutes') then
    return 'en_marcha';
  end if;
  v := public.lanzar_lectura(p_fuente);
  if v = 'pedida' then
    insert into public.peticiones (fuente)
    select unnest(case when p_fuente = 'todas' then todas || 'todas'::text else array[p_fuente] end)
    on conflict (fuente) do update set momento = now();
  end if;
  return v;
end $$;

revoke execute on function public.lanzar_lectura(text), public.conectar_correos(), public.estado_correos(), public.recibir_correos(text, jsonb), public.apuntar_correos(text[], text[]) from public, anon, authenticated, service_role;
grant execute on function public.conectar_correos(), public.estado_correos() to authenticated;
grant execute on function public.recibir_correos(text, jsonb) to anon;
grant execute on function public.apuntar_correos(text[], text[]) to service_role;

commit;
