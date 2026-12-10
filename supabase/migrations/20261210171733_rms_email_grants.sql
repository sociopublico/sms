-- Acceso RMS por mail, antes de que la persona entre.
-- Al crearse el perfil, el permiso pasa a module_grants.

CREATE TABLE public.module_email_grants (
  email text NOT NULL,
  module_key text NOT NULL REFERENCES public.app_modules(key),
  access text NOT NULL CHECK (access IN ('read', 'write')),
  granted_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (email, module_key),
  CONSTRAINT module_email_grants_email_chk CHECK (
    email = lower(email)
    AND email LIKE '%@sociopublico.com'
  )
);

ALTER TABLE public.module_email_grants ENABLE ROW LEVEL SECURITY;

CREATE POLICY module_email_grants_select ON public.module_email_grants
  FOR SELECT TO authenticated
  USING (private.is_admin());
CREATE POLICY module_email_grants_insert ON public.module_email_grants
  FOR INSERT TO authenticated
  WITH CHECK (private.is_admin());
CREATE POLICY module_email_grants_update ON public.module_email_grants
  FOR UPDATE TO authenticated
  USING (private.is_admin())
  WITH CHECK (private.is_admin());
CREATE POLICY module_email_grants_delete ON public.module_email_grants
  FOR DELETE TO authenticated
  USING (private.is_admin());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.module_email_grants TO authenticated, service_role;

CREATE TRIGGER module_email_grants_set_updated_at
  BEFORE UPDATE ON public.module_email_grants
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

CREATE OR REPLACE FUNCTION private.apply_module_email_grants()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.module_grants (user_id, module_key, access, granted_by)
  SELECT NEW.id, g.module_key, g.access, g.granted_by
  FROM public.module_email_grants g
  WHERE g.email = lower(NEW.email)
  ON CONFLICT (user_id, module_key) DO UPDATE
    SET access = EXCLUDED.access,
        granted_by = EXCLUDED.granted_by;

  DELETE FROM public.module_email_grants
  WHERE email = lower(NEW.email);

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.apply_module_email_grants() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.apply_module_email_grants() TO supabase_auth_admin, service_role;

CREATE TRIGGER profiles_apply_module_email_grants
  AFTER INSERT ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION private.apply_module_email_grants();
