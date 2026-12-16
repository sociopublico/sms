-- Equipo, entregables y semanas pasan al proyecto. Workstreams se archivan para el log.

UPDATE public.projects AS p
SET name = picked.name
FROM (
  SELECT DISTINCT ON (w.project_id) w.project_id, w.name
  FROM public.workstreams w
  ORDER BY w.project_id, w.created_at, w.id
) AS picked
WHERE p.id = picked.project_id
  AND (p.name IS NULL OR btrim(p.name) = '');

ALTER TABLE public.assignments
  ADD COLUMN project_id uuid REFERENCES public.projects(id) ON DELETE CASCADE;
ALTER TABLE public.deliverables
  ADD COLUMN project_id uuid REFERENCES public.projects(id) ON DELETE CASCADE;
ALTER TABLE public.timeline_weeks
  ADD COLUMN project_id uuid REFERENCES public.projects(id) ON DELETE CASCADE;

UPDATE public.assignments AS a
SET project_id = w.project_id
FROM public.workstreams w
WHERE w.id = a.workstream_id;

UPDATE public.deliverables AS d
SET project_id = w.project_id
FROM public.workstreams w
WHERE w.id = d.workstream_id;

UPDATE public.timeline_weeks AS tw
SET project_id = w.project_id
FROM public.workstreams w
WHERE w.id = tw.workstream_id;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.assignments WHERE project_id IS NULL)
     OR EXISTS (SELECT 1 FROM public.deliverables WHERE project_id IS NULL)
     OR EXISTS (SELECT 1 FROM public.timeline_weeks WHERE project_id IS NULL)
  THEN
    RAISE EXCEPTION 'quedaron filas sin proyecto';
  END IF;
END $$;

DELETE FROM public.assignments AS extra
USING public.assignments AS kept
WHERE extra.project_id = kept.project_id
  AND extra.person_id = kept.person_id
  AND extra.role_id = kept.role_id
  AND extra.created_at > kept.created_at;

DELETE FROM public.assignments AS extra
USING public.assignments AS kept
WHERE extra.project_id = kept.project_id
  AND extra.person_id = kept.person_id
  AND extra.role_id = kept.role_id
  AND extra.id > kept.id;

INSERT INTO public.timeline_week_tasks (timeline_week_id, task_id)
SELECT keeper.id, twt.task_id
FROM public.timeline_weeks AS dup
JOIN LATERAL (
  SELECT tw.id
  FROM public.timeline_weeks AS tw
  WHERE tw.project_id = dup.project_id
    AND tw.week_start = dup.week_start
  ORDER BY tw.id
  LIMIT 1
) AS keeper ON keeper.id <> dup.id
JOIN public.timeline_week_tasks AS twt ON twt.timeline_week_id = dup.id
ON CONFLICT (timeline_week_id, task_id) DO NOTHING;

DELETE FROM public.timeline_weeks AS dup
WHERE dup.id <> (
  SELECT tw.id
  FROM public.timeline_weeks AS tw
  WHERE tw.project_id = dup.project_id
    AND tw.week_start = dup.week_start
  ORDER BY tw.id
  LIMIT 1
);

DROP TRIGGER IF EXISTS timeline_week_tasks_sync_dates ON public.timeline_week_tasks;
DROP FUNCTION IF EXISTS private.sync_workstream_dates();

DROP VIEW IF EXISTS public.person_week_load_detail;
DROP VIEW IF EXISTS public.person_week_load;

ALTER TABLE public.assignments DROP COLUMN workstream_id;
ALTER TABLE public.deliverables DROP COLUMN workstream_id;
ALTER TABLE public.timeline_weeks DROP COLUMN workstream_id;

ALTER TABLE public.assignments
  ALTER COLUMN project_id SET NOT NULL;
ALTER TABLE public.deliverables
  ALTER COLUMN project_id SET NOT NULL;
ALTER TABLE public.timeline_weeks
  ALTER COLUMN project_id SET NOT NULL;

ALTER TABLE public.assignments
  ADD CONSTRAINT assignments_project_person_role_key UNIQUE (project_id, person_id, role_id);
ALTER TABLE public.timeline_weeks
  ADD CONSTRAINT timeline_weeks_project_week_key UNIQUE (project_id, week_start);

CREATE INDEX idx_assignments_project_id ON public.assignments (project_id);
CREATE INDEX idx_deliverables_project_id ON public.deliverables (project_id);
CREATE INDEX idx_deliverables_project_sort
  ON public.deliverables (project_id, sort_order)
  WHERE deleted_at IS NULL;
CREATE INDEX idx_timeline_weeks_project_id ON public.timeline_weeks (project_id);

CREATE TABLE public.retired_workstreams (
  id uuid PRIMARY KEY,
  name text NOT NULL,
  project_id uuid REFERENCES public.projects (id) ON DELETE SET NULL
);

COMMENT ON TABLE public.retired_workstreams IS
  'Nombres de workstreams ya aplanados. Solo para leer logs viejos.';

INSERT INTO public.retired_workstreams (id, name, project_id)
SELECT w.id, w.name, w.project_id
FROM public.workstreams AS w;

ALTER TABLE public.retired_workstreams ENABLE ROW LEVEL SECURITY;

CREATE POLICY "authenticated_read_retired_workstreams"
  ON public.retired_workstreams
  FOR SELECT TO authenticated
  USING (true);

CREATE INDEX idx_retired_workstreams_project_id ON public.retired_workstreams (project_id);

GRANT SELECT ON public.retired_workstreams TO authenticated, service_role;

DROP TABLE public.workstreams;
DROP TYPE public.workstream_status;

CREATE VIEW public.person_week_load
WITH (security_invoker = true) AS
SELECT
  p.id AS person_id,
  p.display_name,
  tw.week_start,
  COUNT(DISTINCT pr.id)::integer AS load_count
FROM public.people p
JOIN public.assignments a ON a.person_id = p.id
JOIN public.roles r ON r.id = a.role_id
JOIN public.projects pr ON pr.id = a.project_id
JOIN public.timeline_weeks tw ON tw.project_id = pr.id
WHERE p.deleted_at IS NULL
  AND p.hidden = false
  AND r.deleted_at IS NULL
  AND EXISTS (
    SELECT 1
    FROM public.timeline_week_tasks twt
    JOIN public.tasks t ON t.id = twt.task_id
    LEFT JOIN public.task_roles tr
      ON tr.task_id = t.id AND tr.role_id = r.id
    WHERE twt.timeline_week_id = tw.id
      AND t.deleted_at IS NULL
      AND (r.always_on_duty OR tr.role_id IS NOT NULL)
  )
GROUP BY p.id, p.display_name, tw.week_start;

CREATE VIEW public.person_week_load_detail
WITH (security_invoker = true) AS
SELECT DISTINCT
  p.id AS person_id,
  tw.week_start,
  pr.id AS project_id,
  pr.code AS project_code,
  COALESCE(c.name, 'Interno') AS client_name,
  t.name AS task_name,
  r.name AS role_name,
  r.always_on_duty
FROM public.people p
JOIN public.assignments a ON a.person_id = p.id
JOIN public.roles r ON r.id = a.role_id
JOIN public.projects pr ON pr.id = a.project_id
LEFT JOIN public.clients c ON c.id = pr.client_id
JOIN public.timeline_weeks tw ON tw.project_id = pr.id
JOIN public.timeline_week_tasks twt ON twt.timeline_week_id = tw.id
JOIN public.tasks t ON t.id = twt.task_id
LEFT JOIN public.task_roles tr
  ON tr.task_id = t.id AND tr.role_id = r.id
WHERE p.deleted_at IS NULL
  AND p.hidden = false
  AND r.deleted_at IS NULL
  AND t.deleted_at IS NULL
  AND (r.always_on_duty OR tr.role_id IS NOT NULL);

GRANT SELECT ON public.person_week_load TO authenticated, service_role;
GRANT SELECT ON public.person_week_load_detail TO authenticated, service_role;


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
      SELECT tw.week_start, p.code
        INTO week_start, proj_code
      FROM public.timeline_weeks tw
      LEFT JOIN public.projects p ON p.id = tw.project_id
      WHERE tw.id::text = raw;
      out := out || jsonb_strip_nulls(jsonb_build_object(
        'semana', to_char(week_start, 'DD/MM/YYYY'),
        'proyecto', proj_code
      ));
    ELSIF k = 'workstream_id' THEN
      SELECT w.name, p.code INTO ws_name, proj_code
      FROM public.retired_workstreams w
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
        FROM public.assignments a
        WHERE a.project_id = p_project_id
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
    FROM public.assignments a
    WHERE a.project_id = p_project_id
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


CREATE TABLE public.project_hour_modules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects (id) ON DELETE CASCADE,
  raw_client_label text NOT NULL DEFAULT '',
  raw_project_label text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT project_hour_modules_unique UNIQUE (project_id, raw_client_label, raw_project_label)
);

CREATE INDEX idx_project_hour_modules_project_id ON public.project_hour_modules (project_id);
CREATE INDEX idx_project_hour_modules_labels
  ON public.project_hour_modules (raw_client_label, raw_project_label);

COMMENT ON TABLE public.project_hour_modules IS
  'Módulos de la planilla de horas de un proyecto. Un módulo puede estar en varios proyectos.';

ALTER TABLE public.project_hour_modules ENABLE ROW LEVEL SECURITY;

CREATE POLICY "authenticated_read_project_hour_modules"
  ON public.project_hour_modules
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "editors_insert_project_hour_modules"
  ON public.project_hour_modules
  FOR INSERT TO authenticated
  WITH CHECK (public.can_edit_projects());

CREATE POLICY "editors_update_project_hour_modules"
  ON public.project_hour_modules
  FOR UPDATE TO authenticated
  USING (public.can_edit_projects())
  WITH CHECK (public.can_edit_projects());

CREATE POLICY "editors_delete_project_hour_modules"
  ON public.project_hour_modules
  FOR DELETE TO authenticated
  USING (public.can_edit_projects());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.project_hour_modules TO authenticated, service_role;

CREATE TEMP TABLE hour_links (
  sms_client text NOT NULL,
  sms_project text NOT NULL,
  contract_code text NOT NULL,
  hours_client text NOT NULL,
  hours_project text NOT NULL
) ON COMMIT DROP;

INSERT INTO hour_links (sms_client, sms_project, contract_code, hours_client, hours_project) VALUES
  ('ACED', 'Web: mantenimiento de rutina', 'ACED_Web:-mantenimiento-de-rutina_2026-08', 'ACED', 'Mantenimiento 2026/2027'),
  ('B&B', 'Web institucional, Futurizaje y Fractal: Mantenimiento de rutina', 'B&B_Web-institucional,-Futurizaje-y-Fractal:-Mantenimiento-de-rutina_2026-06', 'Bunge', 'Futurizaje'),
  ('B&B', 'Fractal mejoras', '', 'Bunge', 'FRACTAL'),
  ('B&B', 'Fractal scrollys', '', 'Bunge', 'FRACTAL'),
  ('B&B', 'Oportunamente 2026: mantenimiento y mejoras', '', 'Bunge', 'OportunaMENTE - Mantenimiento'),
  ('B&B', 'Oportunamente 2026: mejoras', '', 'Bunge', 'OportunaMENTE - Mantenimiento'),
  ('B&B', 'Web institucional', '', 'Bunge', 'Web institucional'),
  ('BID BECAL', 'Evaluación y comunicación', 'BID-BECAL_Evaluación-y-comunicación_2026-10', 'BID', 'BECAL'),
  ('BID COF RD', 'Taller equipo país', '', 'BID', 'Taller Retiro República Dominicana'),
  ('BID INT', 'CEO Summit videos y animaciones', '', 'BID', 'CEO Summit 2025/26'),
  ('BID', 'RELAI', 'BID_RELAI_2025-11', 'BID', 'RELAI'),
  ('Capita', 'Web Capita 2026: mantenimiento', 'Capita_Mantenimiento_2026-06', 'Capita', '(Mantenimiento + mejoras) Web Institucional'),
  ('Capita', 'Web institucional: mantenimiento de rutina', '', 'Capita', '(Mantenimiento + mejoras) Web Institucional'),
  ('Capita', 'Web institucional: mejoras', '', 'Capita', 'Website'),
  ('CPI', 'Web institucional', '', 'ITM TEC', 'CPI Web'),
  ('DDS', 'IDAC Website Phase 2 (Unicef)', 'DDS_IDAC-Website-Phase-2-Unicef_2026-02', 'DDS', 'IDAC (UNICEF)'),
  ('EITI', 'Subnational toolkit installation', 'EITI_Toolkit-Installation_2026-06', 'EITI', 'Subnational Toolkit'),
  ('FEMSA', 'FEMSA: Valor social 2026', 'FEMSA_Fase-4-Estrategia-narrativa-Valor-Social-FEMSA_2026-05', 'FEMSA', 'Valor Social 2025'),
  ('GWL', 'Spotlight Clima', '', 'GWL VI', 'Climate Spotlight'),
  ('GWL', 'Web: mantenimiento de rutina', '', 'GWL V 2025/26', 'Website Maintenance (basic continuous improvement)'),
  ('ICG', 'AI Implementation', '', 'Soapbox', 'ICG - AI Program & Business Development'),
  ('IDRC', 'Reportes Foresight y Knowledge', '', 'IDRC', 'Foresight-Knowledge Reports'),
  ('IFC', 'Health webisodes', 'IFC_Healthcare-Webisodes_2026-01', 'IFC', 'Webisodes "Performance Improvement in Healthcare"'),
  ('MDIF', 'Taller sobre IA para medios de ALC', 'MDIF_Taller-sobre-IA-para-medios-de-ALC_2026-09', 'MDIF', 'Taller IA'),
  ('Natura', 'Landscape género', 'Natura_Derechos_y_salud_de_la_mujer_2026-02', 'Natura', 'Derechos y salud de la mujer'),
  ('NPA', 'Workshops de ideación', 'NPA_Workshops-de-ideación_2026-10', 'NPA', 'Sesiones ideacion'),
  ('ODI', 'Scrolly humanitarian ecosystem', 'ODI_Scrolly-humanitarian-ecosystem_2026-09', 'ODI', 'Humanitarian ecosystem'),
  ('Openfields', 'Mejoras web', 'Openfields_Mejoras-web_2026-09', 'Openfields', 'Website'),
  ('Openfields', 'Web brand refresh', '', 'Openfields', 'Website'),
  ('OSF', 'Narrative', 'OSF_Narrative_2026-08', 'OSF', 'Network Grants'),
  ('Panorama Global', 'Diplomatica', 'Panorama-Global_Diplomatica_2026-08', 'FFP', 'Diplomática'),
  ('Pew', 'Events support', 'Pew_Events-support_2026-11', 'PEW', 'Biomed Fellows'),
  ('Pew', 'Funding Practices Lab viz', '', 'PEW', 'Funding Practice Lab'),
  ('Pew', 'Funding Practices Lab web', '', 'PEW', 'Funding Practice Lab'),
  ('Save The Children', 'Child Atlas', '', 'Save the Children', 'Child Atlas Mantenimiento'),
  ('SEGIB', 'Web legislación mujeres', '', 'SEGIB', 'PVLEEMI'),
  ('Strong Start to Finish', 'Comms, Strategy & Content', 'Strong-Start-to-Finish_Comms,-Strategy-&-Content_2026-10', 'Soapbox US', 'Strong Start'),
  ('Tec de Monterrey', 'Tec Salud Carga de contenido', '', 'TecSalud', 'UX writing web'),
  ('TecSalud', 'Apoyo continuo en UX writing', 'TecSalud_Bolsa-de-horas-UX-Write_2026-04', 'TecSalud', 'UX writing web'),
  ('UCD', 'Refugee Protection Index', 'UCD_Refugee-Protection-Index_2026-06', 'UCD', 'Refugee Protection Index - ReFlect'),
  ('UNDP', 'Global Disability Fund Editorial · Global Disability Fund Estrategia · Global Disability Fund RRSS · Global Disability Fund Web', 'UNDP_Global-Dissability-Fund_2026-06', 'UNDP', 'GDF - Global Disability Fund'),
  ('UNIDO', 'Global Matchmaking Platform media strategy', '', 'UNIDO', 'Global Matchmaking Paltform GMP'),
  ('UNIDO', 'Global Matchmaking Platform sistema de gestión', '', 'UNIDO', 'Global Matchmaking Paltform GMP'),
  ('UNIDO', 'Global Matchmaking Platform Comms · Global Matchmaking Platform Management system · Global Matchmaking Platform RRSS · Global Matchmaking Platform Web · Global Matchmaking Platform webinars', 'UNIDO_Global-Matchmaking-Platform_2025-08', 'UNIDO', 'Global Matchmaking Paltform GMP'),
  ('WRI', 'Speed videos', '', 'Soapbox', 'WRI videos')
;

DO $$
DECLARE
  bad text;
BEGIN
  SELECT string_agg(line, ', ')
  INTO bad
  FROM (
    SELECT v.sms_client || ' / ' || v.sms_project || ' (' || count(p.id) || ')' AS line
    FROM hour_links AS v
    LEFT JOIN public.clients AS c ON c.name = v.sms_client
    LEFT JOIN public.projects AS p ON p.client_id = c.id
      AND (
        (v.contract_code <> '' AND p.code = v.contract_code)
        OR (v.contract_code = '' AND btrim(coalesce(p.name, '')) = v.sms_project)
      )
    GROUP BY v.sms_client, v.sms_project, v.contract_code, v.hours_client, v.hours_project
    HAVING count(p.id) <> 1
  ) AS misses;

  IF bad IS NOT NULL THEN
    RAISE EXCEPTION 'vinculos de horas sin un proyecto: %', bad;
  END IF;
END $$;

INSERT INTO public.project_hour_modules (project_id, raw_client_label, raw_project_label)
SELECT p.id, v.hours_client, v.hours_project
FROM hour_links AS v
JOIN public.clients AS c ON c.name = v.sms_client
JOIN public.projects AS p ON p.client_id = c.id
  AND (
    (v.contract_code <> '' AND p.code = v.contract_code)
    OR (v.contract_code = '' AND btrim(coalesce(p.name, '')) = v.sms_project)
  );

UPDATE public.time_entries AS te
SET project_id = NULL
WHERE te.project_id IN (SELECT project_id FROM public.project_hour_modules)
  AND NOT EXISTS (
    SELECT 1
    FROM public.project_hour_modules AS m
    WHERE m.project_id = te.project_id
      AND m.raw_client_label = te.raw_client_label
      AND m.raw_project_label = te.raw_project_label
  );

UPDATE public.person_project_budgets AS b
SET project_id = NULL
WHERE b.project_id IN (SELECT project_id FROM public.project_hour_modules)
  AND NOT EXISTS (
    SELECT 1
    FROM public.project_hour_modules AS m
    WHERE m.project_id = b.project_id
      AND m.raw_client_label = b.raw_client_label
      AND m.raw_project_label = b.raw_project_label
  );

UPDATE public.time_entries AS te
SET project_id = solo.project_id
FROM (
  SELECT raw_client_label, raw_project_label, min(project_id::text)::uuid AS project_id
  FROM public.project_hour_modules
  GROUP BY raw_client_label, raw_project_label
  HAVING count(*) = 1
) AS solo
WHERE te.raw_client_label = solo.raw_client_label
  AND te.raw_project_label = solo.raw_project_label;

UPDATE public.person_project_budgets AS b
SET project_id = solo.project_id
FROM (
  SELECT raw_client_label, raw_project_label, min(project_id::text)::uuid AS project_id
  FROM public.project_hour_modules
  GROUP BY raw_client_label, raw_project_label
  HAVING count(*) = 1
) AS solo
WHERE b.raw_client_label = solo.raw_client_label
  AND b.raw_project_label = solo.raw_project_label;

UPDATE public.time_entries AS te
SET project_id = NULL
FROM (
  SELECT raw_client_label, raw_project_label
  FROM public.project_hour_modules
  GROUP BY raw_client_label, raw_project_label
  HAVING count(*) > 1
) AS shared
WHERE te.raw_client_label = shared.raw_client_label
  AND te.raw_project_label = shared.raw_project_label;

UPDATE public.person_project_budgets AS b
SET project_id = NULL
FROM (
  SELECT raw_client_label, raw_project_label
  FROM public.project_hour_modules
  GROUP BY raw_client_label, raw_project_label
  HAVING count(*) > 1
) AS shared
WHERE b.raw_client_label = shared.raw_client_label
  AND b.raw_project_label = shared.raw_project_label;

INSERT INTO public.project_aliases (alias, alias_normalized, client_hint, project_id)
SELECT
  solo.raw_project_label,
  private.normalize_hours_alias(solo.raw_project_label),
  nullif(solo.raw_client_label, ''),
  solo.project_id
FROM (
  SELECT raw_client_label, raw_project_label, min(project_id::text)::uuid AS project_id
  FROM public.project_hour_modules
  GROUP BY raw_client_label, raw_project_label
  HAVING count(*) = 1
) AS solo
WHERE private.normalize_hours_alias(solo.raw_project_label) <> ''
ON CONFLICT (alias_normalized) DO UPDATE
SET project_id = EXCLUDED.project_id,
    client_hint = coalesce(public.project_aliases.client_hint, EXCLUDED.client_hint)
WHERE public.project_aliases.project_id IS NULL
   OR public.project_aliases.project_id = EXCLUDED.project_id;
