-- Ficha dentro del sistema: comentarios, contactos de cliente y confirmación
-- (una vez confirmado, el proyecto queda en la planilla de horas y no se desconfirma).

ALTER TABLE public.projects
  ADD COLUMN comments text,
  ADD COLUMN confirmed_at timestamptz;

CREATE OR REPLACE FUNCTION private.keep_project_confirmed()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.confirmed_at IS NOT NULL THEN
    NEW.confirmed_at := OLD.confirmed_at;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.keep_project_confirmed() FROM PUBLIC;

CREATE TRIGGER projects_keep_confirmed
  BEFORE UPDATE ON public.projects
  FOR EACH ROW
  EXECUTE FUNCTION private.keep_project_confirmed();

CREATE TABLE public.project_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  name text NOT NULL,
  contact_type text,
  job_title text,
  email text,
  phone text,
  comment text,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_project_contacts_project_id ON public.project_contacts(project_id);

ALTER TABLE public.project_contacts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "authenticated_read_project_contacts" ON public.project_contacts
  FOR SELECT TO authenticated
  USING (true);
CREATE POLICY "writers_insert_project_contacts" ON public.project_contacts
  FOR INSERT TO authenticated
  WITH CHECK (public.can_write());
CREATE POLICY "writers_update_project_contacts" ON public.project_contacts
  FOR UPDATE TO authenticated
  USING (public.can_write())
  WITH CHECK (public.can_write());
CREATE POLICY "writers_delete_project_contacts" ON public.project_contacts
  FOR DELETE TO authenticated
  USING (public.can_write());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.project_contacts TO authenticated, service_role;

CREATE TRIGGER project_contacts_set_updated_at
  BEFORE UPDATE ON public.project_contacts
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

CREATE TRIGGER audit_project_contacts
  AFTER INSERT OR UPDATE OR DELETE ON public.project_contacts
  FOR EACH ROW EXECUTE FUNCTION private.audit_row();
