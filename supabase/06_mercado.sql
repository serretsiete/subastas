-- Precio de mercado que apuntas tu en cada subasta. Pegar entero en SQL Editor y pulsar Run.
alter table public.seguimiento add column precio_mercado numeric(14, 2) check (precio_mercado > 0);
