ALTER TABLE public.people
  ADD COLUMN IF NOT EXISTS is_lead boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.people.is_lead IS 'Dirección: oculta por defecto en Workload.';
