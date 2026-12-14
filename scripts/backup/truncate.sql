-- Vacía la data de la app y los usuarios de Auth antes de cargar un dump.
-- Corre con session_replication_role = replica, en la misma transacción que el SQL.

DO $$
DECLARE
  fila record;
BEGIN
  FOR fila IN
    SELECT format('%I.%I', n.nspname, c.relname) AS fq
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE c.relkind = 'r'
      AND n.nspname IN ('public', 'private')
  LOOP
    EXECUTE 'TRUNCATE TABLE ' || fila.fq || ' RESTART IDENTITY CASCADE';
  END LOOP;
END $$;

TRUNCATE TABLE
  auth.identities,
  auth.sessions,
  auth.refresh_tokens,
  auth.mfa_factors,
  auth.users
RESTART IDENTITY CASCADE;
