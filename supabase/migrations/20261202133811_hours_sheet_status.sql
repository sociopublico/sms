-- Estado de cada proyecto de horas, copiado tal cual de la columna Status del CSV.

CREATE TABLE public.hours_project_statuses (
  raw_client_label text NOT NULL DEFAULT '',
  raw_project_label text NOT NULL,
  status text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (raw_client_label, raw_project_label)
);

ALTER TABLE public.hours_project_statuses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "authenticated_read_hours_project_statuses" ON public.hours_project_statuses
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "writers_insert_hours_project_statuses" ON public.hours_project_statuses
  FOR INSERT TO authenticated WITH CHECK (public.can_write());
CREATE POLICY "writers_update_hours_project_statuses" ON public.hours_project_statuses
  FOR UPDATE TO authenticated USING (public.can_write()) WITH CHECK (public.can_write());
CREATE POLICY "writers_delete_hours_project_statuses" ON public.hours_project_statuses
  FOR DELETE TO authenticated USING (public.can_write());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.hours_project_statuses TO authenticated, service_role;

CREATE TRIGGER hours_project_statuses_set_updated_at
  BEFORE UPDATE ON public.hours_project_statuses
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

CREATE TRIGGER audit_hours_project_statuses
  AFTER INSERT OR UPDATE OR DELETE ON public.hours_project_statuses
  FOR EACH ROW EXECUTE FUNCTION private.audit_row();

CREATE OR REPLACE FUNCTION private.merge_hours_projects(
  p_source_client text,
  p_source_project text,
  p_target_client text,
  p_target_project text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private
AS $$
DECLARE
  v_client text;
  v_project text;
  v_next_client text;
  v_next_project text;
  v_source_key text;
  v_key text;
  v_seen text[] := ARRAY[]::text[];
  v_project_id uuid;
  v_alias text;
  v_step integer;
BEGIN
  IF auth.uid() IS NULL OR NOT coalesce(public.can_write(), false) THEN
    RAISE EXCEPTION 'No tenés permiso para editar.';
  END IF;

  p_source_client := coalesce(p_source_client, '');
  p_target_client := coalesce(p_target_client, '');
  p_source_project := btrim(coalesce(p_source_project, ''));
  p_target_project := btrim(coalesce(p_target_project, ''));

  IF p_source_project = '' OR p_target_project = '' THEN
    RAISE EXCEPTION 'Falta el proyecto.';
  END IF;

  v_source_key := private.hours_label_key(p_source_client, p_source_project);
  v_seen := ARRAY[v_source_key];
  v_client := p_target_client;
  v_project := p_target_project;

  FOR v_step IN 1..20 LOOP
    v_key := private.hours_label_key(v_client, v_project);
    EXIT WHEN v_key = ANY (v_seen);
    v_seen := v_seen || v_key;
    SELECT target_client_label, target_project_label
      INTO v_next_client, v_next_project
    FROM public.hours_label_redirects
    WHERE source_normalized = v_key;
    EXIT WHEN NOT FOUND;
    v_client := v_next_client;
    v_project := v_next_project;
  END LOOP;

  IF private.hours_label_key(v_client, v_project) = v_source_key
     OR (v_client = p_source_client AND v_project = p_source_project) THEN
    RAISE EXCEPTION 'Elegí otro proyecto.';
  END IF;

  SELECT picked.project_id INTO v_project_id
  FROM (
    SELECT project_id
    FROM public.person_project_budgets
    WHERE raw_client_label = v_client
      AND raw_project_label = v_project
      AND project_id IS NOT NULL
    UNION ALL
    SELECT project_id
    FROM public.time_entries
    WHERE raw_client_label = v_client
      AND raw_project_label = v_project
      AND project_id IS NOT NULL
  ) AS picked
  LIMIT 1;

  UPDATE public.time_entries AS dst
  SET
    hours = round(dst.hours + src.hours, 2),
    project_id = COALESCE(v_project_id, dst.project_id, src.project_id)
  FROM public.time_entries AS src
  WHERE src.raw_client_label = p_source_client
    AND src.raw_project_label = p_source_project
    AND dst.raw_client_label = v_client
    AND dst.raw_project_label = v_project
    AND dst.person_id = src.person_id
    AND dst.month_start = src.month_start
    AND dst.source = src.source;

  DELETE FROM public.time_entries AS src
  USING public.time_entries AS dst
  WHERE src.raw_client_label = p_source_client
    AND src.raw_project_label = p_source_project
    AND dst.raw_client_label = v_client
    AND dst.raw_project_label = v_project
    AND dst.person_id = src.person_id
    AND dst.month_start = src.month_start
    AND dst.source = src.source;

  UPDATE public.time_entries
  SET
    raw_client_label = v_client,
    raw_project_label = v_project,
    project_id = COALESCE(v_project_id, project_id)
  WHERE raw_client_label = p_source_client
    AND raw_project_label = p_source_project;

  UPDATE public.person_project_budgets AS dst
  SET
    estimated_hours = round(dst.estimated_hours + src.estimated_hours, 2),
    added_manually = dst.added_manually OR src.added_manually,
    project_id = COALESCE(v_project_id, dst.project_id, src.project_id)
  FROM public.person_project_budgets AS src
  WHERE src.raw_client_label = p_source_client
    AND src.raw_project_label = p_source_project
    AND dst.raw_client_label = v_client
    AND dst.raw_project_label = v_project
    AND dst.person_id = src.person_id;

  DELETE FROM public.person_project_budgets AS src
  USING public.person_project_budgets AS dst
  WHERE src.raw_client_label = p_source_client
    AND src.raw_project_label = p_source_project
    AND dst.raw_client_label = v_client
    AND dst.raw_project_label = v_project
    AND dst.person_id = src.person_id;

  UPDATE public.person_project_budgets
  SET
    raw_client_label = v_client,
    raw_project_label = v_project,
    project_id = COALESCE(v_project_id, project_id)
  WHERE raw_client_label = p_source_client
    AND raw_project_label = p_source_project;

  UPDATE public.hours_label_redirects
  SET
    target_client_label = v_client,
    target_project_label = v_project
  WHERE private.hours_label_key(target_client_label, target_project_label) = v_source_key
    AND source_normalized <> v_source_key;

  INSERT INTO public.hours_label_redirects (
    source_client_label,
    source_project_label,
    source_normalized,
    target_client_label,
    target_project_label
  ) VALUES (
    p_source_client,
    p_source_project,
    v_source_key,
    v_client,
    v_project
  )
  ON CONFLICT (source_normalized) DO UPDATE
  SET
    source_client_label = EXCLUDED.source_client_label,
    source_project_label = EXCLUDED.source_project_label,
    target_client_label = EXCLUDED.target_client_label,
    target_project_label = EXCLUDED.target_project_label;

  IF v_project_id IS NOT NULL THEN
    v_alias := private.normalize_hours_label(p_source_project);
    INSERT INTO public.project_aliases (alias, alias_normalized, client_hint, project_id)
    VALUES (p_source_project, v_alias, NULLIF(p_source_client, ''), v_project_id)
    ON CONFLICT (alias_normalized) DO UPDATE
    SET
      alias = EXCLUDED.alias,
      client_hint = EXCLUDED.client_hint,
      project_id = EXCLUDED.project_id;

    IF v_source_key IS DISTINCT FROM v_alias THEN
      INSERT INTO public.project_aliases (alias, alias_normalized, client_hint, project_id)
      VALUES (
        p_source_client || ' · ' || p_source_project,
        v_source_key,
        NULLIF(p_source_client, ''),
        v_project_id
      )
      ON CONFLICT (alias_normalized) DO UPDATE
      SET
        alias = EXCLUDED.alias,
        client_hint = EXCLUDED.client_hint,
        project_id = EXCLUDED.project_id;
    END IF;
  END IF;

  INSERT INTO public.hours_project_statuses (raw_client_label, raw_project_label, status)
  SELECT v_client, v_project, src.status
  FROM public.hours_project_statuses AS src
  WHERE src.raw_client_label = p_source_client
    AND src.raw_project_label = p_source_project
    AND btrim(src.status) <> ''
  ON CONFLICT (raw_client_label, raw_project_label) DO UPDATE
  SET
    status = CASE
      WHEN btrim(public.hours_project_statuses.status) = '' THEN EXCLUDED.status
      ELSE public.hours_project_statuses.status
    END,
    updated_at = now();

  DELETE FROM public.hours_project_statuses
  WHERE raw_client_label = p_source_client
    AND raw_project_label = p_source_project
    AND NOT (raw_client_label = v_client AND raw_project_label = v_project);
END;
$$;

