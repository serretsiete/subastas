-- Los lotes conservan el numero que les da el anuncio, y el historial de precios sigue por donde iba.
-- Pegar entero en SQL Editor y pulsar Run. Solo se ejecuta una vez.
begin;

create or replace function public.guardar_subasta(p jsonb, p_id bigint default null) returns bigint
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

  -- El numero del anuncio, si viene; si no, el orden de la lista.
  insert into public.lotes (subasta_id, numero, tipo, descripcion, cod_provincia, cod_municipio,
                            valor_subasta, tasacion, puja_minima, deposito, detalles)
  select v_id, coalesce((l ->> 'numero')::int, n::int), coalesce(l ->> 'tipo', 'sin_clasificar'), l ->> 'descripcion', l ->> 'cod_provincia', l ->> 'cod_municipio',
         (l ->> 'valor_subasta')::numeric, (l ->> 'tasacion')::numeric, (l ->> 'puja_minima')::numeric,
         (l ->> 'deposito')::numeric, coalesce(l -> 'detalles', '{}')
  from jsonb_array_elements(p -> 'lotes') with ordinality as t (l, n);
  return v_id;
end $$;

-- Cuando se actualizo el anuncio: un archivo viejo no pisa lo que trajo uno mas nuevo.
alter table public.adjudicaciones add column version timestamptz;
create or replace function public.guardar_adjudicaciones(p jsonb) returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  delete from public.adjudicaciones where fecha < current_date - interval '2 years';
  insert into public.adjudicaciones as a
  select x.* from jsonb_populate_recordset(null::public.adjudicaciones, p) x
   where x.fecha >= current_date - interval '2 years' and x.fecha <= current_date
  on conflict (id) do update set estado = excluded.estado, tipo = excluded.tipo, descripcion = excluded.descripcion, organismo = excluded.organismo,
    cod_provincia = excluded.cod_provincia, cod_municipio = excluded.cod_municipio, superficie = excluded.superficie,
    salida = excluded.salida, importe = excluded.importe, ofertas = excluded.ofertas, fecha = excluded.fecha, version = excluded.version
    where a.version is null or excluded.version >= a.version;
  get diagnostics n = row_count;
  return n;
end $$;

-- Meses del historial que ya estan leidos. Solo la usan los lectores.
create table public.meses_leidos (
  fuente text not null,
  mes    text not null check (mes ~ '^\d{6}$'),
  primary key (fuente, mes)
);
alter table public.meses_leidos enable row level security;
revoke all on public.meses_leidos from anon, authenticated;
grant select, insert on public.meses_leidos to service_role;
create function public.apuntar_mes(p_fuente text, p_mes text) returns void
language sql set search_path = '' as $$
  insert into public.meses_leidos (fuente, mes) values (p_fuente, p_mes) on conflict do nothing;
$$;
revoke execute on function public.apuntar_mes(text, text) from public, anon, authenticated;
grant execute on function public.apuntar_mes(text, text) to service_role;

commit;