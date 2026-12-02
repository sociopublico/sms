-- PMom y Staff escriben en todo el dominio salvo Admin.
-- PM escribe proyectos (ficha, equipo, timeline, entregables) y no personas ni horas.
-- Lector (member) sigue sin escribir. Los pm actuales no se migran.

CREATE OR REPLACE FUNCTION public.can_write()
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = public, private
AS $$
  SELECT private.current_app_role() IN ('admin', 'pmom', 'staff')
$$;

CREATE OR REPLACE FUNCTION public.can_edit_projects()
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = public, private
AS $$
  SELECT private.current_app_role() IN ('admin', 'pmom', 'staff', 'pm')
$$;

REVOKE ALL ON FUNCTION public.can_edit_projects() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_edit_projects() TO authenticated, service_role;

DROP POLICY IF EXISTS "writers_insert_clients" ON public.clients;
DROP POLICY IF EXISTS "writers_update_clients" ON public.clients;
DROP POLICY IF EXISTS "writers_delete_clients" ON public.clients;
CREATE POLICY "writers_insert_clients" ON public.clients
  FOR INSERT TO authenticated WITH CHECK (public.can_edit_projects());
CREATE POLICY "writers_update_clients" ON public.clients
  FOR UPDATE TO authenticated
  USING (public.can_edit_projects())
  WITH CHECK (public.can_edit_projects());
CREATE POLICY "writers_delete_clients" ON public.clients
  FOR DELETE TO authenticated USING (public.can_edit_projects());

DROP POLICY IF EXISTS "writers_update_projects" ON public.projects;
CREATE POLICY "writers_update_projects" ON public.projects
  FOR UPDATE TO authenticated
  USING (public.can_edit_projects())
  WITH CHECK (public.can_edit_projects());

DROP POLICY IF EXISTS "writers_insert_workstreams" ON public.workstreams;
DROP POLICY IF EXISTS "writers_update_workstreams" ON public.workstreams;
DROP POLICY IF EXISTS "writers_delete_workstreams" ON public.workstreams;
CREATE POLICY "writers_insert_workstreams" ON public.workstreams
  FOR INSERT TO authenticated WITH CHECK (public.can_edit_projects());
CREATE POLICY "writers_update_workstreams" ON public.workstreams
  FOR UPDATE TO authenticated
  USING (public.can_edit_projects())
  WITH CHECK (public.can_edit_projects());
CREATE POLICY "writers_delete_workstreams" ON public.workstreams
  FOR DELETE TO authenticated USING (public.can_edit_projects());

DROP POLICY IF EXISTS "writers_insert_assignments" ON public.assignments;
DROP POLICY IF EXISTS "writers_update_assignments" ON public.assignments;
DROP POLICY IF EXISTS "writers_delete_assignments" ON public.assignments;
CREATE POLICY "writers_insert_assignments" ON public.assignments
  FOR INSERT TO authenticated WITH CHECK (public.can_edit_projects());
CREATE POLICY "writers_update_assignments" ON public.assignments
  FOR UPDATE TO authenticated
  USING (public.can_edit_projects())
  WITH CHECK (public.can_edit_projects());
CREATE POLICY "writers_delete_assignments" ON public.assignments
  FOR DELETE TO authenticated USING (public.can_edit_projects());

DROP POLICY IF EXISTS "writers_insert_timeline_weeks" ON public.timeline_weeks;
DROP POLICY IF EXISTS "writers_update_timeline_weeks" ON public.timeline_weeks;
DROP POLICY IF EXISTS "writers_delete_timeline_weeks" ON public.timeline_weeks;
CREATE POLICY "writers_insert_timeline_weeks" ON public.timeline_weeks
  FOR INSERT TO authenticated WITH CHECK (public.can_edit_projects());
CREATE POLICY "writers_update_timeline_weeks" ON public.timeline_weeks
  FOR UPDATE TO authenticated
  USING (public.can_edit_projects())
  WITH CHECK (public.can_edit_projects());
CREATE POLICY "writers_delete_timeline_weeks" ON public.timeline_weeks
  FOR DELETE TO authenticated USING (public.can_edit_projects());

DROP POLICY IF EXISTS "writers_insert_timeline_week_tasks" ON public.timeline_week_tasks;
DROP POLICY IF EXISTS "writers_update_timeline_week_tasks" ON public.timeline_week_tasks;
DROP POLICY IF EXISTS "writers_delete_timeline_week_tasks" ON public.timeline_week_tasks;
CREATE POLICY "writers_insert_timeline_week_tasks" ON public.timeline_week_tasks
  FOR INSERT TO authenticated WITH CHECK (public.can_edit_projects());
CREATE POLICY "writers_update_timeline_week_tasks" ON public.timeline_week_tasks
  FOR UPDATE TO authenticated
  USING (public.can_edit_projects())
  WITH CHECK (public.can_edit_projects());
CREATE POLICY "writers_delete_timeline_week_tasks" ON public.timeline_week_tasks
  FOR DELETE TO authenticated USING (public.can_edit_projects());

DROP POLICY IF EXISTS "writers_insert_deliverables" ON public.deliverables;
DROP POLICY IF EXISTS "writers_update_deliverables" ON public.deliverables;
DROP POLICY IF EXISTS "writers_delete_deliverables" ON public.deliverables;
CREATE POLICY "writers_insert_deliverables" ON public.deliverables
  FOR INSERT TO authenticated WITH CHECK (public.can_edit_projects());
CREATE POLICY "writers_update_deliverables" ON public.deliverables
  FOR UPDATE TO authenticated
  USING (public.can_edit_projects())
  WITH CHECK (public.can_edit_projects());
CREATE POLICY "writers_delete_deliverables" ON public.deliverables
  FOR DELETE TO authenticated USING (public.can_edit_projects());

DROP POLICY IF EXISTS "writers_insert_project_contacts" ON public.project_contacts;
DROP POLICY IF EXISTS "writers_update_project_contacts" ON public.project_contacts;
DROP POLICY IF EXISTS "writers_delete_project_contacts" ON public.project_contacts;
CREATE POLICY "writers_insert_project_contacts" ON public.project_contacts
  FOR INSERT TO authenticated WITH CHECK (public.can_edit_projects());
CREATE POLICY "writers_update_project_contacts" ON public.project_contacts
  FOR UPDATE TO authenticated
  USING (public.can_edit_projects())
  WITH CHECK (public.can_edit_projects());
CREATE POLICY "writers_delete_project_contacts" ON public.project_contacts
  FOR DELETE TO authenticated USING (public.can_edit_projects());

CREATE OR REPLACE FUNCTION private.normalize_hours_alias(p_value text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT btrim(regexp_replace(
    lower(translate(
      coalesce(p_value, ''),
      'ÁÀÂÄÃÅáàâäãåÉÈÊËéèêëÍÌÎÏíìîïÓÒÔÖÕóòôöõÚÙÛÜúùûüÑñÇç',
      'AAAAAAaaaaaaEEEEeeeeIIIIiiiiOOOOOoooooUUUUuuuuNnCc'
    )),
    '[^a-z0-9]+',
    ' ',
    'g'
  ));
$$;

REVOKE ALL ON FUNCTION private.normalize_hours_alias(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.normalize_hours_alias(text) TO service_role;

-- Efecto de confirmar un proyecto o cambiar el equipo: filas de horas,
-- sin darle al PM escritura general de la planilla.
CREATE OR REPLACE FUNCTION private.sync_confirmed_project_hours(p_project_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_name text;
  v_code text;
  v_confirmed timestamptz;
  v_client text;
  v_label text;
  v_alias text;
  v_person uuid;
BEGIN
  IF auth.uid() IS NULL OR NOT coalesce(public.can_edit_projects(), false) THEN
    RAISE EXCEPTION 'No tenés permiso para editar.';
  END IF;

  SELECT p.name, p.code, p.confirmed_at, btrim(c.name)
    INTO v_name, v_code, v_confirmed, v_client
  FROM public.projects p
  LEFT JOIN public.clients c ON c.id = p.client_id
  WHERE p.id = p_project_id;

  IF NOT FOUND OR v_confirmed IS NULL THEN
    RETURN;
  END IF;

  v_client := coalesce(v_client, '');
  v_label := coalesce(nullif(btrim(v_name), ''), v_code);
  IF v_label IS NULL OR btrim(v_label) = '' THEN
    RETURN;
  END IF;

  INSERT INTO public.hours_project_statuses (raw_client_label, raw_project_label, status)
  VALUES (v_client, v_label, 'Confirmado')
  ON CONFLICT (raw_client_label, raw_project_label) DO NOTHING;

  FOR v_person IN
    SELECT DISTINCT a.person_id
    FROM public.workstreams w
    JOIN public.assignments a ON a.workstream_id = w.id
    WHERE w.project_id = p_project_id
      AND a.person_id IS NOT NULL
  LOOP
    INSERT INTO public.person_project_budgets (
      person_id,
      raw_client_label,
      raw_project_label,
      project_id,
      estimated_hours,
      added_manually
    )
    VALUES (v_person, v_client, v_label, p_project_id, 0, true)
    ON CONFLICT (person_id, raw_client_label, raw_project_label) DO UPDATE
      SET project_id = EXCLUDED.project_id
      WHERE public.person_project_budgets.project_id IS NULL;
  END LOOP;

  v_alias := private.normalize_hours_alias(v_label);
  IF v_alias IS NULL OR v_alias = '' THEN
    RETURN;
  END IF;

  INSERT INTO public.project_aliases (alias, alias_normalized, client_hint, project_id)
  VALUES (v_label, v_alias, nullif(v_client, ''), p_project_id)
  ON CONFLICT (alias_normalized) DO UPDATE
    SET project_id = EXCLUDED.project_id,
        client_hint = EXCLUDED.client_hint
    WHERE public.project_aliases.project_id IS NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.sync_confirmed_project_hours(p_project_id uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, private
AS $$
  SELECT private.sync_confirmed_project_hours(p_project_id)
$$;

REVOKE ALL ON FUNCTION private.sync_confirmed_project_hours(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.sync_confirmed_project_hours(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.sync_confirmed_project_hours(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.sync_confirmed_project_hours(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION private.set_app_role(
  p_email text,
  p_role public.app_role,
  p_person_id uuid DEFAULT NULL,
  p_set_person boolean DEFAULT false
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_normalized text := lower(trim(p_email));
  v_my_email text;
  v_existing_role public.app_role;
BEGIN
  IF NOT private.is_admin() THEN
    RAISE EXCEPTION 'Solo admin';
  END IF;
  IF v_normalized NOT LIKE '%@sociopublico.com' THEN
    RAISE EXCEPTION 'Solo se permiten cuentas @sociopublico.com';
  END IF;

  SELECT lower(email) INTO v_my_email FROM public.profiles WHERE id = auth.uid();
  IF v_my_email IS NOT NULL AND v_my_email = v_normalized THEN
    RAISE EXCEPTION 'No podés cambiar tu propio rol.';
  END IF;

  SELECT app_role INTO v_existing_role
  FROM public.profiles
  WHERE lower(email) = v_normalized;

  IF v_existing_role IS NULL THEN
    SELECT app_role INTO v_existing_role FROM public.app_emails WHERE email = v_normalized;
  END IF;
  IF v_existing_role IS NULL THEN
    IF EXISTS (SELECT 1 FROM public.admin_emails WHERE email = v_normalized) THEN
      v_existing_role := 'admin';
    ELSIF EXISTS (SELECT 1 FROM public.editor_emails WHERE email = v_normalized) THEN
      v_existing_role := 'pm';
    ELSE
      v_existing_role := 'member';
    END IF;
  END IF;

  IF v_existing_role = 'admin' AND p_role <> 'admin' AND private.admin_count() <= 1 THEN
    RAISE EXCEPTION 'Tiene que quedar al menos un admin.';
  END IF;

  IF p_set_person THEN
    PERFORM private.assert_person_link_available(v_normalized, p_person_id);
  END IF;

  INSERT INTO public.app_emails (email, app_role, person_id, created_by)
  VALUES (
    v_normalized,
    p_role,
    CASE WHEN p_set_person THEN p_person_id ELSE NULL END,
    auth.uid()
  )
  ON CONFLICT (email) DO UPDATE SET
    app_role = EXCLUDED.app_role,
    person_id = CASE
      WHEN p_set_person THEN p_person_id
      ELSE public.app_emails.person_id
    END;

  IF p_role = 'admin' THEN
    INSERT INTO public.admin_emails (email, created_by)
    VALUES (v_normalized, auth.uid())
    ON CONFLICT (email) DO NOTHING;
    DELETE FROM public.editor_emails WHERE email = v_normalized;
    UPDATE public.profiles SET app_role = 'admin' WHERE lower(email) = v_normalized;
  ELSIF p_role = 'pm' THEN
    DELETE FROM public.admin_emails WHERE email = v_normalized;
    INSERT INTO public.editor_emails (email, created_by)
    VALUES (v_normalized, auth.uid())
    ON CONFLICT (email) DO NOTHING;
    UPDATE public.profiles SET app_role = 'pm' WHERE lower(email) = v_normalized;
  ELSIF p_role = 'pmom' OR p_role = 'staff' THEN
    DELETE FROM public.admin_emails WHERE email = v_normalized;
    DELETE FROM public.editor_emails WHERE email = v_normalized;
    UPDATE public.profiles SET app_role = p_role WHERE lower(email) = v_normalized;
  ELSE
    DELETE FROM public.admin_emails WHERE email = v_normalized;
    DELETE FROM public.editor_emails WHERE email = v_normalized;
    UPDATE public.profiles SET app_role = 'member' WHERE lower(email) = v_normalized;
  END IF;

  IF p_set_person THEN
    UPDATE public.profiles
    SET person_id = p_person_id
    WHERE lower(email) = v_normalized;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION private.audit_readable(rec jsonb)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  out jsonb := '{}'::jsonb;
  k text;
  raw text;
  task_name text;
  week_start date;
  ws_name text;
  proj_code text;
  person_name text;
  role_name text;
  client_name text;
BEGIN
  IF rec IS NULL THEN
    RETURN NULL;
  END IF;

  rec := private.audit_redact(rec);

  FOR k IN SELECT jsonb_object_keys(rec)
  LOOP
    raw := rec ->> k;
    task_name := NULL;
    week_start := NULL;
    ws_name := NULL;
    proj_code := NULL;
    person_name := NULL;
    role_name := NULL;
    client_name := NULL;
    IF k IN (
      'id', 'created_at', 'updated_at', 'created_by',
      'file_retention_resolved_at', 'file_retention_resolved_by',
      'connected_by', 'scopes', 'synced_at', 'error_message'
    ) THEN
      CONTINUE;
    ELSIF k = 'deleted_at' THEN
      IF raw IS NOT NULL AND raw <> '' THEN
        out := out || jsonb_build_object('archivado', 'sí');
      END IF;
    ELSIF k = 'task_id' THEN
      SELECT t.name INTO task_name FROM public.tasks t WHERE t.id::text = raw;
      out := out || jsonb_build_object('tarea', coalesce(task_name, raw));
    ELSIF k = 'timeline_week_id' THEN
      SELECT tw.week_start, w.name, p.code
        INTO week_start, ws_name, proj_code
      FROM public.timeline_weeks tw
      LEFT JOIN public.workstreams w ON w.id = tw.workstream_id
      LEFT JOIN public.projects p ON p.id = w.project_id
      WHERE tw.id::text = raw;
      out := out || jsonb_strip_nulls(jsonb_build_object(
        'semana', to_char(week_start, 'DD/MM/YYYY'),
        'workstream', ws_name,
        'proyecto', proj_code
      ));
    ELSIF k = 'workstream_id' THEN
      SELECT w.name, p.code INTO ws_name, proj_code
      FROM public.workstreams w
      LEFT JOIN public.projects p ON p.id = w.project_id
      WHERE w.id::text = raw;
      out := out || jsonb_strip_nulls(jsonb_build_object(
        'workstream', ws_name,
        'proyecto', proj_code
      ));
    ELSIF k = 'project_id' THEN
      SELECT p.code INTO proj_code FROM public.projects p WHERE p.id::text = raw;
      out := out || jsonb_build_object('proyecto', coalesce(proj_code, raw));
    ELSIF k = 'client_id' THEN
      SELECT c.name INTO client_name FROM public.clients c WHERE c.id::text = raw;
      out := out || jsonb_build_object('cliente', coalesce(client_name, raw));
    ELSIF k = 'person_id' THEN
      SELECT p.display_name INTO person_name FROM public.people p WHERE p.id::text = raw;
      out := out || jsonb_build_object('persona', coalesce(person_name, raw));
    ELSIF k = 'role_id' THEN
      SELECT r.name INTO role_name FROM public.roles r WHERE r.id::text = raw;
      out := out || jsonb_build_object('rol', coalesce(role_name, raw));
    ELSIF k IN (
      'week_start', 'start_on', 'end_on', 'actual_end_on', 'kickoff_on',
      'contract_signed_on', 'delivery_on'
    ) AND raw ~ '^\d{4}-\d{2}-\d{2}' THEN
      out := out || jsonb_build_object(
        CASE k
          WHEN 'week_start' THEN 'semana'
          WHEN 'start_on' THEN 'inicio'
          WHEN 'end_on' THEN 'fin'
          WHEN 'actual_end_on' THEN 'fin real'
          WHEN 'kickoff_on' THEN 'kickoff'
          WHEN 'contract_signed_on' THEN 'firma'
          ELSE 'fecha de entrega'
        END,
        to_char(raw::date, 'DD/MM/YYYY')
      );
    ELSIF k IN ('month_start', 'inferred_month') AND raw ~ '^\d{4}-\d{2}-\d{2}' THEN
      out := out || jsonb_build_object('mes', to_char(raw::date, 'MM/YYYY'));
    ELSIF k = 'app_role' THEN
      out := out || jsonb_build_object(
        'permiso',
        CASE raw
          WHEN 'admin' THEN 'Admin'
          WHEN 'pmom' THEN 'PMom'
          WHEN 'pm' THEN 'PM'
          WHEN 'staff' THEN 'Staff'
          WHEN 'member' THEN 'Lector'
          ELSE raw
        END
      );
    ELSIF k = 'kind' THEN
      out := out || jsonb_build_object(
        'tipo',
        CASE raw
          WHEN 'client' THEN 'Cliente'
          WHEN 'internal' THEN 'Interno'
          WHEN 'product' THEN 'Producto'
          WHEN 'hours' THEN 'Horas'
          ELSE raw
        END
      );
    ELSIF k = 'status' THEN
      out := out || jsonb_build_object(
        'estado',
        CASE raw
          WHEN 'en_curso' THEN 'En curso'
          WHEN 'pausado' THEN 'Pausado'
          WHEN 'mantenimiento' THEN 'Mantenimiento'
          WHEN 'finalizado' THEN 'Finalizado'
          WHEN 'pending' THEN 'Pendiente'
          WHEN 'synced' THEN 'Importado'
          WHEN 'skipped' THEN 'Omitido'
          WHEN 'error' THEN 'Error'
          ELSE raw
        END
      );
    ELSIF k = 'billing_point' THEN
      out := out || jsonb_build_object(
        'punto de cobro',
        CASE raw WHEN 'spuy' THEN 'SPUY' WHEN 'spar' THEN 'SPAR' ELSE raw END
      );
    ELSIF k = 'file_retention_resolution' THEN
      out := out || jsonb_build_object(
        'retención de archivos',
        CASE raw WHEN 'done' THEN 'hecho' WHEN 'not_applicable' THEN 'no aplica' ELSE raw END
      );
    ELSIF k = 'source' THEN
      out := out || jsonb_build_object(
        'origen',
        CASE raw
          WHEN 'manual' THEN 'carga manual'
          WHEN 'drive_csv' THEN 'Drive'
          WHEN 'hours_sheet' THEN 'planilla'
          ELSE raw
        END
      );
    ELSIF k IN (
      'hidden', 'invoiced', 'triggers_invoice', 'always_on_duty', 'added_manually'
    ) THEN
      IF raw IN ('true', 't') THEN
        out := out || jsonb_build_object(
          CASE k
            WHEN 'hidden' THEN 'oculto'
            WHEN 'invoiced' THEN 'facturado'
            WHEN 'triggers_invoice' THEN 'dispara factura'
            WHEN 'always_on_duty' THEN 'siempre de guardia'
            ELSE 'agregada a mano'
          END,
          'sí'
        );
      END IF;
    ELSIF k = 'code' THEN
      out := out || jsonb_build_object('id', raw);
    ELSIF k IN ('name', 'display_name') THEN
      out := out || jsonb_build_object('nombre', raw);
    ELSIF k = 'ficha_url' THEN
      out := out || jsonb_build_object('ficha', nullif(raw, ''));
    ELSIF k = 'description' THEN
      out := out || jsonb_build_object('descripción', raw);
    ELSIF k IN ('hours', 'estimated_hours') THEN
      out := out || jsonb_build_object('horas', raw);
    ELSIF k = 'raw_project_label' THEN
      out := out || jsonb_build_object('etiqueta de proyecto', raw);
    ELSIF k = 'raw_client_label' THEN
      out := out || jsonb_build_object('etiqueta de cliente', nullif(raw, ''));
    ELSIF k = 'file_name' THEN
      out := out || jsonb_build_object('archivo', raw);
    ELSIF k = 'alias' THEN
      out := out || jsonb_build_object('alias', raw);
    ELSIF k = 'email' THEN
      out := out || jsonb_build_object('mail', raw);
    ELSIF k LIKE '%\_id' ESCAPE '\' THEN
      CONTINUE;
    ELSIF raw IS NULL OR raw = '' THEN
      CONTINUE;
    ELSE
      out := out || jsonb_build_object(k, rec -> k);
    END IF;
  END LOOP;

  RETURN jsonb_strip_nulls(out);
END;
$$;
