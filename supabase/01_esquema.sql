-- Subastas: tablas, seguridad y borrado.
-- Pegar entero en Supabase > SQL Editor y pulsar Run. Solo se ejecuta una vez.

create table public.usuarios_permitidos (
  user_id uuid primary key references auth.users (id) on delete cascade
);

create table public.subastas (
  id            bigint generated always as identity primary key,
  id_oficial    text not null unique,            -- SUB-AT-..., BOE-B-... o MANUAL-...
  fuente        text not null check (fuente in ('boe_api', 'boe_alertas', 'aeat', 'seg_social', 'atc', 'manual')),
  organismo     text,
  titulo        text not null check (length(titulo) between 1 and 500),
  estado        text not null default 'activa' check (estado in ('activa', 'finalizada', 'suspendida', 'cancelada')),
  publicada     date,
  inicio        timestamptz,
  fin           timestamptz,                     -- ultimo momento para pujar u ofertar
  celebracion   timestamptz,                     -- acto presencial, si lo hay
  enlace        text check (enlace is null or enlace ~ '^https?://'),
  enlace_boe    text check (enlace_boe is null or enlace_boe ~ '^https?://'),
  descartada    boolean not null default false,
  cerrada_el    timestamptz,
  borrar_el     date,
  creada        timestamptz not null default now(),
  actualizada   timestamptz not null default now()
);

create table public.lotes (
  id              bigint generated always as identity primary key,
  subasta_id      bigint not null references public.subastas (id) on delete cascade,
  numero          int not null default 1,
  tipo            text not null default 'sin_clasificar'
                  check (tipo in ('inmueble', 'vehiculo', 'pertenencia', 'sin_clasificar')),
  descripcion     text,
  cod_provincia   text check (cod_provincia ~ '^\d{2}$'),
  cod_municipio   text check (cod_municipio ~ '^\d{5}$'),
  valor_subasta   numeric(14, 2) check (valor_subasta >= 0),
  tasacion        numeric(14, 2) check (tasacion >= 0),
  puja_minima     numeric(14, 2) check (puja_minima >= 0),
  deposito        numeric(14, 2) check (deposito >= 0),
  detalles        jsonb not null default '{}',   -- marca, modelo, superficie, referencia catastral...
  unique (subasta_id, numero)
);

create table public.seguimiento (
  subasta_id   bigint primary key references public.subastas (id) on delete cascade,
  favorita     boolean not null default false,
  nota         text,
  puja_maxima  numeric(14, 2) check (puja_maxima >= 0)
);

create table public.ejecuciones (
  id        bigint generated always as identity primary key,
  fuente    text not null,
  momento   timestamptz not null default now(),
  leidas    int not null default 0,
  nuevas    int not null default 0,
  errores   text
);

create index subastas_borrar_idx on public.subastas (borrar_el);
create index ejecuciones_momento_idx on public.ejecuciones (fuente, momento desc);

-- ---------------------------------------------------------------- Borrado
-- Terminada: 30 dias desde el fin. Cancelada: 30 dias desde que se cancela.
-- Suspendida: no caduca. Sin ninguna fecha: 90 dias desde su publicacion.
create function public.calcular_borrado() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.estado = 'cancelada' then
    new.cerrada_el := coalesce(new.cerrada_el, now());
  else
    new.cerrada_el := null;
  end if;

  new.borrar_el := case
    when new.estado = 'suspendida' then null
    when new.estado = 'cancelada'
      then (new.cerrada_el at time zone 'Europe/Madrid')::date + 30
    when greatest(new.fin, new.celebracion) is not null
      then (greatest(new.fin, new.celebracion) at time zone 'Europe/Madrid')::date + 30
    else coalesce(new.publicada, (new.creada at time zone 'Europe/Madrid')::date) + 90
  end;
  new.actualizada := now();
  return new;
end $$;

create trigger subastas_borrado before insert or update on public.subastas
  for each row execute function public.calcular_borrado();

create function public.mantenimiento() returns int
language plpgsql set search_path = '' as $$
declare borradas int;
begin
  update public.subastas set estado = 'finalizada'
   where estado = 'activa' and greatest(fin, celebracion) < now();

  -- Los lotes y el seguimiento caen por "on delete cascade".
  -- Una favorita sin fecha se conserva hasta que se le ponga una.
  delete from public.subastas s
   where s.borrar_el <= (now() at time zone 'Europe/Madrid')::date
     and not (
       s.estado = 'activa' and s.fin is null and s.celebracion is null
       and exists (select 1 from public.seguimiento g where g.subasta_id = s.id and g.favorita)
     );
  get diagnostics borradas = row_count;

  delete from public.ejecuciones where momento < now() - interval '90 days';
  return borradas;
end $$;

-- ---------------------------------------------------------------- Guardar
-- Guarda subasta y lotes en una sola operacion: o entra todo o no entra nada.
create function public.guardar_subasta(p jsonb, p_id bigint default null) returns bigint
language plpgsql set search_path = '' as $$
declare v_id bigint;
begin
  if jsonb_array_length(coalesce(p -> 'lotes', '[]')) = 0 then
    raise exception 'La subasta necesita al menos un lote';
  end if;

  if p_id is null then
    insert into public.subastas (id_oficial, fuente, organismo, titulo, estado, publicada, inicio, fin, celebracion, enlace, enlace_boe)
    values (p ->> 'id_oficial', p ->> 'fuente', p ->> 'organismo', p ->> 'titulo', coalesce(p ->> 'estado', 'activa'),
            (p ->> 'publicada')::date, (p ->> 'inicio')::timestamptz, (p ->> 'fin')::timestamptz,
            (p ->> 'celebracion')::timestamptz, p ->> 'enlace', p ->> 'enlace_boe')
    returning id into v_id;
  else
    update public.subastas set
      organismo = p ->> 'organismo', titulo = p ->> 'titulo', estado = coalesce(p ->> 'estado', 'activa'),
      inicio = (p ->> 'inicio')::timestamptz, fin = (p ->> 'fin')::timestamptz,
      celebracion = (p ->> 'celebracion')::timestamptz, enlace = p ->> 'enlace'
    where id = p_id returning id into v_id;
    if v_id is null then raise exception 'La subasta ya no existe'; end if;
    delete from public.lotes where subasta_id = v_id;
  end if;

  insert into public.lotes (subasta_id, numero, tipo, descripcion, cod_provincia, cod_municipio,
                            valor_subasta, tasacion, puja_minima, deposito, detalles)
  select v_id, n, coalesce(l ->> 'tipo', 'sin_clasificar'), l ->> 'descripcion', l ->> 'cod_provincia', l ->> 'cod_municipio',
         (l ->> 'valor_subasta')::numeric, (l ->> 'tasacion')::numeric, (l ->> 'puja_minima')::numeric,
         (l ->> 'deposito')::numeric, coalesce(l -> 'detalles', '{}')
  from jsonb_array_elements(p -> 'lotes') with ordinality as t (l, n);
  return v_id;
end $$;

-- La usan los lectores automaticos. Si ya existe no la toca, para respetar tus cambios.
create function public.importar_subasta(p jsonb) returns boolean
language plpgsql set search_path = '' as $$
begin
  if exists (select 1 from public.subastas where id_oficial = p ->> 'id_oficial') then
    return false;
  end if;
  perform public.guardar_subasta(p);
  return true;
end $$;

-- ---------------------------------------------------------------- Seguridad
create function public.es_propietario() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.usuarios_permitidos where user_id = auth.uid());
$$;

alter table public.usuarios_permitidos enable row level security;
alter table public.subastas            enable row level security;
alter table public.lotes               enable row level security;
alter table public.seguimiento         enable row level security;
alter table public.ejecuciones         enable row level security;

create policy propietario on public.subastas for all to authenticated
  using ((select public.es_propietario())) with check ((select public.es_propietario()));
create policy propietario on public.lotes for all to authenticated
  using ((select public.es_propietario())) with check ((select public.es_propietario()));
create policy propietario on public.seguimiento for all to authenticated
  using ((select public.es_propietario())) with check ((select public.es_propietario()));
create policy propietario_lee on public.ejecuciones for select to authenticated
  using ((select public.es_propietario()));

revoke all on all tables in schema public from anon, authenticated;
grant select, insert, update, delete on public.subastas, public.lotes, public.seguimiento to authenticated, service_role;
grant select on public.ejecuciones to authenticated;
grant select, insert on public.ejecuciones to service_role;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.es_propietario() to authenticated;
grant execute on function public.guardar_subasta(jsonb, bigint) to authenticated, service_role;
grant execute on function public.importar_subasta(jsonb) to service_role;
