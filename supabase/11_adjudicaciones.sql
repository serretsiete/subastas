-- Precios a los que se han adjudicado ventas publicas, para compararlos con las abiertas.
-- Nunca se guarda quien compra. Se borran a los dos años.
-- Pegar entero en SQL Editor y pulsar Run. Solo se ejecuta una vez.
begin;

create table public.adjudicaciones (
  id             text primary key,
  estado         text not null check (estado in ('vendida', 'desierta')),
  tipo           text not null,
  descripcion    text,
  organismo      text,
  cod_provincia  text,
  cod_municipio  text,
  superficie     numeric,
  salida         numeric not null check (salida > 0),
  importe        numeric,
  ofertas        int,
  fecha          date not null,
  check ((estado = 'vendida') = (importe is not null))
);
create index adjudicaciones_tipo on public.adjudicaciones (tipo, fecha desc);
alter table public.adjudicaciones enable row level security;
create policy propietario_lee on public.adjudicaciones for select to authenticated
  using ((select public.es_propietario()));
revoke all on public.adjudicaciones from anon, authenticated;
grant select on public.adjudicaciones to authenticated;

-- La usan solo los lectores.
create function public.guardar_adjudicaciones(p jsonb) returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  delete from public.adjudicaciones where fecha < current_date - interval '2 years';
  insert into public.adjudicaciones
  select x.* from jsonb_populate_recordset(null::public.adjudicaciones, p) x
   where x.fecha >= current_date - interval '2 years' and x.fecha <= current_date
  on conflict (id) do update set estado = excluded.estado, tipo = excluded.tipo, descripcion = excluded.descripcion, organismo = excluded.organismo,
    cod_provincia = excluded.cod_provincia, cod_municipio = excluded.cod_municipio, superficie = excluded.superficie,
    salida = excluded.salida, importe = excluded.importe, ofertas = excluded.ofertas, fecha = excluded.fecha;
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.guardar_adjudicaciones(jsonb) from public, anon, authenticated;
grant execute on function public.guardar_adjudicaciones(jsonb) to service_role;

commit;