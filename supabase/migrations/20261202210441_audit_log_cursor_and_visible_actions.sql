-- Cambios por SQL (sin sesión) quedan como Cursor.
-- El log muestra la acción del botón, no cada fila, y se puede revertir esa acción.

CREATE OR REPLACE FUNCTION private.audit_actor()
RETURNS TABLE (actor_id uuid, actor_email text, actor_role text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id uuid := auth.uid();
  v_email text;
  v_role text;
BEGIN
  IF v_id IS NOT NULL THEN
    SELECT p.email, p.app_role::text INTO v_email, v_role
    FROM public.profiles p
    WHERE p.id = v_id;
    actor_id := v_id;
    actor_email := v_email;
    actor_role := v_role;
    RETURN NEXT;
    RETURN;
  END IF;

  actor_id := NULL;
  actor_email := 'Cursor';
  actor_role := 'cursor';
  RETURN NEXT;
END;
$$;

CREATE OR REPLACE FUNCTION private.audit_is_button(p_action text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT p_action IS NOT NULL
    AND p_action NOT LIKE 'db.%'
    AND p_action <> 'page.view'
    AND p_action NOT LIKE 'auth.%'
$$;

CREATE OR REPLACE FUNCTION private.audit_action_window(p_action text)
RETURNS interval
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN p_action IN (
      'hours.import_sheet',
      'hours.load_drive_file',
      'hours.register_drive_files',
      'hours.merge_projects',
      'hours.link_project_alias',
      'projects.import_ficha',
      'projects.confirm'
    ) THEN interval '30 minutes'
    ELSE interval '45 seconds'
  END
$$;

CREATE OR REPLACE FUNCTION private.audit_can_revert_action(p_action text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT private.audit_is_button(p_action)
    AND p_action NOT IN ('drive.connect', 'drive.disconnect')
$$;

CREATE OR REPLACE FUNCTION private.log_audit(
  p_action text,
  p_path text DEFAULT NULL,
  p_resource_type text DEFAULT NULL,
  p_resource_id text DEFAULT NULL,
  p_payload jsonb DEFAULT '{}'::jsonb,
  p_ok boolean DEFAULT true,
  p_error text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_id uuid;
  v_actor_email text;
  v_actor_role text;
BEGIN
  SELECT a.actor_id, a.actor_email, a.actor_role
    INTO v_actor_id, v_actor_email, v_actor_role
  FROM private.audit_actor() AS a;

  INSERT INTO public.audit_events (
    actor_id, actor_email, actor_role, action, path, resource_type, resource_id, payload, ok, error
  ) VALUES (
    v_actor_id,
    v_actor_email,
    v_actor_role,
    p_action,
    p_path,
    p_resource_type,
    p_resource_id,
    coalesce(p_payload, '{}'::jsonb),
    p_ok,
    p_error
  );
END;
$$;

CREATE OR REPLACE FUNCTION private.audit_row()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_id uuid;
  v_actor_email text;
  v_actor_role text;
  raw_old jsonb;
  raw_new jsonb;
  rec jsonb;
  resource_id text;
  op text := lower(TG_OP);
  snap jsonb;
BEGIN
  SELECT a.actor_id, a.actor_email, a.actor_role
    INTO v_actor_id, v_actor_email, v_actor_role
  FROM private.audit_actor() AS a;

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
    v_actor_id,
    v_actor_email,
    v_actor_role,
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
  IF NOT private.audit_can_revert_action(ev.action) AND ev.action NOT LIKE 'db.%' THEN
    RAISE EXCEPTION 'Eso no se puede revertir.';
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

  max_window := private.audit_action_window(ev.action);

  SELECT e.at INTO prev_at
  FROM public.audit_events e
  WHERE e.actor_id IS NOT DISTINCT FROM ev.actor_id
    AND e.at < ev.at
    AND private.audit_is_button(e.action)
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
    RAISE EXCEPTION 'Este registro no se puede revertir. Si es anterior a guardar el estado previo, no quedaron los datos del cambio.';
  END IF;

  UPDATE public.audit_events
    SET reverted_at = now(), reverted_by = auth.uid()
    WHERE id = ev.id;
END;
$$;

CREATE OR REPLACE FUNCTION public.revert_audit_events(p_ids uuid[])
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id uuid;
  v_buttons int;
  n int := 0;
BEGIN
  IF NOT private.is_admin() THEN
    RAISE EXCEPTION 'No tenés permiso para revertir.';
  END IF;
  IF p_ids IS NULL OR cardinality(p_ids) = 0 THEN
    RAISE EXCEPTION 'Falta el registro.';
  END IF;

  SELECT count(*) INTO v_buttons
  FROM public.audit_events
  WHERE id = ANY (p_ids)
    AND action NOT LIKE 'db.%';

  IF v_buttons > 0 AND cardinality(p_ids) <> 1 THEN
    RAISE EXCEPTION 'Revertí una acción por vez.';
  END IF;

  FOR v_id IN
    SELECT id
    FROM public.audit_events
    WHERE id = ANY (p_ids)
      AND reverted_at IS NULL
      AND ok IS TRUE
      AND (action NOT LIKE 'db.%' OR payload ? '_snap')
    ORDER BY at DESC, id DESC
  LOOP
    PERFORM private.revert_audit_event(v_id);
    n := n + 1;
  END LOOP;

  IF n = 0 THEN
    RAISE EXCEPTION 'Ese cambio ya fue revertido.';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.list_audit_log(
  p_kind text DEFAULT NULL,
  p_user text DEFAULT NULL,
  p_from timestamptz DEFAULT NULL,
  p_to timestamptz DEFAULT NULL
)
RETURNS TABLE (
  id uuid,
  ids uuid[],
  at timestamptz,
  actor_email text,
  actor_role text,
  action text,
  path text,
  resource_type text,
  resource_id text,
  payload jsonb,
  ok boolean,
  error text,
  reverted_at timestamptz,
  group_count integer,
  can_revert boolean
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
#variable_conflict use_column
BEGIN
  IF NOT private.is_admin() THEN
    RAISE EXCEPTION 'No tenés permiso para ver el log.';
  END IF;

  RETURN QUERY
  WITH filtered AS (
    SELECT e.*
    FROM public.audit_events e
    WHERE e.at >= coalesce(p_from, now() - interval '365 days')
      AND (p_to IS NULL OR e.at <= p_to)
      AND (p_user IS NULL OR btrim(p_user) = '' OR lower(e.actor_email) = lower(btrim(p_user)))
  ),
  covered AS (
    SELECT d.id
    FROM filtered d
    JOIN LATERAL (
      SELECT b.action, b.at
      FROM public.audit_events b
      WHERE b.actor_id = d.actor_id
        AND b.at >= d.at
        AND b.id <> d.id
        AND private.audit_is_button(b.action)
      ORDER BY b.at
      LIMIT 1
    ) nxt ON true
    WHERE d.action LIKE 'db.%'
      AND d.actor_id IS NOT NULL
      AND nxt.at <= d.at + private.audit_action_window(nxt.action)
  ),
  singles AS (
    SELECT
      e.id,
      ARRAY[e.id] AS ids,
      e.at,
      e.actor_email,
      e.actor_role,
      e.action,
      e.path,
      e.resource_type,
      e.resource_id,
      (e.payload - '_snap') AS payload,
      e.ok,
      e.error,
      e.reverted_at,
      1 AS group_count,
      (e.ok AND e.reverted_at IS NULL AND private.audit_can_revert_action(e.action)) AS can_revert
    FROM filtered e
    WHERE e.action NOT LIKE 'db.%'
      AND (
        p_kind IS NULL
        OR (p_kind = 'vista' AND e.action = 'page.view')
        OR (p_kind = 'modificacion' AND e.action <> 'page.view')
      )
  ),
  grouped AS (
    SELECT
      (array_agg(o.id ORDER BY o.id DESC))[1] AS id,
      array_agg(o.id ORDER BY o.at DESC, o.id DESC) AS ids,
      o.at,
      o.actor_email,
      max(o.actor_role) AS actor_role,
      o.action,
      NULL::text AS path,
      CASE WHEN count(*) = 1 THEN max(o.resource_type) ELSE NULL END AS resource_type,
      CASE WHEN count(*) = 1 THEN max(o.resource_id) ELSE NULL END AS resource_id,
      (array_agg((o.payload - '_snap') ORDER BY o.id DESC))[1] AS payload,
      bool_and(o.ok) AS ok,
      CASE WHEN count(*) = 1 THEN max(o.error) ELSE NULL END AS error,
      CASE WHEN bool_and(o.reverted_at IS NOT NULL) THEN max(o.reverted_at) ELSE NULL END AS reverted_at,
      count(*)::int AS group_count,
      bool_or(o.ok AND o.reverted_at IS NULL AND (o.payload ? '_snap')) AS can_revert
    FROM filtered o
    WHERE o.action LIKE 'db.%'
      AND NOT EXISTS (SELECT 1 FROM covered c WHERE c.id = o.id)
      AND (p_kind IS NULL OR p_kind = 'modificacion')
    GROUP BY o.actor_id, o.actor_email, o.action, o.at
  )
  SELECT *
  FROM (
    SELECT * FROM singles
    UNION ALL
    SELECT * FROM grouped
  ) visible
  ORDER BY visible.at DESC
  LIMIT 200;
END;
$$;

REVOKE ALL ON FUNCTION private.audit_actor() FROM PUBLIC;
REVOKE ALL ON FUNCTION private.audit_is_button(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.audit_action_window(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.audit_can_revert_action(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.revert_audit_events(uuid[]) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.list_audit_log(text, text, timestamptz, timestamptz) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.revert_audit_events(uuid[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.list_audit_log(text, text, timestamptz, timestamptz) TO authenticated;

UPDATE public.audit_events
SET actor_email = 'Cursor',
    actor_role = 'cursor'
WHERE actor_id IS NULL
  AND action LIKE 'db.%'
  AND at >= timestamptz '2026-12-01'
  AND coalesce(actor_email, '') <> 'Cursor';

NOTIFY pgrst, 'reload schema';
