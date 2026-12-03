-- Vincular un nombre de la planilla confirma el proyecto.
-- Si ya hay vínculo o filas de horas, confirmar no inventa otro nombre.

CREATE OR REPLACE FUNCTION private.confirm_project_from_hours_link()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.project_id IS NULL THEN
    RETURN NEW;
  END IF;

  UPDATE public.projects
  SET confirmed_at = now()
  WHERE id = NEW.project_id
    AND confirmed_at IS NULL;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.confirm_project_from_hours_link() FROM PUBLIC;

DROP TRIGGER IF EXISTS project_aliases_confirm_project ON public.project_aliases;
CREATE TRIGGER project_aliases_confirm_project
  AFTER INSERT OR UPDATE OF project_id ON public.project_aliases
  FOR EACH ROW
  EXECUTE FUNCTION private.confirm_project_from_hours_link();

UPDATE public.projects AS p
SET confirmed_at = now()
WHERE p.confirmed_at IS NULL
  AND EXISTS (
    SELECT 1
    FROM public.project_aliases AS a
    WHERE a.project_id = p.id
  );

CREATE OR REPLACE FUNCTION private.sync_confirmed_project_hours(p_project_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private
AS $$
DECLARE
  v_name text;
  v_code text;
  v_confirmed timestamptz;
  v_client text;
  v_label text;
  v_alias text;
  v_person uuid;
  v_label_client text;
  v_label_project text;
  v_has_rows boolean;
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

  SELECT EXISTS (
    SELECT 1
    FROM public.person_project_budgets
    WHERE project_id = p_project_id
    UNION ALL
    SELECT 1
    FROM public.time_entries
    WHERE project_id = p_project_id
  )
  INTO v_has_rows;

  -- Ya hay planilla o un vínculo: no crear un segundo nombre con el del SMS.
  IF v_has_rows OR EXISTS (
    SELECT 1 FROM public.project_aliases WHERE project_id = p_project_id
  ) THEN
    IF v_has_rows THEN
      FOR v_person IN
        SELECT DISTINCT a.person_id
        FROM public.workstreams w
        JOIN public.assignments a ON a.workstream_id = w.id
        WHERE w.project_id = p_project_id
          AND a.person_id IS NOT NULL
      LOOP
        FOR v_label_client, v_label_project IN
          SELECT DISTINCT labels.raw_client_label, labels.raw_project_label
          FROM (
            SELECT raw_client_label, raw_project_label
            FROM public.person_project_budgets
            WHERE project_id = p_project_id
            UNION
            SELECT raw_client_label, raw_project_label
            FROM public.time_entries
            WHERE project_id = p_project_id
          ) AS labels
        LOOP
          INSERT INTO public.person_project_budgets (
            person_id,
            raw_client_label,
            raw_project_label,
            project_id,
            estimated_hours,
            added_manually
          )
          VALUES (v_person, v_label_client, v_label_project, p_project_id, 0, true)
          ON CONFLICT (person_id, raw_client_label, raw_project_label) DO UPDATE
            SET project_id = EXCLUDED.project_id
            WHERE public.person_project_budgets.project_id IS NULL;
        END LOOP;
      END LOOP;
    END IF;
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
