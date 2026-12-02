-- Proyectos que ya tienen un alias de horas quedan confirmados.

UPDATE public.projects AS p
SET confirmed_at = now()
WHERE p.confirmed_at IS NULL
  AND EXISTS (
    SELECT 1
    FROM public.project_aliases AS a
    WHERE a.project_id = p.id
  );
