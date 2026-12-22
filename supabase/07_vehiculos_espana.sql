-- Vehiculos de ayuntamientos y organismos de toda España, decomisos y Aduanas.
-- Pegar entero en SQL Editor y pulsar Run. Solo se ejecuta una vez.
begin;

alter table public.subastas drop constraint subastas_fuente_check;
alter table public.subastas add constraint subastas_fuente_check
  check (fuente in ('boe_api', 'boe_alertas', 'aeat', 'seg_social', 'atc', 'cido', 'placsp', 'decomisos', 'aduanas', 'manual'));

-- Hasta donde llego la ultima lectura, para seguir desde ahi.
alter table public.ejecuciones add column hasta timestamptz;
grant select on public.ejecuciones to service_role;

create or replace function public.importar_subasta(p jsonb) returns boolean
language plpgsql set search_path = '' as $$
declare v public.subastas;
begin
  select * into v from public.subastas where id_oficial = p ->> 'id_oficial';
  if not found then
    perform public.guardar_subasta(p);
    return true;
  end if;
  if v.fuente in ('seg_social', 'cido', 'placsp', 'decomisos', 'aduanas') and not v.editada then
    perform public.guardar_subasta(p, v.id);
  elsif v.fuente = 'seg_social' and v.enlace like '%opcion=3&avanzada=0' then
    -- Aunque la hayas corregido, el enlace general se cambia por el de la subasta.
    update public.subastas set enlace = p ->> 'enlace' where id = v.id;
  end if;
  return false;
end $$;

create or replace function public.retirar_ausentes(p_fuente text, p_ids text[]) returns int
language plpgsql set search_path = '' as $$
declare n int;
begin
  if p_fuente not in ('seg_social', 'cido', 'decomisos', 'aduanas') or coalesce(cardinality(p_ids), 0) = 0 then
    raise exception 'Lista vacía o fuente sin retirada automática';
  end if;
  update public.subastas set estado = 'cancelada'
   where fuente = p_fuente and estado = 'activa' and not editada
     and (greatest(fin, celebracion) > now() or (fin is null and celebracion is null))
     and id_oficial <> all (p_ids);
  get diagnostics n = row_count;
  return n;
end $$;

-- Las que el propio organismo anula.
create function public.cancelar_subastas(p_ids text[]) returns int
language plpgsql set search_path = '' as $$
declare n int;
begin
  update public.subastas set estado = 'cancelada'
   where fuente = 'placsp' and estado = 'activa' and not editada and id_oficial = any (p_ids);
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.cancelar_subastas(text[]) from public, anon, authenticated;
grant execute on function public.cancelar_subastas(text[]) to service_role;

commit;
