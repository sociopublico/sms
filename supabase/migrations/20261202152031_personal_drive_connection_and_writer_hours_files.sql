-- La conexión de Google es de cada usuario, no una sola para todo el equipo.
ALTER TABLE public.drive_connections
  DROP CONSTRAINT IF EXISTS drive_connections_provider_unique;

CREATE UNIQUE INDEX IF NOT EXISTS drive_connections_user_provider_uidx
  ON public.drive_connections (connected_by, provider);

DROP POLICY IF EXISTS "admins_read_drive_connections" ON public.drive_connections;
DROP POLICY IF EXISTS "admins_insert_drive_connections" ON public.drive_connections;
DROP POLICY IF EXISTS "admins_update_drive_connections" ON public.drive_connections;
DROP POLICY IF EXISTS "admins_delete_drive_connections" ON public.drive_connections;

CREATE POLICY "owner_read_drive_connections" ON public.drive_connections
  FOR SELECT TO authenticated
  USING (connected_by = (SELECT auth.uid()) AND public.can_write());

CREATE POLICY "owner_insert_drive_connections" ON public.drive_connections
  FOR INSERT TO authenticated
  WITH CHECK (connected_by = (SELECT auth.uid()) AND public.can_write());

CREATE POLICY "owner_update_drive_connections" ON public.drive_connections
  FOR UPDATE TO authenticated
  USING (connected_by = (SELECT auth.uid()) AND public.can_write())
  WITH CHECK (connected_by = (SELECT auth.uid()) AND public.can_write());

CREATE POLICY "owner_delete_drive_connections" ON public.drive_connections
  FOR DELETE TO authenticated
  USING (connected_by = (SELECT auth.uid()) AND public.can_write());

-- Staff (y el resto de quien escribe) puede registrar y cargar CSVs de horas.
DROP POLICY IF EXISTS "admins_insert_drive_hours_files" ON public.drive_hours_files;
DROP POLICY IF EXISTS "admins_update_drive_hours_files" ON public.drive_hours_files;
DROP POLICY IF EXISTS "admins_delete_drive_hours_files" ON public.drive_hours_files;

CREATE POLICY "writers_insert_drive_hours_files" ON public.drive_hours_files
  FOR INSERT TO authenticated
  WITH CHECK (public.can_write());

CREATE POLICY "writers_update_drive_hours_files" ON public.drive_hours_files
  FOR UPDATE TO authenticated
  USING (public.can_write())
  WITH CHECK (public.can_write());

CREATE POLICY "writers_delete_drive_hours_files" ON public.drive_hours_files
  FOR DELETE TO authenticated
  USING (public.can_write());
