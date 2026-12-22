-- Mas fuentes y puesta al dia de lo ya guardado. Pegar entero en SQL Editor y pulsar Run.
begin;

alter table public.subastas drop constraint subastas_fuente_check;
alter table public.subastas add constraint subastas_fuente_check
  check (fuente in ('boe_api', 'boe_alertas', 'aeat', 'seg_social', 'atc', 'cido', 'manual'));

-- Lo que corriges a mano en la web queda marcado y los lectores ya no lo tocan.
alter table public.subastas add column editada boolean not null default false;

create function public.marcar_editada() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is not null
     and (new.titulo, new.organismo, new.estado, new.inicio, new.fin, new.celebracion, new.enlace)
         is distinct from (old.titulo, old.organismo, old.estado, old.inicio, old.fin, old.celebracion, old.enlace) then
    new.editada := true;
  end if;
  return new;
end $$;
create trigger subastas_editada before update on public.subastas
  for each row execute function public.marcar_editada();

create function public.marcar_editada_por_lote() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is not null then
    update public.subastas set editada = true where id = old.subasta_id and not editada;
  end if;
  return null;
end $$;
create trigger lotes_editada after update or delete on public.lotes
  for each row execute function public.marcar_editada_por_lote();

-- Devuelve true solo si es nueva. Seguridad Social y CIDO traen siempre la ficha
-- completa, asi que ademas ponen al dia fechas y precios de lo que no has corregido tu.
create or replace function public.importar_subasta(p jsonb) returns boolean
language plpgsql set search_path = '' as $$
declare v public.subastas;
begin
  select * into v from public.subastas where id_oficial = p ->> 'id_oficial';
  if not found then
    perform public.guardar_subasta(p);
    return true;
  end if;
  if v.fuente in ('seg_social', 'cido') and not v.editada then
    perform public.guardar_subasta(p, v.id);
  end if;
  return false;
end $$;

-- Una subasta futura que desaparece de la web oficial se ha retirado.
create function public.retirar_ausentes(p_fuente text, p_ids text[]) returns int
language plpgsql set search_path = '' as $$
declare n int;
begin
  if p_fuente not in ('seg_social', 'cido') or coalesce(cardinality(p_ids), 0) = 0 then
    raise exception 'Lista vacía o fuente sin retirada automática';
  end if;
  update public.subastas set estado = 'cancelada'
   where fuente = p_fuente and estado = 'activa' and not editada
     and (greatest(fin, celebracion) > now() or (fin is null and celebracion is null))
     and id_oficial <> all (p_ids);
  get diagnostics n = row_count;
  return n;
end $$;

revoke execute on function public.marcar_editada(), public.marcar_editada_por_lote(), public.retirar_ausentes(text, text[]) from public, anon, authenticated;
grant execute on function public.retirar_ausentes(text, text[]) to service_role;

commit;
