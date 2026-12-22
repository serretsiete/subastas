-- Calculadora, revision de riesgos y fase de cada subasta. Pegar entero en SQL Editor y pulsar Run.
alter table public.seguimiento add column plan jsonb not null default '{}'::jsonb
  check (jsonb_typeof(plan) = 'object' and length(plan::text) < 8000);
