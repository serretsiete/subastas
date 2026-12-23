-- Subastas del Portal del BOE de las que solo se sabe cuando se anunciaron. Pegar en SQL Editor y pulsar Run.
-- El plazo legal de pujas es de 20 dias. En 532 subastas con las dos fechas (diciembre de 2026), el 97 % cerro
-- entre 23 y 27 dias despues del anuncio y la que mas tardo, a los 38. Por eso:
--   * a los 40 dias se da por terminada;
--   * a los 54 (24 del plazo y 30 mas) se borra.
-- Lo hace solo mantenimiento(), cada noche. El resto de anuncios sin fecha no tiene un plazo fijo: siguen con 90 dias.

create or replace function public.calcular_borrado() returns trigger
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
    when new.id_oficial like 'SUB-%' and new.publicada is not null
      then new.publicada + 54
    else coalesce(new.publicada, (new.creada at time zone 'Europe/Madrid')::date) + 90
  end;
  new.actualizada := now();
  return new;
end $$;

create or replace function public.mantenimiento() returns integer
language plpgsql set search_path = '' as $$
declare borradas int;
begin
  update public.subastas set estado = 'finalizada'
   where estado = 'activa' and greatest(fin, celebracion) < now();

  -- Sin fecha, pero anunciadas hace tanto que ya han terminado. Las guardadas no se tocan.
  update public.subastas s set estado = 'finalizada'
   where s.estado = 'activa' and s.fin is null and s.celebracion is null
     and s.id_oficial like 'SUB-%'
     and s.publicada <= (now() at time zone 'Europe/Madrid')::date - 40
     and not exists (select 1 from public.seguimiento g where g.subasta_id = s.id and g.favorita);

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

-- Si el BOE vuelve a anunciar la misma subasta, el plazo cuenta desde el ultimo anuncio.
create or replace function public.importar_subasta(p jsonb) returns boolean
language plpgsql set search_path = '' as $$
declare v public.subastas;
begin
  select * into v from public.subastas where id_oficial = p ->> 'id_oficial';
  if not found then
    perform public.guardar_subasta(p);
    return true;
  end if;
  if p ->> 'fuente' = 'boe_api' and v.fuente = 'boe_api' and (p ->> 'publicada')::date > v.publicada then
    update public.subastas set publicada = (p ->> 'publicada')::date where id = v.id;
  end if;
  if v.editada then
    if v.fuente = 'seg_social' and v.enlace like '%opcion=3&avanzada=0' then
      -- Aunque la hayas corregido, el enlace general se cambia por el de la subasta.
      update public.subastas set enlace = p ->> 'enlace' where id = v.id;
    end if;
  elsif v.fuente = 'boe_api' then
    -- El BOE solo da el numero: lo completa otro organismo, o el propio BOE si sigue sin clasificar.
    if p ->> 'fuente' <> 'boe_api' or not exists (select 1 from public.lotes where subasta_id = v.id and tipo <> 'sin_clasificar') then
      perform public.guardar_subasta(p, v.id);
    end if;
  elsif v.fuente = p ->> 'fuente' and v.fuente <> 'manual' then
    perform public.guardar_subasta(p, v.id);
  end if;
  return false;
end $$;

-- Recalcula el dia de borrado de las que ya estan guardadas.
update public.subastas set publicada = publicada
 where id_oficial like 'SUB-%' and fin is null and celebracion is null;
