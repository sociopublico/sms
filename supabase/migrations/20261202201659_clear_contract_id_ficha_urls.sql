-- El seed guardó el ID de contrato en ficha_url cuando no había spreadsheet.
-- Esos valores no son links: el navegador los abre como ruta del propio proyecto.

UPDATE public.projects
SET ficha_url = NULL
WHERE ficha_url = code
  AND ficha_url !~* '^https?://';
