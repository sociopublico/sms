-- Guarda la fila cruda (sin tokens) para poder revertir, y permite deshacer
-- un evento del log. audit_row sigue sin abortar el statement original.

ALTER TABLE public.audit_events
  ADD COLUMN IF NOT EXISTS reverted_at timestamptz,
  ADD COLUMN IF NOT EXISTS reverted_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_audit_events_actor_id_at
  ON public.audit_events (actor_id, at DESC);

CREATE OR REPLACE FUNCTION private.audit_redact(rec jsonb)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN rec IS NULL THEN NULL
    ELSE rec
      - 'refresh_token'
      - 'access_token'
      - 'access_token_expires_at'
      - 'provider_token'
      - 'provider_refresh_token'
  END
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
          WHEN 'pm' THEN 'Editor'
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

CREATE OR REPLACE FUNCTION private.audit_primary_key(rec jsonb, tbl text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  out jsonb := '{}'::jsonb;
  col text;
BEGIN
  FOR col IN
    SELECT a.attname
    FROM pg_index i
    JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = ANY (i.indkey)
    WHERE i.indrelid = format('public.%I', tbl)::regclass
      AND i.indisprimary
    ORDER BY array_position(i.indkey, a.attnum)
  LOOP
    out := out || jsonb_build_object(col, rec -> col);
  END LOOP;
  RETURN out;
END;
$$;

CREATE OR REPLACE FUNCTION private.audit_row()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  actor public.profiles%ROWTYPE;
  raw_old jsonb;
  raw_new jsonb;
  rec jsonb;
  resource_id text;
  op text := lower(TG_OP);
  snap jsonb;
BEGIN
  SELECT * INTO actor FROM public.profiles WHERE id = auth.uid();
  raw_old := CASE WHEN TG_OP = 'INSERT' THEN NULL ELSE private.audit_redact(to_jsonb(OLD)) END;
  raw_new := CASE WHEN TG_OP = 'DELETE' THEN NULL ELSE private.audit_redact(to_jsonb(NEW)) END;
  rec := coalesce(raw_new, raw_old);
  resource_id := coalesce(rec->>'id', rec->>'email');

  IF TG_TABLE_NAME = 'drive_connections' THEN
    snap := NULL;
  ELSE
    snap := jsonb_build_object(
      'op', op,
      'table', TG_TABLE_NAME,
      'pk', private.audit_primary_key(rec, TG_TABLE_NAME),
      'old', raw_old,
      'new', raw_new
    );
  END IF;

  INSERT INTO public.audit_events (
    actor_id, actor_email, actor_role, action, resource_type, resource_id, payload, ok
  ) VALUES (
    auth.uid(),
    actor.email,
    actor.app_role::text,
    'db.' || op || '.' || TG_TABLE_NAME,
    TG_TABLE_NAME,
    resource_id,
    jsonb_strip_nulls(jsonb_build_object(
      'old', CASE WHEN TG_OP = 'INSERT' THEN NULL ELSE private.audit_readable(raw_old) END,
      'new', CASE WHEN TG_OP = 'DELETE' THEN NULL ELSE private.audit_readable(raw_new) END,
      '_snap', snap
    )),
    true
  );
  RETURN coalesce(NEW, OLD);
EXCEPTION
  WHEN OTHERS THEN
    RAISE WARNING 'audit_row failed on %.%: %', TG_TABLE_SCHEMA, TG_TABLE_NAME, SQLERRM;
    RETURN coalesce(NEW, OLD);
END;
$$;

CREATE OR REPLACE FUNCTION private.apply_audit_snap(snap jsonb)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  op text := snap->>'op';
  tbl text := snap->>'table';
  old_row jsonb := snap->'old';
  pk jsonb := snap->'pk';
  cols text;
  where_sql text := '';
  pk_key text;
  pk_val text;
  n int;
BEGIN
  IF snap IS NULL OR jsonb_typeof(snap) <> 'object' THEN
    RAISE EXCEPTION 'Este registro no tiene datos para revertir.';
  END IF;
  IF tbl IS NULL OR tbl !~ '^[a-z_][a-z0-9_]*$' OR tbl IN ('audit_events', 'drive_connections') THEN
    RAISE EXCEPTION 'Esa tabla no se puede revertir.';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_tables WHERE schemaname = 'public' AND tablename = tbl
  ) THEN
    RAISE EXCEPTION 'Esa tabla no se puede revertir.';
  END IF;

  IF op = 'insert' THEN
    IF pk IS NULL OR jsonb_typeof(pk) <> 'object' OR pk = '{}'::jsonb THEN
      RAISE EXCEPTION 'Falta la clave para revertir.';
    END IF;
    FOR pk_key, pk_val IN SELECT key, value FROM jsonb_each_text(pk) LOOP
      IF pk_val IS NULL THEN
        RAISE EXCEPTION 'Falta la clave para revertir.';
      END IF;
      IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = tbl AND column_name = pk_key
      ) THEN
        RAISE EXCEPTION 'Clave inválida para revertir.';
      END IF;
      where_sql := where_sql
        || CASE WHEN where_sql = '' THEN '' ELSE ' AND ' END
        || format('%I = %L', pk_key, pk_val);
    END LOOP;
    IF where_sql = '' THEN
      RAISE EXCEPTION 'Falta la clave para revertir.';
    END IF;
    EXECUTE format('DELETE FROM public.%I WHERE %s', tbl, where_sql);
    GET DIAGNOSTICS n = ROW_COUNT;
    IF n = 0 THEN
      RAISE EXCEPTION 'Ese registro ya no está. No se pudo revertir.';
    END IF;
  ELSIF op = 'delete' THEN
    IF old_row IS NULL OR jsonb_typeof(old_row) <> 'object' THEN
      RAISE EXCEPTION 'Este registro no tiene datos para revertir.';
    END IF;
    EXECUTE format(
      'INSERT INTO public.%I SELECT * FROM jsonb_populate_record(NULL::public.%I, $1)',
      tbl, tbl
    ) USING old_row;
  ELSIF op = 'update' THEN
    IF old_row IS NULL OR jsonb_typeof(old_row) <> 'object' THEN
      RAISE EXCEPTION 'Este registro no tiene datos para revertir.';
    END IF;
    IF pk IS NULL OR jsonb_typeof(pk) <> 'object' OR pk = '{}'::jsonb THEN
      RAISE EXCEPTION 'Falta la clave para revertir.';
    END IF;
    SELECT string_agg(format('%I', a.attname), ', ' ORDER BY a.attnum)
      INTO cols
    FROM pg_attribute a
    JOIN pg_class c ON c.oid = a.attrelid
    JOIN pg_namespace ns ON ns.oid = c.relnamespace
    WHERE ns.nspname = 'public'
      AND c.relname = tbl
      AND a.attnum > 0
      AND NOT a.attisdropped
      AND a.attgenerated = ''
      AND NOT EXISTS (
        SELECT 1
        FROM pg_index i
        JOIN pg_attribute pk_att
          ON pk_att.attrelid = i.indrelid
         AND pk_att.attnum = ANY (i.indkey)
        WHERE i.indrelid = c.oid
          AND i.indisprimary
          AND pk_att.attname = a.attname
      );
    IF cols IS NULL OR cols = '' THEN
      RAISE EXCEPTION 'No hay columnas para revertir.';
    END IF;
    FOR pk_key, pk_val IN SELECT key, value FROM jsonb_each_text(pk) LOOP
      IF pk_val IS NULL THEN
        RAISE EXCEPTION 'Falta la clave para revertir.';
      END IF;
      IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = tbl AND column_name = pk_key
      ) THEN
        RAISE EXCEPTION 'Clave inválida para revertir.';
      END IF;
      where_sql := where_sql
        || CASE WHEN where_sql = '' THEN '' ELSE ' AND ' END
        || format('%I = %L', pk_key, pk_val);
    END LOOP;
    IF where_sql = '' THEN
      RAISE EXCEPTION 'Falta la clave para revertir.';
    END IF;
    EXECUTE format(
      'UPDATE public.%I SET (%s) = (SELECT %s FROM jsonb_populate_record(NULL::public.%I, $1) AS restored) WHERE %s',
      tbl, cols, cols, tbl, where_sql
    ) USING old_row;
    GET DIAGNOSTICS n = ROW_COUNT;
    IF n = 0 THEN
      RAISE EXCEPTION 'Ese registro ya no está. No se pudo revertir.';
    END IF;
  ELSE
    RAISE EXCEPTION 'No se puede revertir esta operación.';
  END IF;
EXCEPTION
  WHEN unique_violation THEN
    RAISE EXCEPTION 'No se puede revertir: ya existe un registro igual.';
  WHEN foreign_key_violation THEN
    RAISE EXCEPTION 'No se puede revertir: hay otros datos que dependen de este.';
  WHEN not_null_violation OR check_violation THEN
    RAISE EXCEPTION 'No se puede revertir: los datos guardados ya no encajan.';
END;
$$;

CREATE OR REPLACE FUNCTION private.revert_audit_event(p_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  ev public.audit_events%ROWTYPE;
  child public.audit_events%ROWTYPE;
  prev_at timestamptz;
  lower_bound timestamptz;
  max_window interval;
  n int := 0;
BEGIN
  IF NOT private.is_admin() THEN
    RAISE EXCEPTION 'No tenés permiso para revertir.';
  END IF;
  IF p_id IS NULL THEN
    RAISE EXCEPTION 'Falta el registro.';
  END IF;

  SELECT * INTO ev FROM public.audit_events WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'No está en el log.';
  END IF;
  IF ev.reverted_at IS NOT NULL THEN
    RAISE EXCEPTION 'Ese cambio ya fue revertido.';
  END IF;
  IF ev.ok IS NOT TRUE THEN
    RAISE EXCEPTION 'No se puede revertir un cambio que falló.';
  END IF;
  IF ev.action = 'page.view' OR ev.action LIKE 'auth.%' OR ev.action IN ('drive.connect', 'drive.disconnect') THEN
    RAISE EXCEPTION 'Eso no se puede revertir.';
  END IF;

  IF ev.action LIKE 'db.%' THEN
    PERFORM private.apply_audit_snap(ev.payload -> '_snap');
    UPDATE public.audit_events
      SET reverted_at = now(), reverted_by = auth.uid()
      WHERE id = ev.id;
    RETURN;
  END IF;

  max_window := CASE
    WHEN ev.action IN (
      'hours.import_sheet',
      'hours.load_drive_file',
      'hours.register_drive_files',
      'hours.merge_projects',
      'hours.link_project_alias'
    ) THEN interval '20 minutes'
    ELSE interval '45 seconds'
  END;

  SELECT e.at INTO prev_at
  FROM public.audit_events e
  WHERE e.actor_id IS NOT DISTINCT FROM ev.actor_id
    AND e.at < ev.at
    AND e.action NOT LIKE 'db.%'
    AND e.id <> ev.id
  ORDER BY e.at DESC
  LIMIT 1;

  lower_bound := GREATEST(
    coalesce(prev_at, ev.at - max_window),
    ev.at - max_window
  );

  FOR child IN
    SELECT *
    FROM public.audit_events e
    WHERE e.actor_id IS NOT DISTINCT FROM ev.actor_id
      AND e.at > lower_bound
      AND e.at <= ev.at
      AND e.action LIKE 'db.%'
      AND e.reverted_at IS NULL
      AND e.payload ? '_snap'
    ORDER BY e.at DESC, e.id DESC
    FOR UPDATE
  LOOP
    PERFORM private.apply_audit_snap(child.payload -> '_snap');
    UPDATE public.audit_events
      SET reverted_at = now(), reverted_by = auth.uid()
      WHERE id = child.id;
    n := n + 1;
  END LOOP;

  IF n = 0 THEN
    IF EXISTS (
      SELECT 1
      FROM public.audit_events e
      WHERE e.actor_id IS NOT DISTINCT FROM ev.actor_id
        AND e.at > lower_bound
        AND e.at <= ev.at
        AND e.action LIKE 'db.%'
        AND e.reverted_at IS NOT NULL
    ) THEN
      UPDATE public.audit_events
        SET reverted_at = now(), reverted_by = auth.uid()
        WHERE id = ev.id;
      RETURN;
    END IF;
    RAISE EXCEPTION 'Este registro no se puede revertir. Si es anterior a esta función, no quedaron los datos del cambio.';
  END IF;

  UPDATE public.audit_events
    SET reverted_at = now(), reverted_by = auth.uid()
    WHERE id = ev.id;
END;
$$;

CREATE OR REPLACE FUNCTION public.revert_audit_event(p_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM private.revert_audit_event(p_id);
END;
$$;

REVOKE ALL ON FUNCTION private.audit_redact(jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.audit_primary_key(jsonb, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.apply_audit_snap(jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.revert_audit_event(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.revert_audit_event(uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION private.audit_redact(jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION private.audit_readable(jsonb) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.audit_row() TO supabase_auth_admin, service_role;
GRANT EXECUTE ON FUNCTION public.revert_audit_event(uuid) TO authenticated;

DO $$
DECLARE
  tbl text;
BEGIN
  FOR tbl IN
    SELECT tablename
    FROM pg_tables
    WHERE schemaname = 'public'
      AND tablename NOT IN ('audit_events', 'drive_connections')
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS audit_%I ON public.%I', tbl, tbl);
    EXECUTE format(
      'CREATE TRIGGER audit_%I
         AFTER INSERT OR UPDATE OR DELETE ON public.%I
         FOR EACH ROW EXECUTE FUNCTION private.audit_row()',
      tbl, tbl
    );
  END LOOP;
END;
$$;
