-- Fotos que añades tu. Van dentro de la base de datos, ya reducidas por la web,
-- para que se borren solas con su subasta. Pegar en SQL Editor despues de los anteriores.
create table public.fotos (
  id          bigint generated always as identity primary key,
  subasta_id  bigint not null references public.subastas (id) on delete cascade,
  datos       text not null check (length(datos) <= 400000 and datos ~ '^data:image/(webp|jpeg);base64,[A-Za-z0-9+/=]+$'),
  creada      timestamptz not null default now()
);
create index fotos_subasta_idx on public.fotos (subasta_id);

alter table public.fotos enable row level security;
create policy propietario on public.fotos for all to authenticated
  using ((select public.es_propietario())) with check ((select public.es_propietario()));

revoke all on public.fotos from anon, authenticated;
grant select, insert, delete on public.fotos to authenticated;

-- Portada elegida a mano: 'catastro', 'google' o 'foto:<id>'. Vacia = la mas reciente.
alter table public.seguimiento add column portada text check (portada ~ '^(catastro|google|foto:\d+)$');

-- Ajustes privados, como la clave de Google Maps.
create table public.ajustes (
  nombre text primary key check (nombre in ('google_maps')),
  valor  text not null check (length(valor) between 1 and 300)
);
alter table public.ajustes enable row level security;
create policy propietario on public.ajustes for all to authenticated
  using ((select public.es_propietario())) with check ((select public.es_propietario()));
revoke all on public.ajustes from anon, authenticated;
grant select, insert, update, delete on public.ajustes to authenticated;
