-- PMom y Staff editan el usuario vinculado desde Personas.
-- La función sigue en private y solo acepta mails @sociopublico.com.

CREATE OR REPLACE FUNCTION private.set_user_person(p_email text, p_person_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  normalized text := lower(trim(p_email));
BEGIN
  IF NOT public.can_write() THEN
    RAISE EXCEPTION 'No tenés permiso para editar.';
  END IF;
  IF normalized NOT LIKE '%@sociopublico.com' THEN
    RAISE EXCEPTION 'Solo se permiten cuentas @sociopublico.com';
  END IF;

  PERFORM private.assert_person_link_available(normalized, p_person_id);

  INSERT INTO public.app_emails (email, app_role, person_id, created_by)
  VALUES (
    normalized,
    coalesce(
      (SELECT app_role FROM public.profiles WHERE lower(email) = normalized),
      (SELECT app_role FROM public.app_emails WHERE email = normalized),
      'member'::public.app_role
    ),
    p_person_id,
    auth.uid()
  )
  ON CONFLICT (email) DO UPDATE SET person_id = EXCLUDED.person_id;

  UPDATE public.profiles
  SET person_id = p_person_id
  WHERE lower(email) = normalized;
END;
$$;
