-- Personas agregadas a mano en la planilla, y unificar dos filas de horas
-- (suma de horas/PROY + alias para que la próxima carga caiga en el destino).

ALTER TABLE public.person_project_budgets
  ADD COLUMN added_manually boolean NOT NULL DEFAULT false;

CREATE TABLE public.hours_label_redirects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_client_label text NOT NULL DEFAULT '',
  source_project_label text NOT NULL,
  source_normalized text NOT NULL,
  target_client_label text NOT NULL DEFAULT '',
  target_project_label text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT hours_label_redirects_source_normalized_unique UNIQUE (source_normalized)
);

ALTER TABLE public.hours_label_redirects ENABLE ROW LEVEL SECURITY;

CREATE POLICY "authenticated_read_hours_label_redirects" ON public.hours_label_redirects
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "writers_insert_hours_label_redirects" ON public.hours_label_redirects
  FOR INSERT TO authenticated WITH CHECK (public.can_write());
CREATE POLICY "writers_update_hours_label_redirects" ON public.hours_label_redirects
  FOR UPDATE TO authenticated USING (public.can_write()) WITH CHECK (public.can_write());
CREATE POLICY "writers_delete_hours_label_redirects" ON public.hours_label_redirects
  FOR DELETE TO authenticated USING (public.can_write());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.hours_label_redirects TO authenticated, service_role;

-- Misma normalización que normalizeAlias + projectAliasKey en la app.
CREATE OR REPLACE FUNCTION private.normalize_hours_label(p_value text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT trim(regexp_replace(
    translate(
      lower(coalesce(p_value, '')),
      'áàäâãéèëêíìïîóòöôõúùüûñç',
      'aaaaaeeeeiiiiooooouuuunc'
    ),
    '[^a-z0-9]+',
    ' ',
    'g'
  ));
$$;

CREATE OR REPLACE FUNCTION private.hours_label_key(p_client text, p_project text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = public, private
AS $$
  SELECT private.normalize_hours_label(
    CASE
      WHEN btrim(coalesce(p_client, '') || ' ' || coalesce(p_project, '')) = '' THEN coalesce(p_project, '')
      ELSE btrim(coalesce(p_client, '') || ' ' || coalesce(p_project, ''))
    END
  );
$$;

REVOKE ALL ON FUNCTION private.normalize_hours_label(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.hours_label_key(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.normalize_hours_label(text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.hours_label_key(text, text) TO authenticated, service_role;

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
  IF auth.uid() IS NULL OR NOT public.can_write() THEN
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
END;
$$;

REVOKE ALL ON FUNCTION private.merge_hours_projects(text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.merge_hours_projects(text, text, text, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.merge_hours_projects(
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
BEGIN
  PERFORM private.merge_hours_projects(p_source_client, p_source_project, p_target_client, p_target_project);
END;
$$;

REVOKE ALL ON FUNCTION public.merge_hours_projects(text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.merge_hours_projects(text, text, text, text) TO authenticated;
