ALTER TABLE public.rms_proposals
  ADD COLUMN competitiva boolean,
  ADD COLUMN origen text,
  ADD COLUMN presentamos boolean;

ALTER TABLE public.rms_proposals
  ADD CONSTRAINT rms_proposals_origen_check
  CHECK (origen IS NULL OR origen = ANY (ARRAY['activada_por_sp'::text, 'rfp'::text, 'pedida_por_cliente'::text]));
