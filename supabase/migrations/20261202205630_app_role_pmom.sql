-- Valor nuevo. No se usa en esta migración: Postgres no deja usar un enum
-- agregado en la misma transacción.
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'pmom';
